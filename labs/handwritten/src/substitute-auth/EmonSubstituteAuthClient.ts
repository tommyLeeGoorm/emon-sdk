import {
  type SmithyConfiguration as __SmithyConfiguration,
  type SmithyResolvedConfiguration as __SmithyResolvedConfiguration,
  Client as __Client,
} from "@smithy/core/client";
import { type EndpointInputConfig, type EndpointResolvedConfig, resolveEndpointConfig } from "@smithy/core/endpoints";
import { type HttpHandlerUserInput as __HttpHandlerUserInput, getContentLengthPlugin } from "@smithy/core/protocols";
import {
  type RetryInputConfig,
  type RetryResolvedConfig,
  getRetryPlugin,
  resolveRetryConfig,
} from "@smithy/core/retry";
import { getSchemaSerdePlugin } from "@smithy/core/schema";
import type {
  CheckOptionalClientConfig as __CheckOptionalClientConfig,
  HttpHandlerOptions as __HttpHandlerOptions,
  Logger as __Logger,
  Provider as __Provider,
} from "@smithy/types";

import {
  type EmonEnvironmentInputConfig,
  type EmonEnvironmentResolvedConfig,
  assertTestEnvironmentIsIsolated,
  resolveEmonEnvironmentConfig,
} from "../shared/environment.js";
import { getEmonLoggerPlugin } from "../shared/loggerPlugin.js";
import { getOmitSdkHeadersPlugin } from "../shared/omitSdkHeaders.js";
import type { PostSubstituteAuthCommandInput, PostSubstituteAuthCommandOutput } from "./commands/PostSubstituteAuthCommand.js";
import type { ClientInputEndpointParameters, EndpointParameters } from "./endpoint/EndpointParameters.js";
import { getRuntimeConfig as __getRuntimeConfig } from "./runtimeConfig.js";

export { __Client };

/**
 * @public
 */
export type ServiceInputTypes = PostSubstituteAuthCommandInput;

/**
 * @public
 */
export type ServiceOutputTypes = PostSubstituteAuthCommandOutput;

/**
 * @public
 */
export interface ClientDefaults extends Partial<__SmithyConfiguration<__HttpHandlerOptions>> {
  requestHandler?: __HttpHandlerUserInput;
  /** @internal */
  urlParser?: any;
  /** @internal */
  bodyLengthChecker?: any;
  /** @internal */
  streamCollector?: any;
  /** @internal */
  base64Decoder?: any;
  /** @internal */
  base64Encoder?: any;
  /** @internal */
  utf8Decoder?: any;
  /** @internal */
  utf8Encoder?: any;
  /** @internal */
  runtime?: string;
  /** @internal */
  disableHostPrefix?: boolean;
  /** @internal */
  serviceId?: string;
  retryMode?: string | __Provider<string>;
  logger?: __Logger;
}

/**
 * @public
 */
export type EmonSubstituteAuthClientConfigType = Partial<__SmithyConfiguration<__HttpHandlerOptions>> &
  ClientDefaults &
  RetryInputConfig &
  EndpointInputConfig<EndpointParameters> &
  ClientInputEndpointParameters &
  EmonEnvironmentInputConfig;
/**
 * @public
 */
export interface EmonSubstituteAuthClientConfig extends EmonSubstituteAuthClientConfigType {}

/**
 * @public
 */
export type EmonSubstituteAuthClientResolvedConfigType = __SmithyResolvedConfiguration<__HttpHandlerOptions> &
  Required<ClientDefaults> &
  RetryResolvedConfig &
  EndpointResolvedConfig<EndpointParameters> &
  EmonEnvironmentResolvedConfig;
/**
 * @public
 */
export interface EmonSubstituteAuthClientResolvedConfig extends EmonSubstituteAuthClientResolvedConfigType {}

/**
 * emon 대체인증 결과 전송 클라이언트. otp 와 호스트/프로토콜(응답이 XML)이 달라 별도 클라이언트다
 * (AWS 도 서비스 하나에 클라이언트 하나). 인증 헤더 없음(본문에 AGTID 포함).
 *
 * environment='test' 이면 가짜 requestHandler 나 endpoint 덮어쓰기가 있어야 생성된다(shared/environment.ts 참고).
 * @public
 */
export class EmonSubstituteAuthClient extends __Client<
  __HttpHandlerOptions,
  ServiceInputTypes,
  ServiceOutputTypes,
  EmonSubstituteAuthClientResolvedConfig
> {
  readonly config: EmonSubstituteAuthClientResolvedConfig;

  constructor(...[configuration]: __CheckOptionalClientConfig<EmonSubstituteAuthClientConfig>) {
    // runtimeConfig 가 requestHandler 를 채우기 전에, 사용자가 넘긴 원본으로 검사해야 한다.
    resolveEmonEnvironmentConfig((configuration || {}) as EmonSubstituteAuthClientConfig);
    assertTestEnvironmentIsIsolated("EmonSubstituteAuthClient", configuration);
    const _config_0 = __getRuntimeConfig(configuration || ({} as EmonSubstituteAuthClientConfig));
    super(_config_0 as any);
    this.initConfig = _config_0;
    // 기본 maxAttempts 는 1. OTP 와 달리 설정으로 올릴 수 있다.
    //  - 왜 기본 1: 호출하는 앱이 이미 인라인 백오프 재시도(retryWithBackoff)와 Bull 큐 재시도를 갖고 있다.
    //    SDK 까지 재시도하면 시도 횟수가 (SDK x 인라인 x 큐)로 곱해진다.
    //  - 왜 막지는 않음: emon 이 m_trnID 로 중복 전송을 걸러 주는지(멱등성)가 확인되지 않았다. 확인되면 올려도 되고,
    //    앱이 재시도를 SDK 로 일원화하려는 경우도 있으므로 선택권을 남겼다.
    const _config_1 = resolveRetryConfig(_config_0, { defaultMaxAttempts: 1 });
    const _config_2 = resolveEndpointConfig(_config_1);
    this.config = _config_2 as unknown as EmonSubstituteAuthClientResolvedConfig;
    this.middlewareStack.use(getSchemaSerdePlugin(this.config));
    this.middlewareStack.use(getEmonLoggerPlugin());
    this.middlewareStack.use(getRetryPlugin(this.config));
    this.middlewareStack.use(getContentLengthPlugin(this.config));
    this.middlewareStack.use(getOmitSdkHeadersPlugin());
  }

  destroy(): void {
    super.destroy();
  }
}
