import type { EndpointV2 } from "@smithy/types";

import {
  EmonHistClient as GeneratedClient,
  type EmonHistClientConfig as GeneratedConfig,
  type EmonHistClientResolvedConfig as GeneratedResolvedConfig,
} from "./generated/EmonHistClient";
import { PostScoreHist$, PostUserHist$, errorTypeRegistries } from "./generated/schemas/schemas_0";
import { EMON_DEFAULT_ENDPOINTS, type EmonService } from "../shared/endpoint.js";
import { getEmonLoggerPlugin } from "../shared/loggerPlugin.js";
import { getOmitSdkHeadersPlugin } from "../shared/omitSdkHeaders.js";
import { resolveEmonEnvironmentConfig } from "../shared/environment.js";
import {
  type EmonCredentialsInputConfig,
  type EmonCredentialsResolvedConfig,
  getEmonCredentialsPlugin,
  resolveEmonCredentialsConfig,
} from "./auth/emonCredentials.js";
import {
  getEmonEnvironmentPlugin,
  type EmonEnvironmentInputConfig,
  type EmonEnvironmentResolvedConfig,
} from "./environment/emonEnvironment.js";
import { EmonJsonProtocol } from "./protocols/EmonJsonProtocol.js";

export * from "./generated/commands/index";
export * from "./generated/models/errors";
export * from "./generated/models/models_0";
export { EmonHistServiceException } from "./generated/models/EmonHistServiceException";
export { EmonHistEnvironmentGuardException } from "./errors.js";
export type { EmonCredentials } from "./auth/emonCredentials.js";
export type { EmonEnvironment } from "../shared/environment.js";

// 생성된 설정 타입은 endpoint 를 필수로 요구한다(규칙 세트가 없어서). emon 은 SDK 가 기본 URL 을 가지므로 선택으로 되돌린다.
export interface EmonHistClientConfig
  extends Omit<GeneratedConfig, "endpoint">,
    EmonCredentialsInputConfig,
    EmonEnvironmentInputConfig {
  endpoint?: string;
}
export type EmonHistClientResolvedConfig = GeneratedResolvedConfig & EmonCredentialsResolvedConfig & EmonEnvironmentResolvedConfig;

// 모델의 @emonTestPath 는 생성기가 값을 내보내지 못해 키만 생긴다. 관례(`<경로>_test`)로 값을 채워 B 의 환경 가드를 그대로 쓴다.
for (const op of [PostScoreHist$, PostUserHist$]) {
  const traits = op[3] as { http: [string, string, number]; emonTestPath?: unknown };
  if ("emonTestPath" in traits) traits.emonTestPath = `${traits.http[1]}_test`;
}

const endpointResolverFor =
  (service: EmonService) =>
  (params: { endpoint?: string }): EndpointV2 => ({
    url: new URL(String(params.endpoint ?? EMON_DEFAULT_ENDPOINTS[service]).replace(/\/+$/, "")),
  });

/** 생성된 클라이언트에 emon 프로토콜, 환경 가드, 인증 헤더, 재시도 정책을 꽂는다. */
export class EmonHistClient extends GeneratedClient {
  declare readonly config: EmonHistClientResolvedConfig;

  constructor(config: EmonHistClientConfig) {
    const resolved = resolveEmonCredentialsConfig(resolveEmonEnvironmentConfig({ ...config }));
    super({
      ...resolved,
      protocol: EmonJsonProtocol,
      protocolSettings: { defaultNamespace: "kr.or.hrdkorea.emon.hist", errorTypeRegistries },
      endpointProvider: endpointResolverFor("hist"),
      ignoreConfiguredEndpointUrls: true,
      maxAttempts: config.maxAttempts ?? 3,
      retryMode: "standard",
      requestHandler: config.requestHandler ?? { requestTimeout: 5000 },
    } as unknown as GeneratedConfig);
    this.middlewareStack.use(getEmonLoggerPlugin());
    this.middlewareStack.use(getOmitSdkHeadersPlugin());
    this.middlewareStack.use(getEmonEnvironmentPlugin(this.config));
    this.middlewareStack.use(getEmonCredentialsPlugin(this.config));
  }
}
