import { type EmonExceptionOptions, EmonServiceException } from "../shared/errors.js";

export interface SubstituteAuthExceptionOptions extends Omit<EmonExceptionOptions, "$fault"> {
  retVal?: string | undefined;
}

/**
 * EmonSubstituteAuth 클라이언트가 던지는 모든 서비스 예외의 부모.
 * RetVal 누락, 알 수 없는 RetVal, XML이 아닌 응답, HTTP 4xx와 5xx가 모두 이 예외다.
 */
export class EmonSubstituteAuthServiceException extends EmonServiceException {
  override name = "EmonSubstituteAuthServiceException";
  retVal?: string | undefined;
  constructor(options: SubstituteAuthExceptionOptions & { $fault: "client" | "server" }) {
    super(options);
    this.retVal = options.retVal;
  }
}

/**
 * 응답 `<RetVal>102</RetVal>`. emon이 전송을 거절했다.
 * `$fault`를 client로 둔 것은 추정이다. 102의 정확한 뜻과 같은 payload를 다시 보내면 성공하는지 확인되지 않았다.
 */
export class SubstituteAuthRejectedException extends EmonSubstituteAuthServiceException {
  override name = "SubstituteAuthRejectedException";
  constructor(options: SubstituteAuthExceptionOptions) {
    super({ ...options, $fault: "client" });
  }
}
