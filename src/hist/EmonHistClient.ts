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

import { getEmonLoggerPlugin } from "../shared/loggerPlugin.js";
import { getOmitSdkHeadersPlugin } from "../shared/omitSdkHeaders.js";
import {
  type EmonCredentialsInputConfig,
  type EmonCredentialsResolvedConfig,
  getEmonCredentialsPlugin,
  resolveEmonCredentialsConfig,
} from "./auth/emonCredentials.js";
import type { PostScoreHistCommandInput, PostScoreHistCommandOutput } from "./commands/PostScoreHistCommand.js";
import type { PostUserHistCommandInput, PostUserHistCommandOutput } from "./commands/PostUserHistCommand.js";
import type { ClientInputEndpointParameters, EndpointParameters } from "./endpoint/EndpointParameters.js";
import {
  type EmonEnvironmentInputConfig,
  type EmonEnvironmentResolvedConfig,
  getEmonEnvironmentPlugin,
  resolveEmonEnvironmentConfig,
} from "./environment/emonEnvironment.js";
import { getRuntimeConfig as __getRuntimeConfig } from "./runtimeConfig.js";

export { __Client };

/**
 * @public
 */
export type ServiceInputTypes = PostScoreHistCommandInput | PostUserHistCommandInput;

/**
 * @public
 */
export type ServiceOutputTypes = PostScoreHistCommandOutput | PostUserHistCommandOutput;

/**
 * client-sso 의 ClientDefaults 를 축소한 것. @internal 표시된 것들은 런타임 설정(runtimeConfig)이 채운다.
 * @public
 */
export interface ClientDefaults extends Partial<__SmithyConfiguration<__HttpHandlerOptions>> {
  /** HTTP 핸들러 인스턴스 또는 NodeHttpHandler 생성 옵션. 테스트에서는 가짜 핸들러를 주입한다. */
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
  /** 재시도 모드. standard 만 사용한다. */
  retryMode?: string | __Provider<string>;
  /** 로거 (apiKey 는 어떤 경로로도 로거에 넘기지 않는다). */
  logger?: __Logger;
}

/**
 * @public
 */
export type EmonHistClientConfigType = Partial<__SmithyConfiguration<__HttpHandlerOptions>> &
  ClientDefaults &
  RetryInputConfig &
  EndpointInputConfig<EndpointParameters> &
  ClientInputEndpointParameters &
  EmonCredentialsInputConfig &
  EmonEnvironmentInputConfig;
/**
 * @public
 */
export interface EmonHistClientConfig extends EmonHistClientConfigType {}

/**
 * @public
 */
export type EmonHistClientResolvedConfigType = __SmithyResolvedConfiguration<__HttpHandlerOptions> &
  Required<ClientDefaults> &
  RetryResolvedConfig &
  EndpointResolvedConfig<EndpointParameters> &
  EmonCredentialsResolvedConfig &
  EmonEnvironmentResolvedConfig;
/**
 * @public
 */
export interface EmonHistClientResolvedConfig extends EmonHistClientResolvedConfigType {}

/**
 * emon hist(이력 전송) API 클라이언트.
 * @public
 */
export class EmonHistClient extends __Client<
  __HttpHandlerOptions,
  ServiceInputTypes,
  ServiceOutputTypes,
  EmonHistClientResolvedConfig
> {
  /**
   * 생성자 설정이 해석(resolve)·정규화된 결과.
   */
  readonly config: EmonHistClientResolvedConfig;

  constructor(...[configuration]: __CheckOptionalClientConfig<EmonHistClientConfig>) {
    const _config_0 = __getRuntimeConfig(configuration || ({} as EmonHistClientConfig));
    super(_config_0 as any);
    this.initConfig = _config_0;
    // resolveXConfig 체인: 각 단계는 앞 단계의 결과를 받아 필드를 추가/정규화한다.
    const _config_1 = resolveEmonEnvironmentConfig(_config_0);
    const _config_2 = resolveEmonCredentialsConfig(_config_1);
    const _config_3 = resolveRetryConfig(_config_2, { defaultMaxAttempts: 3 });
    const _config_4 = resolveEndpointConfig(_config_3);
    this.config = _config_4 as unknown as EmonHistClientResolvedConfig;
    this.middlewareStack.use(getSchemaSerdePlugin(this.config));
    this.middlewareStack.use(getEmonLoggerPlugin());
    this.middlewareStack.use(getRetryPlugin(this.config));
    this.middlewareStack.use(getContentLengthPlugin(this.config));
    this.middlewareStack.use(getOmitSdkHeadersPlugin());
    this.middlewareStack.use(getEmonEnvironmentPlugin(this.config));
    this.middlewareStack.use(getEmonCredentialsPlugin(this.config));
  }

  /**
   * 하부 소켓 정리. Node 에서는 사용을 마친 클라이언트에서 호출하는 편이 좋다.
   */
  destroy(): void {
    super.destroy();
  }
}
