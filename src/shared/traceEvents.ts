import { getSmithyContext } from "@smithy/core/client";
import type {
  AbsoluteLocation,
  FinalizeHandlerArguments,
  FinalizeRequestHandlerOptions,
  FinalizeRequestMiddleware,
  InitializeHandlerOptions,
  InitializeMiddleware,
  Logger,
  Pluggable,
} from "@smithy/types";

/**
 * emon 호출 하나를 trace 서비스로 보내는 이벤트. 입력, 출력, 헤더, apiKey, 응답 본문은 담지 않는다.
 * 이 모양에 있는 필드만 하나씩 꺼내 만든다(에러 객체나 컨텍스트를 통째로 복사하지 않는다).
 */
export interface EmonTraceEvent {
  traceId?: string;
  clientName: string;
  commandName: string;
  /** attempt는 HTTP 시도 한 번, call은 재시도를 포함한 오퍼레이션 전체. */
  phase: "attempt" | "call";
  /** attempt 이벤트만: 시도 번호(첫 시도가 1). */
  attempt?: number;
  /** call 이벤트만: 실제로 보낸 총 횟수. */
  attempts?: number;
  httpStatus?: number;
  durationMs: number;
  outcome: "success" | "error";
  errorName?: string;
  fault?: "client" | "server";
}

export interface TraceEventsOptions {
  /** SDK는 await하지 않고, 던지거나 reject해도 삼킨 뒤 logger.warn으로만 남긴다. */
  emit: (event: EmonTraceEvent) => void | Promise<void>;
  /** 호출과 시도가 시작될 때 부른다. 앱이 AsyncLocalStorage에서 꺼내 돌려준다. */
  getTraceId?: () => string | undefined;
}

type EventContext = { logger?: Logger; clientName?: string; commandName?: string };

const describeFailure = (error: unknown) => {
  const e = error as { name?: unknown; $fault?: unknown; $metadata?: { httpStatusCode?: number; attempts?: number } } | null;
  return {
    errorName: typeof e?.name === "string" ? e.name : undefined,
    fault: e?.$fault === "client" ? ("client" as const) : e?.$fault === "server" ? ("server" as const) : undefined,
    httpStatus: e?.$metadata?.httpStatusCode,
    attempts: e?.$metadata?.attempts,
  };
};

const createSender = ({ emit }: TraceEventsOptions) => (context: EventContext, event: EmonTraceEvent) => {
  const warn = (error: unknown) => {
    const e = error as { name?: string; message?: string };
    context.logger?.warn?.({
      clientName: context.clientName,
      commandName: operationNameOf(context),
      middleware: "emonTraceEvents",
      error: { name: e?.name, message: e?.message },
    });
  };
  try {
    void Promise.resolve(emit(event)).catch(warn);
  } catch (error) {
    warn(error);
  }
};

// context.commandName 은 클래스 이름("PostScoreHistCommand")이다. 오퍼레이션 이름("PostScoreHist")은 스키마에서 읽는다.
const operationNameOf = (context: EventContext): string =>
  (getSmithyContext(context as any).operationSchema as [number, string, string] | undefined)?.[2] ?? context.commandName ?? "unknown";

const baseOf = (context: EventContext, traceId: string | undefined) => ({
  traceId,
  clientName: context.clientName ?? "unknown",
  commandName: operationNameOf(context),
});

/**
 * 호출 전체를 감싼다. initialize 단계는 스택에서 가장 바깥이라 재시도와 응답 해석(deserialize)을 모두 안쪽에 둔다.
 */
const createCallMiddleware =
  (options: TraceEventsOptions): InitializeMiddleware<any, any> =>
  (next, context) =>
  async (args) => {
    const send = createSender(options);
    const base = { ...baseOf(context as EventContext, options.getTraceId?.()), phase: "call" as const };
    const startedAt = performance.now();
    try {
      const response = await next(args);
      const metadata = (response.output as { $metadata?: { httpStatusCode?: number; attempts?: number } }).$metadata;
      send(context as EventContext, {
        ...base,
        attempts: metadata?.attempts,
        httpStatus: metadata?.httpStatusCode,
        durationMs: performance.now() - startedAt,
        outcome: "success",
      });
      return response;
    } catch (error) {
      const { errorName, fault, httpStatus, attempts } = describeFailure(error);
      send(context as EventContext, { ...base, errorName, fault, httpStatus, attempts, durationMs: performance.now() - startedAt, outcome: "error" });
      throw error;
    }
  };

/**
 * 시도 한 번을 감싼다. finalizeRequest 단계에서 재시도 미들웨어(priority high)보다 안쪽(priority low)에 둬야 매 시도마다 불린다.
 * 시도 번호는 이 미들웨어가 직접 센다. 재시도 미들웨어가 붙이는 `amz-sdk-request` 헤더에서 읽을 수도 있지만,
 * 그 헤더는 omitSdkHeaders가 지우는 값이라 거기에 기대지 않는다.
 * 안쪽에 deserialize 단계가 있어서 5xx나 FAIL 응답은 해석된 예외로, 연결 실패는 원본 에러로 올라온다.
 */
const createAttemptMiddleware =
  (options: TraceEventsOptions): FinalizeRequestMiddleware<any, any> =>
  (next, context) => {
    let attempt = 0; // 핸들러는 send 한 번마다 만들어지므로 호출마다 새로 센다
    return async (args: FinalizeHandlerArguments<any>) => {
      attempt++;
      const send = createSender(options);
      const base = { ...baseOf(context as EventContext, options.getTraceId?.()), phase: "attempt" as const, attempt };
      const startedAt = performance.now();
      try {
        const response = await next(args);
        const httpStatus = (response.output as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
        send(context as EventContext, { ...base, httpStatus, durationMs: performance.now() - startedAt, outcome: "success" });
        return response;
      } catch (error) {
        const { errorName, fault, httpStatus } = describeFailure(error);
        send(context as EventContext, { ...base, errorName, fault, httpStatus, durationMs: performance.now() - startedAt, outcome: "error" });
        throw error;
      }
    };
  };

const callOptions: InitializeHandlerOptions = {
  name: "emonTraceCallMiddleware",
  tags: ["TRACE"],
  step: "initialize",
  override: true,
};

const attemptOptions: FinalizeRequestHandlerOptions & AbsoluteLocation = {
  name: "emonTraceAttemptMiddleware",
  tags: ["TRACE", "RETRY"],
  step: "finalizeRequest",
  priority: "low",
  override: true,
};

/** `client.middlewareStack.use(getTraceEventsPlugin({ emit, getTraceId }))` */
export const getTraceEventsPlugin = (options: TraceEventsOptions): Pluggable<any, any> => ({
  applyToStack: (clientStack) => {
    clientStack.add(createCallMiddleware(options), callOptions);
    clientStack.add(createAttemptMiddleware(options), attemptOptions);
  },
});
