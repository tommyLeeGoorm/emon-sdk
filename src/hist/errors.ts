import { EmonHistServiceException } from "./generated/models/EmonHistServiceException";

/**
 * environment 가 'test' 인데 `_test` 경로가 없는 오퍼레이션을 부르려 할 때, 네트워크에 나가기 전에 던진다.
 * 서버 응답이 아니라 클라이언트 쪽 가드라서 모델에 없고, 손으로 쓴다.
 */
export class EmonHistEnvironmentGuardException extends EmonHistServiceException {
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
