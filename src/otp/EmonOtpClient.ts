import {
  type SmithyConfiguration as __SmithyConfiguration,
  type SmithyResolvedConfiguration as __SmithyResolvedConfiguration,
  Client as __Client,
} from "@smithy/core/client";
import { type EndpointInputConfig, type EndpointResolvedConfig, resolveEndpointConfig } from "@smithy/core/endpoints";
import { type HttpHandlerUserInput as __HttpHandlerUserInput, getContentLengthPlugin } from "@smithy/core/protocols";
import { type RetryResolvedConfig, getRetryPlugin } from "@smithy/core/retry";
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
import type { VerifyOtpCommandInput, VerifyOtpCommandOutput } from "./commands/VerifyOtpCommand.js";
import type { ClientInputEndpointParameters, EndpointParameters } from "./endpoint/EndpointParameters.js";
import { getRuntimeConfig as __getRuntimeConfig } from "./runtimeConfig.js";
import { type EmonOtpRetryInputConfig, resolveEmonOtpRetryConfig } from "./retry/resolveEmonOtpRetryConfig.js";

export { __Client };

/**
 * @public
 */
export type ServiceInputTypes = VerifyOtpCommandInput;

/**
 * @public
 */
export type ServiceOutputTypes = VerifyOtpCommandOutput;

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
export type EmonOtpClientConfigType = Partial<__SmithyConfiguration<__HttpHandlerOptions>> &
  ClientDefaults &
  EmonOtpRetryInputConfig &
  EndpointInputConfig<EndpointParameters> &
  ClientInputEndpointParameters &
  EmonEnvironmentInputConfig;
/**
 * @public
 */
export interface EmonOtpClientConfig extends EmonOtpClientConfigType {}

/**
 * @public
 */
export type EmonOtpClientResolvedConfigType = __SmithyResolvedConfiguration<__HttpHandlerOptions> &
  Required<ClientDefaults> &
  RetryResolvedConfig &
  EndpointResolvedConfig<EndpointParameters> &
  EmonEnvironmentResolvedConfig;
/**
 * @public
 */
export interface EmonOtpClientResolvedConfig extends EmonOtpClientResolvedConfigType {}

/**
 * emon mOTP 인증 API 클라이언트. 인증 헤더가 없고(요청 본문에 AGTID 포함) 재시도하지 않는다.
 *
 * 개발 환경에서 가짜 SUCCESS 를 돌려주는 분기는 SDK 에 넣지 않았다.
 * 개발 환경에서는 requestHandler 로 가짜 핸들러를 주입하는 쪽이 코드 경로를 그대로 타서 안전하다.
 * @public
 */
export class EmonOtpClient extends __Client<
  __HttpHandlerOptions,
  ServiceInputTypes,
  ServiceOutputTypes,
  EmonOtpClientResolvedConfig
> {
  readonly config: EmonOtpClientResolvedConfig;

  constructor(...[configuration]: __CheckOptionalClientConfig<EmonOtpClientConfig>) {
    // runtimeConfig 가 requestHandler 를 채우기 전에, 사용자가 넘긴 원본으로 검사해야 한다.
    resolveEmonEnvironmentConfig((configuration || {}) as EmonOtpClientConfig);
    assertTestEnvironmentIsIsolated("EmonOtpClient", configuration);
    const _config_0 = __getRuntimeConfig(configuration || ({} as EmonOtpClientConfig));
    super(_config_0 as any);
    this.initConfig = _config_0;
    const _config_1 = resolveEmonOtpRetryConfig(_config_0 as typeof _config_0 & EmonOtpRetryInputConfig);
    const _config_2 = resolveEndpointConfig(_config_1);
    this.config = _config_2 as unknown as EmonOtpClientResolvedConfig;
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
