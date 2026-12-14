import type { EmonResponseMetadata } from "./types.js";

export interface EmonExceptionOptions {
  message: string;
  $fault: "client" | "server";
  $metadata?: EmonResponseMetadata;
}

/** 모델링된 예외는 항상 client 쪽 실패라서 `$fault`를 받지 않는다. */
export type EmonClientFaultOptions = Omit<EmonExceptionOptions, "$fault">;

/** 서비스별 부모 예외(EmonHistServiceException 등)의 공통 부모. */
export class EmonServiceException extends Error {
  override name = "EmonServiceException";
  readonly $fault: "client" | "server";
  readonly $metadata: EmonResponseMetadata;

  constructor(options: EmonExceptionOptions) {
    super(options.message);
    this.$fault = options.$fault;
    this.$metadata = options.$metadata ?? {};
  }
}
