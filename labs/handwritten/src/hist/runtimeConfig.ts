import { getNodeRuntimeValues } from "../shared/runtimeConfig.node.js";
import type { EmonHistClientConfig } from "./EmonHistClient.js";
import { getRuntimeConfig as getSharedRuntimeConfig } from "./runtimeConfig.shared.js";

/**
 * Node 전용 런타임 설정 (browser / react-native 용 runtimeConfig 는 만들지 않는다).
 * 기존 axios hist 인스턴스의 timeout 5000ms 를 requestTimeout 기본값으로 가져왔다.
 * SSO 와 같은 순서: shared 기본값 -> 사용자 config -> 런타임이 확정하는 값(requestHandler 등).
 */
export const getRuntimeConfig = (config: EmonHistClientConfig) => {
  const clientSharedValues = getSharedRuntimeConfig(config);
  return {
    ...clientSharedValues,
    ...config,
    ...getNodeRuntimeValues(config, { requestTimeoutMs: 5000 }),
  };
};
