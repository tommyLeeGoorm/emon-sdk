import type { ExceptionOptionType as __ExceptionOptionType } from "@smithy/core/client";

import { EmonHistServiceException as __BaseException } from "./EmonHistServiceException.js";

/**
 * emon 이 HTTP 400 으로 돌려주는 검증 실패. 응답 바디의 `msg` 가 message 가 된다.
 */
export class EmonHistValidationException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.hist#EmonHistValidationException";
  readonly name = "EmonHistValidationException" as const;
  readonly $fault = "client" as const;
  constructor(opts: __ExceptionOptionType<EmonHistValidationException, __BaseException>) {
    super({
      name: "EmonHistValidationException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, EmonHistValidationException.prototype);
  }
}

/**
 * 인증 헤더(X-TQIAPI-*) 거부. HTTP 401/403 가정 (실제 emon 응답 코드는 확인하지 못함, 추측).
 */
export class EmonHistUnauthorizedException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.hist#EmonHistUnauthorizedException";
  readonly name = "EmonHistUnauthorizedException" as const;
  readonly $fault = "client" as const;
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
 * environment 가 'test' 인데 `_test` 경로가 없는 오퍼레이션을 부르려 할 때, 네트워크에 나가기 전에 던진다.
 * 서버 응답이 아니라 클라이언트 쪽 가드이므로 모델링된 에러가 아니다.
 */
export class EmonHistEnvironmentGuardException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.hist#EmonHistEnvironmentGuardException";
  readonly name = "EmonHistEnvironmentGuardException" as const;
  readonly $fault = "client" as const;
  constructor(message: string) {
    super({
      name: "EmonHistEnvironmentGuardException",
      $fault: "client",
      $metadata: {},
      message,
    });
    Object.setPrototypeOf(this, EmonHistEnvironmentGuardException.prototype);
  }
}
