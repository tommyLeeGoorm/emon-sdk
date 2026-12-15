import { defaultEndpointResolver } from "./endpoint/endpointResolver.js";
import type { EmonHistClientConfig } from "./EmonHistClient.js";
import { EmonJsonProtocol } from "./protocols/EmonJsonProtocol.js";
import { errorTypeRegistries } from "./schemas/schemas_0.js";

/**
 * client-sso 의 runtimeConfig.shared.ts 대응: 런타임(node/browser)과 무관한 기본값.
 * protocol / protocolSettings 는 Client 생성자가 `new protocol(protocolSettings)` 로 인스턴스화한다.
 */
export const getRuntimeConfig = (config: EmonHistClientConfig) => {
  return {
    apiVersion: "v2",
    endpointProvider: config?.endpointProvider ?? defaultEndpointResolver,
    protocol: config?.protocol ?? EmonJsonProtocol,
    protocolSettings: config?.protocolSettings ?? {
      defaultNamespace: "kr.or.hrdkorea.emon.hist",
      errorTypeRegistries,
      version: "v2",
      serviceTarget: "EmonHist",
    },
    serviceId: config?.serviceId ?? "EmonHist",
  };
};
