import type { ExceptionOptionType as __ExceptionOptionType } from "@smithy/core/client";

import { EmonSubstituteAuthServiceException as __BaseException } from "./EmonSubstituteAuthServiceException.js";

/**
 * 응답 `<RetVal>102</RetVal>`. emon 이 전송을 거절했다는 뜻이다.
 *
 * $fault "client" 는 추정이다. 102 의 정확한 의미(payload 오류인지, 일시적 거절인지)와 같은 payload 를 다시
 * 보내면 성공할 수 있는지가 확인되지 않았다.
 * 확정 전까지는 재시도 대상이 아닌 client 로 둔다.
 */
export class SubstituteAuthRejectedException extends __BaseException {
  public static readonly shapeId: string = "kr.or.hrdkorea.emon.substituteauth#SubstituteAuthRejectedException";
  readonly name = "SubstituteAuthRejectedException" as const;
  readonly $fault = "client" as const;
  retVal?: string | undefined;
  constructor(opts: __ExceptionOptionType<SubstituteAuthRejectedException, __BaseException>) {
    super({
      name: "SubstituteAuthRejectedException",
      $fault: "client",
      ...opts,
    });
    Object.setPrototypeOf(this, SubstituteAuthRejectedException.prototype);
    this.retVal = opts.retVal;
  }
}
