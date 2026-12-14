import type { EmonResolvedConfig } from "./config.js";
import { redact } from "./logging.js";
import { type EmonAttemptContext, type EmonAttemptSummary, type EmonCallContext, type EmonCallSummary, type Layer, runLayers } from "./middleware.js";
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

const layersOf = <TSummary, TContext>(
  config: EmonResolvedConfig,
  stage: "call" | "attempt",
  context: TContext
): Layer<TSummary>[] =>
  config.middleware.flatMap((m) => {
    const fn = m[stage] as ((c: TContext, next: () => Promise<TSummary>) => void | Promise<void>) | undefined;
    return fn ? [{ name: m.name, run: (next: () => Promise<TSummary>) => fn.call(m, context, next) }] : [];
  });

const warnLayerError = (config: EmonResolvedConfig, context: EmonCallContext) => (name: string | undefined, error: unknown) => {
  const e = error as { name?: string; message?: string };
  config.logger?.warn?.({
    clientName: context.clientName,
    commandName: context.commandName,
    middleware: name,
    error: { name: e?.name, message: e?.message },
  });
};

const sendWithRetry = async <TOutput extends object>(
  config: EmonResolvedConfig,
  request: EmonRequest,
  parseResponse: EmonOperation<unknown, TOutput>["parseResponse"],
  abortSignal: AbortSignal | undefined,
  callContext: EmonCallContext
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

    // 시도 한 번: 전송하고 해석한다. attempt 미들웨어가 이 함수를 감싼다.
    let output: TOutput | undefined;
    let httpStatus: number | undefined;
    const attemptOnce = async (): Promise<EmonAttemptSummary> => {
      const raw = await sendOnce(config, request, abortSignal);
      httpStatus = metadata.httpStatusCode = raw.status;
      output = parseResponse(raw, metadata);
      return { httpStatus: raw.status };
    };
    const attemptContext: EmonAttemptContext = { ...callContext, attempt };
    try {
      await runLayers(layersOf<EmonAttemptSummary, EmonAttemptContext>(config, "attempt", attemptContext), attemptOnce, warnLayerError(config, callContext));
      return { ...(output as TOutput), $metadata: metadata };
    } catch (error) {
      // 응답을 받았으면 상태코드로, 못 받았으면(연결 실패, 시간 초과) 호출 쪽 취소가 아닌 한 다시 시도한다.
      const retryable = httpStatus === undefined ? !abortSignal?.aborted : RETRYABLE_STATUS.has(httpStatus);
      if (canRetry && retryable) {
        await waitForRetry();
        continue;
      }
      throw httpStatus === undefined ? Object.assign(error as object, { $metadata: metadata }) : error;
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
    // call 미들웨어가 요청 만들기부터 재시도, 해석까지 한 번에 감싼다.
    const callContext: EmonCallContext = {
      clientName,
      commandName,
      input: config.middleware.length > 0 ? redact(input, sensitiveFields) : undefined,
      logger: config.logger,
    };
    let output!: EmonOutput<TOutput>;
    await runLayers(
      layersOf<EmonCallSummary, EmonCallContext>(config, "call", callContext),
      async () => {
        const request = await operation.buildRequest();
        output = await sendWithRetry(config, request, operation.parseResponse, options.abortSignal, callContext);
        return { $metadata: output.$metadata };
      },
      warnLayerError(config, callContext)
    );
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
