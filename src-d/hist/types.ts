/** 성적 이력 한 건. */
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

export interface PostScoreHistResponse {
  status?: string | undefined;
  code?: string | undefined;
  dataCnt?: number | undefined;
}

/** 사용자 이력 한 건. userName은 개인정보라 로그에서 가려진다. */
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
