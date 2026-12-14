import { EMON_DEFAULT_ENDPOINTS, type EmonService, normalizeEndpoint } from "./endpoint.js";
import type { EmonMiddleware } from "./middleware.js";
import type { EmonFetch, EmonLogger } from "./types.js";

export type EmonEnvironment = "production" | "test";

export interface EmonClientConfig {
  /** 필수, 기본값 없음. 기본을 production으로 두면 설정을 빠뜨린 개발 환경이 운영 emon을 호출할 수 있다. */
  environment: EmonEnvironment;
  /** 목 서버를 가리킬 때만 덮어쓴다. 지정하지 않으면 서비스별 기본 URL을 쓴다. */
  endpoint?: string;
  /** 테스트에서 가짜 전송 수단을 넣는다. 지정하지 않으면 전역 fetch를 쓴다. */
  fetch?: EmonFetch;
  logger?: EmonLogger;
  /** 시도 한 번의 제한 시간(ms). */
  requestTimeout?: number;
  /** 첫 시도를 포함한 최대 시도 횟수. */
  maxAttempts?: number;
  /** 재시도 전 대기 시간(ms). 인자는 지금까지 재시도한 횟수(첫 재시도는 0). 기본은 지수 백오프에 지터를 더한 값이다. */
  retryBackoff?: (retryCount: number) => number;
  /** 호출을 지켜보는 미들웨어. 배열 앞이 바깥쪽이다. 요청과 응답은 볼 수 없다(shared/middleware.ts). */
  middleware?: readonly EmonMiddleware[];
}

export interface EmonResolvedConfig {
  environment: EmonEnvironment;
  endpoint: string;
  fetch: EmonFetch;
  logger?: EmonLogger;
  requestTimeout: number;
  maxAttempts: number;
  retryBackoff: (retryCount: number) => number;
  middleware: readonly EmonMiddleware[];
}

const BASE_DELAY_MS = 100;
const MAX_DELAY_MS = 20_000;
const defaultRetryBackoff = (retryCount: number): number =>
  Math.floor(Math.random() * Math.min(BASE_DELAY_MS * 2 ** retryCount, MAX_DELAY_MS));

export interface ResolveOptions {
  clientName: string;
  service: EmonService;
  defaultRequestTimeout: number;
  defaultMaxAttempts: number;
  /** 테스트 경로가 없는 서비스(otp, substitute-auth)는 true. 가짜 fetch나 endpoint 덮어쓰기 없이 test로 만들 수 없다. */
  requireIsolatedTest: boolean;
}

export const resolveEmonConfig = (config: EmonClientConfig | undefined, o: ResolveOptions): EmonResolvedConfig => {
  const { environment } = config ?? {};
  if (environment !== "production" && environment !== "test") {
    throw new Error(`${o.clientName}: environment 는 'production' | 'test' 여야 합니다.`);
  }
  // 기본 URL이 곧 운영 emon이라, 이 검사가 없으면 test 설정인 개발 서버가 운영을 호출한다.
  if (o.requireIsolatedTest && environment === "test" && !config?.fetch && !config?.endpoint) {
    throw new Error(
      `${o.clientName}: environment='test' 에는 테스트 경로가 없어 기본 URL(운영 emon)로 요청이 나갑니다. ` +
        "fetch(가짜 전송 수단) 또는 endpoint(테스트 서버) 덮어쓰기를 지정하세요."
    );
  }
  const maxAttempts = config?.maxAttempts ?? o.defaultMaxAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error(`${o.clientName}: maxAttempts 는 1 이상의 정수여야 합니다.`);
  }
  return {
    environment,
    endpoint: normalizeEndpoint(config?.endpoint || EMON_DEFAULT_ENDPOINTS[o.service]),
    fetch: config?.fetch ?? globalThis.fetch,
    logger: config?.logger,
    requestTimeout: config?.requestTimeout ?? o.defaultRequestTimeout,
    maxAttempts,
    retryBackoff: config?.retryBackoff ?? defaultRetryBackoff,
    middleware: config?.middleware ?? [],
  };
};
