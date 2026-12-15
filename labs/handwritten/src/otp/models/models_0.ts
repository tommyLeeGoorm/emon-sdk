/**
 * 기존 IOtpInfo 의 요청 필드. wire 이름(USER_NM 등)은 스키마의 `formName` 트레이트로 매핑한다.
 * userName / userTel / otpNo 는 개인정보·인증값이라 sensitive 트레이트가 붙는다(스키마 로그 필터가 가림).
 */
export interface VerifyOtpRequest {
  /** USER_NM */
  userName: string | undefined;
  /** USER_TEL (하이픈 제거된 번호) */
  userTel: string | undefined;
  /** OTPNO */
  otpNo: string | undefined;
  /** AGTID */
  agentId: string | undefined;
  /** USRID */
  userId: string | undefined;
  /** COURSE_AGENT_PK */
  courseAgentPk: string | undefined;
  /** CLASS_AGENT_PK */
  classAgentPk: string | undefined;
  /** USRDT (YYMMDDHHmmss) */
  userDeviceTime: string | undefined;
  /** EXIP */
  clientIp: string | undefined;
  /** SESSIONID */
  sessionId: string | undefined;
  /** EVAL_CD */
  evalCd: string | undefined;
  /** EVAL_TYPE */
  evalType: string | undefined;
  /** CLASS_TME */
  classTime: string | undefined;
}

/** 기존 IMotpRes: {status, code?, msg} */
export interface VerifyOtpResponse {
  status?: string | undefined;
  code?: string | undefined;
  msg?: string | undefined;
}
