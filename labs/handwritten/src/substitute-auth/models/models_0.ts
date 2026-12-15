/**
 * 대체인증(PASS) 결과 전송 요청. 기존 연동 코드가 보내는 필드 전체다.
 * wire 이름은 스키마의 `formName` 트레이트로 매핑한다.
 */
export interface PostSubstituteAuthRequest {
  /** AGTID */
  agentId: string | undefined;
  /** USRID */
  userId: string | undefined;
  /** COURSE_AGENT_PK */
  courseAgentPk: string | undefined;
  /** CLASS_AGENT_PK */
  classAgentPk: string | undefined;
  /** CLASS_TME (평가 필드) */
  classTime: string | undefined;
  /** EVAL_CD (평가 필드) */
  evalCd: string | undefined;
  /** EVAL_TYPE (평가 필드) */
  evalType: string | undefined;
  /** m_Ret: 인증 성공 여부 ('T') */
  authResult: string | undefined;
  /**
   * m_retCD. 기존 연동 코드에서는 호출하는 곳에 따라 숫자가 들어가기도 하고 개인정보가 담긴 문자열이 들어가기도 한다.
   * form 에서는 둘 다 문자열이라 string 으로 모델링했다.
   * sensitive.
   */
  authResultCode: string | undefined;
  /** m_trnID (receiptId) */
  transactionId: string | undefined;
  /** m_trnDT (YYMMDDHHmmss, KST) */
  transactionDate: string | undefined;
}

/** 응답 `<Result><RetVal>101</RetVal></Result>`. 101 만 성공으로 반환된다. */
export interface PostSubstituteAuthResponse {
  retVal?: string | undefined;
}
