import { defaultEndpointResolver } from "./endpoint/endpointResolver.js";
import type { EmonOtpClientConfig } from "./EmonOtpClient.js";
import { EmonFormJsonProtocol } from "./protocols/EmonFormJsonProtocol.js";
import { errorTypeRegistries } from "./schemas/schemas_0.js";

export const getRuntimeConfig = (config: EmonOtpClientConfig) => {
  return {
    apiVersion: "v2",
    endpointProvider: config?.endpointProvider ?? defaultEndpointResolver,
    protocol: config?.protocol ?? EmonFormJsonProtocol,
    protocolSettings: config?.protocolSettings ?? {
      defaultNamespace: "kr.or.hrdkorea.emon.otp",
      errorTypeRegistries,
      version: "v2",
      serviceTarget: "EmonOtp",
    },
    serviceId: config?.serviceId ?? "EmonOtp",
  };
};
