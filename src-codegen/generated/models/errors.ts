// smithy-typescript generated code
import type { ExceptionOptionType as __ExceptionOptionType } from "@smithy/core/client";

import { EmonHistServiceException as __BaseException } from "./EmonHistServiceException";

/**
 * 인증 헤더 거부. HTTP 401 가정.
 * @public
 */
export class EmonHistUnauthorizedException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.hist#EmonHistUnauthorizedException";
  readonly name = "EmonHistUnauthorizedException" as const;
  readonly $fault = "client" as const;
  /**
   * @internal
   */
  constructor(opts: __ExceptionOptionType<EmonHistUnauthorizedException, __BaseException>) {
    super({
      name: "EmonHistUnauthorizedException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, EmonHistUnauthorizedException.prototype);
  }
}

/**
 * HTTP 400. 응답 바디의 msg 가 message 가 된다.
 * @public
 */
export class EmonHistValidationException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.hist#EmonHistValidationException";
  readonly name = "EmonHistValidationException" as const;
  readonly $fault = "client" as const;
  /**
   * @internal
   */
  constructor(opts: __ExceptionOptionType<EmonHistValidationException, __BaseException>) {
    super({
      name: "EmonHistValidationException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, EmonHistValidationException.prototype);
  }
}
