/** wire 이름(USER_NM 등)은 EmonOtpClient.ts의 VERIFY_OTP_FIELDS가 정한다. userName, userTel, otpNo는 로그에서 가려진다. */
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

export interface VerifyOtpResponse {
  status?: string | undefined;
  code?: string | undefined;
  msg?: string | undefined;
}
