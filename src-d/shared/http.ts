import type { EmonResolvedConfig } from "./config.js";
import { redact } from "./logging.js";
import type { EmonCallOptions, EmonOutput, EmonResponseMetadata } from "./types.js";

export interface EmonRequest {
  /** endpoint 뒤에 이어 붙는 경로. */
  path: string;
  headers: Record<string, string>;
  body: string;
}

export interface EmonRawResponse {
  status: number;
  text: string;
}

export interface EmonOperation<TInput, TOutput> {
  clientName: string;
  commandName: string;
  input: TInput;
  /** 로그에서 값을 가릴 필드 이름. 입력과 출력 모두에 적용한다. */
  sensitiveFields: readonly string[];
  /** 한 번만 호출한다. 재시도는 같은 요청을 다시 보낸다. 여기서 던진 예외도 로그에 남는다. */
  buildRequest: () => EmonRequest | Promise<EmonRequest>;
  /** 성공이면 출력을, 실패면 예외를 던진다. */
  parseResponse: (response: EmonRawResponse, metadata: EmonResponseMetadata) => TOutput;
}

// 재시도 대상 HTTP 상태. 4xx와 이 밖의 5xx는 다시 보내도 같다고 본다.
const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const sendOnce = async (
  config: EmonResolvedConfig,
  request: EmonRequest,
  abortSignal: AbortSignal | undefined
): Promise<EmonRawResponse> => {
  const signal = AbortSignal.any(
    abortSignal ? [abortSignal, AbortSignal.timeout(config.requestTimeout)] : [AbortSignal.timeout(config.requestTimeout)]
  );
  const response = await config.fetch(`${config.endpoint}${request.path}`, {
    method: "POST",
    headers: request.headers,
    body: request.body,
    redirect: "manual", // 3xx를 따라가지 않고 그대로 실패로 다룬다
    signal,
  });
  return { status: response.status, text: await response.text() };
};

const sendWithRetry = async <TOutput extends object>(
  config: EmonResolvedConfig,
  request: EmonRequest,
  parseResponse: EmonOperation<unknown, TOutput>["parseResponse"],
  abortSignal: AbortSignal | undefined
): Promise<EmonOutput<TOutput>> => {
  let totalRetryDelay = 0;
  for (let attempt = 1; ; attempt++) {
    const metadata: EmonResponseMetadata = { attempts: attempt, totalRetryDelay };
    const canRetry = attempt < config.maxAttempts;
    const waitForRetry = async () => {
      const delay = config.retryBackoff(attempt - 1);
      await sleep(delay);
      abortSignal?.throwIfAborted();
      totalRetryDelay += delay;
    };

    let raw: EmonRawResponse;
    try {
      raw = await sendOnce(config, request, abortSignal);
    } catch (error) {
      // 연결 실패와 시간 초과는 다시 시도한다. 호출한 쪽이 취소한 요청은 다시 보내지 않는다.
      if (canRetry && !abortSignal?.aborted) {
        await waitForRetry();
        continue;
      }
      throw Object.assign(error as object, { $metadata: metadata });
    }

    metadata.httpStatusCode = raw.status;
    try {
      return { ...parseResponse(raw, metadata), $metadata: metadata };
    } catch (error) {
      if (canRetry && RETRYABLE_STATUS.has(raw.status)) {
        await waitForRetry();
        continue;
      }
      throw error;
    }
  }
};

/** 요청 만들기, 재시도, 응답 해석, 로깅을 한 번에 처리한다. 클라이언트 세 개가 이 함수를 같이 쓴다. */
export const executeOperation = async <TInput, TOutput extends object>(
  config: EmonResolvedConfig,
  operation: EmonOperation<TInput, TOutput>,
  options: EmonCallOptions = {}
): Promise<EmonOutput<TOutput>> => {
  const { clientName, commandName, input, sensitiveFields } = operation;
  try {
    const request = await operation.buildRequest();
    const output = await sendWithRetry(config, request, operation.parseResponse, options.abortSignal);
    config.logger?.info?.({
      clientName,
      commandName,
      input: redact(input, sensitiveFields),
      output: redact(output, sensitiveFields),
      metadata: output.$metadata,
    });
    return output;
  } catch (error) {
    const e = error as { name?: string; message?: string; $metadata?: unknown };
    config.logger?.error?.({
      clientName,
      commandName,
      input: redact(input, sensitiveFields),
      error: { name: e?.name, message: e?.message },
      metadata: e?.$metadata,
    });
    throw error;
  }
};
