import {
  type ServiceExceptionOptions as __ServiceExceptionOptions,
  ServiceException as __ServiceException,
} from "@smithy/core/client";

export type { __ServiceExceptionOptions };

export { __ServiceException };

/**
 * EmonOtp 클라이언트가 던지는 모든 서비스 예외의 부모.
 */
export class EmonOtpServiceException extends __ServiceException {
  public static readonly shapeId: string = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.otp#EmonOtpServiceException";
  constructor(options: __ServiceExceptionOptions) {
    super(options);
    Object.setPrototypeOf(this, EmonOtpServiceException.prototype);
  }
}
