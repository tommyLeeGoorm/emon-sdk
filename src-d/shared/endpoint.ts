/** emon은 호스트가 셋이고 프로토콜도 달라서 서비스마다 기본 URL이 다르다. */
export const EMON_DEFAULT_ENDPOINTS = {
  hist: "https://emonapi-server.hrdkorea.or.kr/api/v2",
  otp: "https://emonotp.hrdkorea.or.kr/api/v2",
  substituteAuth: "https://emon.hrdkorea.or.kr/EAIServer/SOURCE/ExConn/LMS",
} as const;

export type EmonService = keyof typeof EMON_DEFAULT_ENDPOINTS;

/** 잘못된 URL은 생성할 때 바로 실패시키고, 뒤쪽 슬래시는 떼어 경로를 이어 붙일 때 `//`가 생기지 않게 한다. */
export const normalizeEndpoint = (url: string): string => {
  new URL(url);
  return url.replace(/\/+$/, "");
};
