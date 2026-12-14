import type { EmonCallContext, EmonMiddleware } from "./middleware.js";

/**
 * emon 호출 하나를 trace 서비스로 보내는 이벤트. 입력, 출력, 헤더, apiKey, 응답 본문은 담지 않는다.
 * 이 모양에 있는 필드만 이 파일에서 하나씩 꺼내 만든다(에러 객체나 컨텍스트를 통째로 복사하지 않는다).
 */
export interface EmonTraceEvent {
  /** getTraceId가 돌려준 값. 없으면 undefined. */
  traceId?: string;
  clientName: string;
  commandName: string;
  /** attempt는 HTTP 시도 한 번, call은 재시도를 포함한 오퍼레이션 전체. */
  phase: "attempt" | "call";
  /** attempt 이벤트만: 시도 번호(첫 시도가 1). */
  attempt?: number;
  /** call 이벤트만: 실제로 보낸 총 횟수. 요청을 보내기 전에 실패하면 없다. */
  attempts?: number;
  /** 연결 실패나 시간 초과면 없다. */
  httpStatus?: number;
  durationMs: number;
  outcome: "success" | "error";
  /** 실패일 때 예외 이름. 모델링된 예외 이름이거나 TypeError, TimeoutError 같은 원본 에러 이름이다. */
  errorName?: string;
  /** 모델링된 예외일 때만. 연결 실패 같은 원본 에러에는 없다. */
  fault?: "client" | "server";
}

export interface TraceEventsOptions {
  /**
   * 이벤트를 받는다. SDK는 await하지 않고, 던지거나 reject해도 삼킨 뒤 logger.warn으로만 남긴다.
   * 전송이 느려도 emon 호출은 늦어지지 않지만, 큐에 넣는 정도로 가볍게 구현해야 한다.
   */
  emit: (event: EmonTraceEvent) => void | Promise<void>;
  /** 각 호출과 시도가 시작될 때 호출한다. 앱이 AsyncLocalStorage에서 traceId를 꺼내 돌려준다. SDK는 traceId가 무엇인지 모른다. */
  getTraceId?: () => string | undefined;
}

interface FailureInfo {
  errorName?: string;
  fault?: "client" | "server";
  httpStatus?: number;
  attempts?: number;
}

const describeFailure = (error: unknown): FailureInfo => {
  const e = error as { name?: unknown; $fault?: unknown; $metadata?: { httpStatusCode?: number; attempts?: number } } | null;
  return {
    errorName: typeof e?.name === "string" ? e.name : undefined,
    fault: e?.$fault === "client" || e?.$fault === "server" ? e.$fault : undefined,
    httpStatus: e?.$metadata?.httpStatusCode,
    attempts: e?.$metadata?.attempts,
  };
};

/** emon 호출과 시도마다 이벤트를 하나씩 emit하는 미들웨어. `middleware: [withTraceEvents({ emit })]`로 넣는다. */
export const withTraceEvents = ({ emit, getTraceId }: TraceEventsOptions): EmonMiddleware => {
  const send = (context: EmonCallContext, event: EmonTraceEvent) => {
    const warn = (error: unknown) => {
      const e = error as { name?: string; message?: string };
      context.logger?.warn?.({
        clientName: context.clientName,
        commandName: context.commandName,
        middleware: "withTraceEvents",
        error: { name: e?.name, message: e?.message },
      });
    };
    try {
      void Promise.resolve(emit(event)).catch(warn);
    } catch (error) {
      warn(error);
    }
  };

  return {
    name: "withTraceEvents",
    async call(context, next) {
      const traceId = getTraceId?.();
      const base = { traceId, clientName: context.clientName, commandName: context.commandName, phase: "call" as const };
      const startedAt = performance.now();
      try {
        const { $metadata } = await next();
        send(context, {
          ...base,
          attempts: $metadata.attempts,
          httpStatus: $metadata.httpStatusCode,
          durationMs: performance.now() - startedAt,
          outcome: "success",
        });
      } catch (error) {
        send(context, { ...base, ...describeFailure(error), durationMs: performance.now() - startedAt, outcome: "error" });
        throw error;
      }
    },
    async attempt(context, next) {
      const traceId = getTraceId?.();
      const base = {
        traceId,
        clientName: context.clientName,
        commandName: context.commandName,
        phase: "attempt" as const,
        attempt: context.attempt,
      };
      const startedAt = performance.now();
      try {
        const { httpStatus } = await next();
        send(context, { ...base, httpStatus, durationMs: performance.now() - startedAt, outcome: "success" });
      } catch (error) {
        const { attempts: _attempts, ...failure } = describeFailure(error);
        send(context, { ...base, ...failure, durationMs: performance.now() - startedAt, outcome: "error" });
        throw error;
      }
    },
  };
};
