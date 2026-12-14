import { type EmonExceptionOptions, EmonServiceException } from "../shared/errors.js";

export interface OtpExceptionOptions extends Omit<EmonExceptionOptions, "$fault"> {
  code?: string | undefined;
}

/**
 * EmonOtp 클라이언트가 던지는 모든 서비스 예외의 부모. HTTP 5xx와 목록에 없는 FAIL 코드도 이 예외다.
 * 아래 모델링된 예외는 모두 HTTP 200 + `status: FAIL`로 오고, 의도적으로 `$retryable` 같은 재시도 표시를 두지 않는다.
 */
export class EmonOtpServiceException extends EmonServiceException {
  override name = "EmonOtpServiceException";
  code?: string | undefined;
  constructor(options: OtpExceptionOptions & { $fault: "client" | "server" }) {
    super(options);
    this.code = options.code;
  }
}

/** 시도 횟수 초과로 인증이 잠긴 상태(AP009). */
export class OtpAttemptLimitExceededException extends EmonOtpServiceException {
  override name = "OtpAttemptLimitExceededException";
  constructor(options: OtpExceptionOptions) {
    super({ ...options, $fault: "client" });
  }
}

/**
 * IE001 / CE001 / CE002 / CE003.
 * 기존 연동 코드는 이 코드를 "번호가 틀림"이 아니라 "emon 서버 오류"로 다룬다. B와 같이 client로 두었지만 도메인 담당자와 확정해야 한다.
 */
export class InvalidOtpException extends EmonOtpServiceException {
  override name = "InvalidOtpException";
  constructor(options: OtpExceptionOptions) {
    super({ ...options, $fault: "client" });
  }
}
