import type { ExceptionOptionType as __ExceptionOptionType } from "@smithy/core/client";

import { EmonOtpServiceException as __BaseException } from "./EmonOtpServiceException.js";

/*
 * 아래 에러는 모두 HTTP 200 + 바디 `status: 'FAIL'` + `code` 로 내려온다 (HTTP 상태코드로 구분되지 않음).
 * 전부 $fault "client" 이고, $retryable 을 설정하지 않는다 (설정하면 isRetryableByTrait 가 true 가 되어 재시도 대상이 된다).
 */

/**
 * 시도 횟수 초과로 인증이 잠긴 상태 (코드 AP009).
 */
export class OtpAttemptLimitExceededException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.otp#OtpAttemptLimitExceededException";
  readonly name = "OtpAttemptLimitExceededException" as const;
  readonly $fault = "client" as const;
  code?: string | undefined;
  constructor(opts: __ExceptionOptionType<OtpAttemptLimitExceededException, __BaseException>) {
    super({
      name: "OtpAttemptLimitExceededException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, OtpAttemptLimitExceededException.prototype);
    this.code = opts.code;
  }
}

/**
 * 코드 IE001 / CE001 / CE002 / CE003.
 *
 * 주의(의미 불일치 가능성): 기존 연동 코드는 이 코드들을 "인증 번호가 틀림"이 아니라
 * "emon 측 서버 오류(결과 불확정)"로 다룬다.
 * 이 PoC 는 요청 사양대로 InvalidOtpException($fault client)으로 모델링했지만, 실제 도입 시에는
 * 이름과 $fault 를 도메인 담당자와 확정해야 한다.
 */
export class InvalidOtpException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.otp#InvalidOtpException";
  readonly name = "InvalidOtpException" as const;
  readonly $fault = "client" as const;
  code?: string | undefined;
  constructor(opts: __ExceptionOptionType<InvalidOtpException, __BaseException>) {
    super({
      name: "InvalidOtpException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, InvalidOtpException.prototype);
    this.code = opts.code;
  }
}
