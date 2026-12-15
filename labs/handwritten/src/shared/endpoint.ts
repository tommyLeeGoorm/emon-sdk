import type {
  Endpoint,
  EndpointParameterInstructions,
  EndpointParameters as __EndpointParameters,
  EndpointV2,
  Provider,
} from "@smithy/types";

/**
 * client-sso 의 endpoint/EndpointParameters.ts 대응.
 * AWS 는 region 을 받아 resolver 가 URL 을 계산하고 `endpoint` 는 덮어쓰기용이다. emon 도 같은 구조다:
 * URL 은 배포 설정이 아니라 emon 이 정한 값이므로 SDK 가 서비스별 기본값을 갖고, `endpoint` 는 덮어쓰기(테스트 서버 등)에만 쓴다.
 */
export interface ClientInputEndpointParameters {
  /** 덮어쓰기용. 지정하지 않으면 서비스별 기본 URL(EMON_DEFAULT_ENDPOINTS)을 쓴다. */
  endpoint?: string | Provider<string> | Endpoint | Provider<Endpoint> | EndpointV2 | Provider<EndpointV2>;
}

export const commonParams = {
  Endpoint: { type: "builtInParams", name: "endpoint" },
} as const satisfies EndpointParameterInstructions;

export interface EndpointParameters extends __EndpointParameters {
  Endpoint?: string | undefined;
}

/**
 * emon 은 호스트가 셋이고 프로토콜도 달라서 서비스(= 클라이언트)마다 기본 URL 이 다르다.
 * substituteAuth 의 오퍼레이션 경로(/pSubOtpLog.jsp)는 스키마의 http 트레이트에 있다.
 */
export const EMON_DEFAULT_ENDPOINTS = {
  hist: "https://emonapi-server.hrdkorea.or.kr/api/v2",
  otp: "https://emonotp.hrdkorea.or.kr/api/v2",
  substituteAuth: "https://emon.hrdkorea.or.kr/EAIServer/SOURCE/ExConn/LMS",
} as const;

export type EmonService = keyof typeof EMON_DEFAULT_ENDPOINTS;

/**
 * 덮어쓴 endpoint 가 있으면 그것을, 없으면 서비스 기본값을 쓰는 resolver.
 * 규칙 세트(BDD) 대신 URL 그대로를 돌려준다: emon 은 리전/파티션 분기가 없다.
 */
export const createEmonEndpointResolver =
  (service: EmonService) =>
  (params: EndpointParameters): EndpointV2 => {
    const url = new URL(params.Endpoint ?? EMON_DEFAULT_ENDPOINTS[service]);
    // 뒤쪽 슬래시를 제거: HttpBindingProtocol 이 `endpoint.path + operation.path` 로 이어 붙이기 때문 (`/api/v2/` + `/x` 방지)
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return { url };
  };
