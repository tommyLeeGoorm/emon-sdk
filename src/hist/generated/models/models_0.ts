// smithy-typescript generated code
/**
 * @public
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

/**
 * @public
 */
export interface PostScoreHistRequest {
  dataList: ScoreHist[] | undefined;
}

/**
 * @public
 */
export interface PostScoreHistResponse {
  status?: string | undefined;
  code?: string | undefined;
  dataCnt?: number | undefined;
}

/**
 * @public
 */
export interface UserHist {
  agentPk: string | undefined;
  seq: number | undefined;
  userAgentPk: string | undefined;
  userName: string | undefined;
  changeState: string | undefined;
  regDate: string | undefined;
}

/**
 * @public
 */
export interface PostUserHistRequest {
  dataList: UserHist[] | undefined;
}

/**
 * @public
 */
export interface PostUserHistResponse {
  status?: string | undefined;
  code?: string | undefined;
  dataCnt?: number | undefined;
}
