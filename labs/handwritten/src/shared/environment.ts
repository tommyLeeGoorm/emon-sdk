export type EmonEnvironment = "production" | "test";

export interface EmonEnvironmentInputConfig {
  /**
   * 필수, 기본값 없음. 기본을 'production' 으로 두면 설정을 빠뜨린 개발 환경이 운영 emon 을 때릴 수 있다.
   */
  environment: EmonEnvironment;
}

export interface EmonEnvironmentResolvedConfig {
  environment: EmonEnvironment;
}

export const resolveEmonEnvironmentConfig = <T>(
  input: T & EmonEnvironmentInputConfig
): T & EmonEnvironmentResolvedConfig => {
  if (input.environment !== "production" && input.environment !== "test") {
    throw new Error("emon client: environment 는 'production' | 'test' 여야 합니다.");
  }
  return input;
};

/**
 * 테스트 경로(`_test`)가 없는 서비스(otp, substituteAuth)용 안전장치.
 *
 * 이 서비스들은 기본 URL 이 곧 운영 emon 이고 hist 처럼 경로만 바꿔 테스트 서버로 보낼 방법이 없다.
 * environment 가 'test' 인데 (1) 가짜 requestHandler 도 (2) endpoint 덮어쓰기도 없으면 요청은 그대로 운영 emon 으로 나간다.
 * 개발 서버가 설정만 믿고 운영을 때리는 사고를 막기 위해 생성자에서 바로 실패시킨다.
 *
 * 반드시 "사용자가 넘긴 원본 설정"에 대해 호출해야 한다 (runtimeConfig 가 requestHandler 를 항상 채워 넣기 때문).
 * requestHandler 가 옵션 객체(NodeHttpHandler 생성 옵션)면 실제 네트워크를 타므로 handle() 을 가진 인스턴스만 인정한다.
 */
export const assertTestEnvironmentIsIsolated = (
  serviceName: string,
  config: { environment?: unknown; requestHandler?: unknown; endpoint?: unknown } | undefined
): void => {
  if (config?.environment !== "test") {
    return;
  }
  const hasFakeHandler =
    typeof config.requestHandler === "object" &&
    config.requestHandler !== null &&
    typeof (config.requestHandler as { handle?: unknown }).handle === "function";
  const hasEndpointOverride = config.endpoint !== undefined && config.endpoint !== "";
  if (!hasFakeHandler && !hasEndpointOverride) {
    throw new Error(
      `${serviceName}: environment='test' 에는 테스트 경로가 없어 기본 URL(운영 emon)로 요청이 나갑니다. ` +
        "requestHandler(가짜 핸들러) 또는 endpoint(테스트 서버) 덮어쓰기를 지정하세요."
    );
  }
};
