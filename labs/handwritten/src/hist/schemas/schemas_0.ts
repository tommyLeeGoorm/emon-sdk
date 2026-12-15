import { TypeRegistry } from "@smithy/core/schema";
import type {
  StaticErrorSchema,
  StaticListSchema,
  StaticOperationSchema,
  StaticStructureSchema,
} from "@smithy/types";

import { EmonHistServiceException } from "../models/EmonHistServiceException.js";
import { EmonHistUnauthorizedException, EmonHistValidationException } from "../models/errors.js";

/*
 * client-sso 의 schemas_0.ts 는 문자열 상수를 `_aI = "accountId"` 식으로 중복 제거(deduplicate)해서
 * 읽기 어렵다. 손으로 쓰는 쪽은 그렇게 못 하니 리터럴을 그대로 쓴다.
 *
 * 숫자 센티널: 0 = string, 1 = number (SCHEMA.STRING / SCHEMA.NUMERIC).
 * 트레이트 비트: 8 = sensitive (schemaLogFilter 가 로그에서 가려 준다).
 */
const n0 = "kr.or.hrdkorea.emon.hist";
// 모든 서비스 예외의 부모는 `smithy.ts.sdk.synthetic.<ns>` 네임스페이스 + `...ServiceException` 이름이어야 한다.
// (TypeRegistry.getBaseException 이 이 문자열 규칙으로 부모를 찾는다 — 문서에 없는 규약)
const s0 = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.hist";

/* eslint no-var: 0 */
const _s_registry = new TypeRegistry(s0);
export var EmonHistServiceException$: StaticErrorSchema = [-3, s0, "EmonHistServiceException", 0, [], []];
_s_registry.registerError(EmonHistServiceException$, EmonHistServiceException);

const n0_registry = new TypeRegistry(n0);
// emon 에러 바디는 {"msg": "..."} 형태라서 message 멤버의 wire 이름을 jsonName 트레이트로 msg 에 매핑한다.
// httpError 트레이트는 EmonJsonProtocol.handleError 가 "상태코드 -> 에러 스키마" 조회에 쓴다.
export var EmonHistValidationException$: StaticErrorSchema = [-3, n0, "EmonHistValidationException",
  { error: "client", httpError: 400 },
  ["message"],
  [[0, { jsonName: "msg" }]]
];
n0_registry.registerError(EmonHistValidationException$, EmonHistValidationException);
export var EmonHistUnauthorizedException$: StaticErrorSchema = [-3, n0, "EmonHistUnauthorizedException",
  { error: "client", httpError: 401 },
  ["message"],
  [[0, { jsonName: "msg" }]]
];
n0_registry.registerError(EmonHistUnauthorizedException$, EmonHistUnauthorizedException);

export const errorTypeRegistries = [
  _s_registry,
  n0_registry,
];

export var ScoreHist$: StaticStructureSchema = [3, n0, "ScoreHist",
  0,
  ["agentPk", "seq", "userAgentPk", "courseAgentPk", "classAgentPk", "evalType", "score", "changeState", "regDate"],
  [0, 1, 0, 0, 0, 0, 1, 0, 0], 5
];
export var UserHist$: StaticStructureSchema = [3, n0, "UserHist",
  0,
  ["agentPk", "seq", "userAgentPk", "userName", "changeState", "regDate"],
  [0, 1, 0, [0, 8], 0, 0], 4
];
var ScoreHistList: StaticListSchema = [1, n0, "ScoreHistList", 0, () => ScoreHist$];
var UserHistList: StaticListSchema = [1, n0, "UserHistList", 0, () => UserHist$];

export var PostScoreHistRequest$: StaticStructureSchema = [3, n0, "PostScoreHistRequest",
  0,
  ["dataList"],
  [() => ScoreHistList], 1
];
export var PostScoreHistResponse$: StaticStructureSchema = [3, n0, "PostScoreHistResponse",
  0,
  ["status", "code", "dataCnt"],
  [0, 0, [1, { jsonName: "data_cnt" }]]
];
export var PostUserHistRequest$: StaticStructureSchema = [3, n0, "PostUserHistRequest",
  0,
  ["dataList"],
  [() => UserHistList], 1
];
export var PostUserHistResponse$: StaticStructureSchema = [3, n0, "PostUserHistResponse",
  0,
  ["status", "code", "dataCnt"],
  [0, 0, [1, { jsonName: "data_cnt" }]]
];

// `emonTestPath` 는 이 PoC 가 정의한 커스텀 트레이트(스키마 트레이트 객체는 임의 키를 허용한다).
// environment === 'test' 일 때 요청 경로를 이 값으로 바꾼다. 트레이트가 없는 오퍼레이션은 test 환경에서 차단된다.
export var PostScoreHist$: StaticOperationSchema = [9, n0, "PostScoreHist",
  { http: ["POST", "/score_hist", 200], emonTestPath: "/score_hist_test" },
  () => PostScoreHistRequest$, () => PostScoreHistResponse$
];
export var PostUserHist$: StaticOperationSchema = [9, n0, "PostUserHist",
  { http: ["POST", "/user_hist", 200] },
  () => PostUserHistRequest$, () => PostUserHistResponse$
];
