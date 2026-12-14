/** 응답 메타데이터. 성공 응답은 `$metadata`로, 예외는 `err.$metadata`로 받는다. */
export interface EmonResponseMetadata {
  httpStatusCode?: number;
  /** 실제로 보낸 횟수(첫 시도 포함). */
  attempts?: number;
  /** 재시도 사이에 기다린 시간의 합(ms). */
  totalRetryDelay?: number;
}

export type EmonOutput<T> = T & { $metadata: EmonResponseMetadata };

export type EmonFetch = typeof fetch;

export interface EmonLogger {
  debug?: (...content: unknown[]) => void;
  info?: (...content: unknown[]) => void;
  warn?: (...content: unknown[]) => void;
  error?: (...content: unknown[]) => void;
}

/** 호출마다 줄 수 있는 옵션. */
export interface EmonCallOptions {
  abortSignal?: AbortSignal;
}
