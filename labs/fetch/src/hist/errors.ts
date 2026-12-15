import { type EmonClientFaultOptions, EmonServiceException } from "../shared/errors.js";

/** EmonHist 클라이언트가 던지는 모든 서비스 예외의 부모. 모델링되지 않은 HTTP 실패(5xx 등)도 이 예외다. */
export class EmonHistServiceException extends EmonServiceException {
  override name = "EmonHistServiceException";
}

/** HTTP 400. 응답 본문의 `msg`가 message가 된다. */
export class EmonHistValidationException extends EmonHistServiceException {
  override name = "EmonHistValidationException";
  constructor(options: EmonClientFaultOptions) {
    super({ ...options, $fault: "client" });
  }
}

/** 인증 헤더(X-TQIAPI-*) 거부. HTTP 401 가정이다(emon의 실제 응답 코드는 확인하지 못했다). */
export class EmonHistUnauthorizedException extends EmonHistServiceException {
  override name = "EmonHistUnauthorizedException";
  constructor(options: EmonClientFaultOptions) {
    super({ ...options, $fault: "client" });
  }
}

/** environment가 test인데 `_test` 경로가 없는 오퍼레이션을 부르면 요청 전에 던진다. 서버 응답이 아니다. */
export class EmonHistEnvironmentGuardException extends EmonHistServiceException {
  override name = "EmonHistEnvironmentGuardException";
  constructor(message: string) {
    super({ message, $fault: "client" });
  }
}
