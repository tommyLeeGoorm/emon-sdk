const _EHUE = "EmonHistUnauthorizedException";
const _EHVE = "EmonHistValidationException";
const _PSH = "PostScoreHist";
const _PSHR = "PostScoreHistRequest";
const _PSHRo = "PostScoreHistResponse";
const _PUH = "PostUserHist";
const _PUHR = "PostUserHistRequest";
const _PUHRo = "PostUserHistResponse";
const _SH = "ScoreHist";
const _SHL = "ScoreHistList";
const _UH = "UserHist";
const _UHL = "UserHistList";
const _UN = "UserName";
const _aP = "agentPk";
const _c = "client";
const _cAP = "courseAgentPk";
const _cAPl = "classAgentPk";
const _cS = "changeState";
const _co = "code";
const _dC = "dataCnt";
const _dL = "dataList";
const _dc = "data_cnt";
const _e = "error";
const _eT = "evalType";
const _eTP = "emonTestPath";
const _h = "http";
const _hE = "httpError";
const _jN = "jsonName";
const _m = "message";
const _ms = "msg";
const _rD = "regDate";
const _s = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.hist";
const _sc = "score";
const _se = "seq";
const _st = "status";
const _uAP = "userAgentPk";
const _uN = "userName";
const n0 = "kr.or.hrdkorea.emon.hist";

// smithy-typescript generated code
import { TypeRegistry } from "@smithy/core/schema";
import type {
  StaticErrorSchema,
  StaticListSchema,
  StaticOperationSchema,
  StaticSimpleSchema,
  StaticStructureSchema,
} from "@smithy/types";

import { EmonHistServiceException } from "../models/EmonHistServiceException";
import { EmonHistUnauthorizedException, EmonHistValidationException } from "../models/errors";

/* eslint no-var: 0 */
const _s_registry = new TypeRegistry(_s);
export var EmonHistServiceException$: StaticErrorSchema = [-3, _s, "EmonHistServiceException", 0, [], []];
_s_registry.registerError(EmonHistServiceException$, EmonHistServiceException);
const n0_registry = new TypeRegistry(n0);
export var EmonHistUnauthorizedException$: StaticErrorSchema = [-3, n0, _EHUE,
  { [_e]: _c, [_hE]: 401 },
  [_m],
  [[0, { [_jN]: _ms }]]
];
n0_registry.registerError(EmonHistUnauthorizedException$, EmonHistUnauthorizedException);
export var EmonHistValidationException$: StaticErrorSchema = [-3, n0, _EHVE,
  { [_e]: _c, [_hE]: 400 },
  [_m],
  [[0, { [_jN]: _ms }]]
];
n0_registry.registerError(EmonHistValidationException$, EmonHistValidationException);
/**
 * TypeRegistry instances containing modeled errors.
 * @internal
 *
 */
export const errorTypeRegistries = [
  _s_registry,
  n0_registry,
]
var UserName: StaticSimpleSchema = [0, n0, _UN, 8, 0];
export var PostScoreHistRequest$: StaticStructureSchema = [3, n0, _PSHR,
  0,
  [_dL],
  [() => ScoreHistList], 1
];
export var PostScoreHistResponse$: StaticStructureSchema = [3, n0, _PSHRo,
  0,
  [_st, _co, _dC],
  [0, 0, [1, { [_jN]: _dc }]]
];
export var PostUserHistRequest$: StaticStructureSchema = [3, n0, _PUHR,
  0,
  [_dL],
  [[() => UserHistList, 0]], 1
];
export var PostUserHistResponse$: StaticStructureSchema = [3, n0, _PUHRo,
  0,
  [_st, _co, _dC],
  [0, 0, [1, { [_jN]: _dc }]]
];
export var ScoreHist$: StaticStructureSchema = [3, n0, _SH,
  0,
  [_aP, _se, _uAP, _cAP, _cAPl, _sc, _cS, _rD, _eT],
  [0, 1, 0, 0, 0, 1, 0, 0, 0], 8
];
export var UserHist$: StaticStructureSchema = [3, n0, _UH,
  0,
  [_aP, _se, _uAP, _uN, _cS, _rD],
  [0, 1, 0, [() => UserName, 0], 0, 0], 6
];
var ScoreHistList: StaticListSchema = [1, n0, _SHL,
  0, () => ScoreHist$
];
var UserHistList: StaticListSchema = [1, n0, _UHL,
  0, [() => UserHist$,
    0]
];
export var PostScoreHist$: StaticOperationSchema = [9, n0, _PSH,
  { [_eTP]: /* unhandled trait `DynamicTrait` */ void 0, [_h]: ["POST", "/score_hist", 200] }, () => PostScoreHistRequest$, () => PostScoreHistResponse$
];
export var PostUserHist$: StaticOperationSchema = [9, n0, _PUH,
  { [_h]: ["POST", "/user_hist", 200] }, () => PostUserHistRequest$, () => PostUserHistResponse$
];
