/** 대체인증(PASS) 결과 전송 요청. wire 이름은 EmonSubstituteAuthClient.ts의 POST_SUBSTITUTE_AUTH_FIELDS가 정한다. */
export interface PostSubstituteAuthRequest {
  /** AGTID */
  agentId: string | undefined;
  /** USRID */
  userId: string | undefined;
  /** COURSE_AGENT_PK */
  courseAgentPk: string | undefined;
  /** CLASS_AGENT_PK */
  classAgentPk: string | undefined;
  /** CLASS_TME */
  classTime: string | undefined;
  /** EVAL_CD */
  evalCd: string | undefined;
  /** EVAL_TYPE */
  evalType: string | undefined;
  /** m_Ret: 인증 성공 여부 ('T') */
  authResult: string | undefined;
  /**
   * m_retCD. 호출하는 곳에 따라 숫자가 들어가기도 하고 개인정보가 담긴 문자열이 들어가기도 한다.
   * form에서는 둘 다 문자열이라 string으로 두었다. 로그에서 가려진다.
   */
  authResultCode: string | undefined;
  /** m_trnID (receiptId) */
  transactionId: string | undefined;
  /** m_trnDT (YYMMDDHHmmss, KST) */
  transactionDate: string | undefined;
}

/** 응답 `<Result><RetVal>101</RetVal></Result>`. 101만 성공으로 반환된다. */
export interface PostSubstituteAuthResponse {
  retVal?: string | undefined;
}
