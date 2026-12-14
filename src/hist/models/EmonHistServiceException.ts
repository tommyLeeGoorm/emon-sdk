import {
  type ServiceExceptionOptions as __ServiceExceptionOptions,
  ServiceException as __ServiceException,
} from "@smithy/core/client";

export type { __ServiceExceptionOptions };

export { __ServiceException };

/**
 * EmonHist 클라이언트가 던지는 모든 서비스 예외의 부모. (client-sso 의 SSOServiceException 대응)
 */
export class EmonHistServiceException extends __ServiceException {
  public static readonly shapeId: string = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.hist#EmonHistServiceException";
  constructor(options: __ServiceExceptionOptions) {
    super(options);
    Object.setPrototypeOf(this, EmonHistServiceException.prototype);
  }
}
