import {
  type ServiceExceptionOptions as __ServiceExceptionOptions,
  ServiceException as __ServiceException,
} from "@smithy/core/client";

export type { __ServiceExceptionOptions };

export { __ServiceException };

/**
 * EmonSubstituteAuth 클라이언트가 던지는 모든 서비스 예외의 부모.
 * RetVal 누락 / 알 수 없는 RetVal / XML 이 아닌 응답 / HTTP 4xx·5xx 는 모두 이 예외로 던진다.
 */
export class EmonSubstituteAuthServiceException extends __ServiceException {
  public static readonly shapeId: string =
    "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.substituteauth#EmonSubstituteAuthServiceException";
  constructor(options: __ServiceExceptionOptions) {
    super(options);
    Object.setPrototypeOf(this, EmonSubstituteAuthServiceException.prototype);
  }
}
