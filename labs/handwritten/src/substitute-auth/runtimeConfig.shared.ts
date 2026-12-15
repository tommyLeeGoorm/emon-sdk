import { defaultEndpointResolver } from "./endpoint/endpointResolver.js";
import type { EmonSubstituteAuthClientConfig } from "./EmonSubstituteAuthClient.js";
import { EmonFormXmlProtocol } from "./protocols/EmonFormXmlProtocol.js";
import { errorTypeRegistries } from "./schemas/schemas_0.js";

export const getRuntimeConfig = (config: EmonSubstituteAuthClientConfig) => {
  return {
    apiVersion: "1",
    endpointProvider: config?.endpointProvider ?? defaultEndpointResolver,
    protocol: config?.protocol ?? EmonFormXmlProtocol,
    protocolSettings: config?.protocolSettings ?? {
      defaultNamespace: "kr.or.hrdkorea.emon.substituteauth",
      errorTypeRegistries,
      version: "1",
      serviceTarget: "EmonSubstituteAuth",
    },
    serviceId: config?.serviceId ?? "EmonSubstituteAuth",
  };
};
