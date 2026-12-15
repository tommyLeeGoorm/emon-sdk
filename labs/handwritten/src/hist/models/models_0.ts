/**
 * 성적 이력 한 건. 기존 IScoreHist 의 대표 필드만 옮겼다.
 */
export interface ScoreHist {
  agentPk: string | undefined;
  seq: number | undefined;
  userAgentPk: string | undefined;
  courseAgentPk: string | undefined;
  classAgentPk: string | undefined;
  evalType?: string | undefined;
  score: number | undefined;
  changeState: string | undefined;
  regDate: string | undefined;
}

export interface PostScoreHistRequest {
  dataList: ScoreHist[] | undefined;
}

/**
 * emon 응답 형태(status / code / data_cnt)는 기존 연동 코드가 읽는 필드 기준.
 */
export interface PostScoreHistResponse {
  status?: string | undefined;
  code?: string | undefined;
  dataCnt?: number | undefined;
}

/**
 * 사용자 이력 한 건. 개인정보(userName, resNo, mobile) 필드가 있는 오퍼레이션이다. PoC 에서는 userName 만 둔다.
 */
export interface UserHist {
  agentPk: string | undefined;
  seq: number | undefined;
  userAgentPk: string | undefined;
  userName: string | undefined;
  changeState: string | undefined;
  regDate: string | undefined;
}

export interface PostUserHistRequest {
  dataList: UserHist[] | undefined;
}

export interface PostUserHistResponse {
  status?: string | undefined;
  code?: string | undefined;
  dataCnt?: number | undefined;
}
