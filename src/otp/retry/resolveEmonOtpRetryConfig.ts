import {
  type RetryInputConfig,
  type RetryResolvedConfig,
  resolveRetryConfig,
} from "@smithy/core/retry";

/**
 * OTP 인증은 재시도 금지.
 *
 * 이유: otp_accredit 는 비멱등이다. 서버는 시도할 때마다 실패 횟수를 세고(5회 실패 시 AP009 로 잠금),
 * 응답을 못 받은 타임아웃/5xx 에서도 서버 쪽에서는 이미 한 번 시도로 계산됐을 수 있다.
 * 클라이언트가 자동으로 다시 보내면 사용자가 모르는 사이에 시도 횟수가 소진되어 잠금이 앞당겨진다.
 *
 * 강제(조용히 1로 덮어쓰기) 대신 "막기(생성 시 예외)"를 택했다.
 * - 조용히 덮어쓰면 `maxAttempts: 3` 을 넣은 사람은 재시도가 켜졌다고 오해한 채 운영한다.
 * - 설정 실수는 서비스 기동 시점에 바로 드러나는 편이 낫다.
 * 타입으로도 `maxAttempts?: 1`, `retryStrategy?: never` 로 좁혀 컴파일 시점에 먼저 걸리게 했다
 * (JS 호출자나 as any 를 위해 런타임 검사를 함께 둔다).
 */
export interface EmonOtpRetryInputConfig extends Omit<RetryInputConfig, "maxAttempts" | "retryStrategy"> {
  maxAttempts?: 1;
  retryStrategy?: never;
}

export const resolveEmonOtpRetryConfig = <T>(
  input: T & EmonOtpRetryInputConfig & { retryMode: string | (() => Promise<string>) }
): T & RetryResolvedConfig => {
  const { maxAttempts, retryStrategy } = input as { maxAttempts?: unknown; retryStrategy?: unknown };
  if (maxAttempts !== undefined && maxAttempts !== 1) {
    throw new Error("EmonOtpClient: OTP 인증은 비멱등이라 maxAttempts 를 1 이외로 설정할 수 없습니다.");
  }
  if (retryStrategy !== undefined) {
    throw new Error("EmonOtpClient: OTP 인증은 비멱등이라 retryStrategy 를 지정할 수 없습니다.");
  }
  return resolveRetryConfig(
    Object.assign(input, { maxAttempts: 1 }),
    { defaultMaxAttempts: 1 }
  );
};
