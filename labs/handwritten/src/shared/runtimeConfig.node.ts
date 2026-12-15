import { NoOpLogger } from "@smithy/core/client";
import { parseUrl } from "@smithy/core/protocols";
import { calculateBodyLength, fromBase64, fromUtf8, toBase64, toUtf8 } from "@smithy/core/serde";
import { NodeHttpHandler, streamCollector } from "@smithy/node-http-handler";

/**
 * client-sso 의 runtimeConfig.ts + runtimeConfig.shared.ts 에서 두 클라이언트가 공유하는 Node 런타임 값만 모았다.
 * SSO 의 runtimeConfig 가 하는 일 중 의도적으로 뺀 것:
 *  - 환경변수/~/.aws 설정 파일 로딩 (loadNodeConfig): maxAttempts, retryMode, region ... 를 외부에서 읽지 않는다.
 *  - defaultsMode(타임아웃 프리셋), userAgent, sigv4 httpAuthSchemes
 */
export const getNodeRuntimeValues = (
  config: {
    requestHandler?: any;
    logger?: any;
    base64Decoder?: any;
    base64Encoder?: any;
    utf8Decoder?: any;
    utf8Encoder?: any;
    bodyLengthChecker?: any;
    streamCollector?: any;
    urlParser?: any;
    disableHostPrefix?: boolean;
    retryMode?: any;
  } | undefined,
  defaults: { requestTimeoutMs: number }
) => ({
  base64Decoder: config?.base64Decoder ?? fromBase64,
  base64Encoder: config?.base64Encoder ?? toBase64,
  bodyLengthChecker: config?.bodyLengthChecker ?? calculateBodyLength,
  disableHostPrefix: config?.disableHostPrefix ?? false,
  // 지정하지 않으면 endpoint 미덮어쓰기 시 AWS_ENDPOINT_URL* 환경변수와 ~/.aws 설정 파일을 읽어 endpoint 를 바꿔 버린다.
  // (SDK 는 env 를 읽지 않는다는 원칙과 충돌하고, 의도치 않게 운영/개발 URL 이 바뀔 수 있다)
  ignoreConfiguredEndpointUrls: true,
  logger: config?.logger ?? new NoOpLogger(),
  requestHandler: NodeHttpHandler.create(config?.requestHandler ?? { requestTimeout: defaults.requestTimeoutMs }),
  // resolveRetryConfig 의 PreviouslyResolved 가 요구한다. "standard" 외에는 쓰지 않는다.
  retryMode: config?.retryMode ?? "standard",
  runtime: "node",
  streamCollector: config?.streamCollector ?? streamCollector,
  urlParser: config?.urlParser ?? parseUrl,
  utf8Decoder: config?.utf8Decoder ?? fromUtf8,
  utf8Encoder: config?.utf8Encoder ?? toUtf8,
});
