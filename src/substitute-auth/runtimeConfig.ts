import { getNodeRuntimeValues } from "../shared/runtimeConfig.node.js";
import type { EmonSubstituteAuthClientConfig } from "./EmonSubstituteAuthClient.js";
import { getRuntimeConfig as getSharedRuntimeConfig } from "./runtimeConfig.shared.js";

/** 기존 runAuthAxios 의 timeout 10000ms 를 requestTimeout 기본값으로 가져왔다. */
export const getRuntimeConfig = (config: EmonSubstituteAuthClientConfig) => {
  const clientSharedValues = getSharedRuntimeConfig(config);
  return {
    ...clientSharedValues,
    ...config,
    ...getNodeRuntimeValues(config, { requestTimeoutMs: 10000 }),
  };
};
