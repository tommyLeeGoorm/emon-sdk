import { TypeRegistry } from "@smithy/core/schema";
import type { StaticErrorSchema, StaticOperationSchema, StaticStructureSchema } from "@smithy/types";

import { EmonSubstituteAuthServiceException } from "../models/EmonSubstituteAuthServiceException.js";
import { SubstituteAuthRejectedException } from "../models/errors.js";

/*
 * 커스텀 트레이트(이 PoC 정의): member `formName` (form 키), error `retVals` (이 에러로 매핑되는 RetVal 값).
 * 표준 트레이트 `xmlName` 은 XmlShapeDeserializer 가 읽는다 (출력 구조체의 루트 요소 이름과 member 요소 이름).
 */
const n0 = "kr.or.hrdkorea.emon.substituteauth";
const s0 = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.substituteauth";

/* eslint no-var: 0 */
const _s_registry = new TypeRegistry(s0);
export var EmonSubstituteAuthServiceException$: StaticErrorSchema = [-3, s0, "EmonSubstituteAuthServiceException", 0, [], []];
_s_registry.registerError(EmonSubstituteAuthServiceException$, EmonSubstituteAuthServiceException);

const n0_registry = new TypeRegistry(n0);
export var SubstituteAuthRejectedException$: StaticErrorSchema = [-3, n0, "SubstituteAuthRejectedException",
  { error: "client", retVals: ["102"] },
  ["retVal"],
  [[0, { xmlName: "RetVal" }]]
];
n0_registry.registerError(SubstituteAuthRejectedException$, SubstituteAuthRejectedException);

export const errorTypeRegistries = [
  _s_registry,
  n0_registry,
];

export var PostSubstituteAuthRequest$: StaticStructureSchema = [3, n0, "PostSubstituteAuthRequest",
  0,
  [
    "agentId", "userId", "courseAgentPk", "classAgentPk", "classTime", "evalCd", "evalType",
    "authResult", "authResultCode", "transactionId", "transactionDate",
  ],
  [
    [0, { formName: "AGTID" }],
    [0, { formName: "USRID" }],
    [0, { formName: "COURSE_AGENT_PK" }],
    [0, { formName: "CLASS_AGENT_PK" }],
    [0, { formName: "CLASS_TME" }],
    [0, { formName: "EVAL_CD" }],
    [0, { formName: "EVAL_TYPE" }],
    [0, { formName: "m_Ret" }],
    [0, { sensitive: 1, formName: "m_retCD" }],
    [0, { formName: "m_trnID" }],
    [0, { formName: "m_trnDT" }],
  ],
  11
];
export var PostSubstituteAuthResponse$: StaticStructureSchema = [3, n0, "PostSubstituteAuthResponse",
  { xmlName: "Result" },
  ["retVal"],
  [[0, { xmlName: "RetVal" }]]
];
export var PostSubstituteAuth$: StaticOperationSchema = [9, n0, "PostSubstituteAuth",
  { http: ["POST", "/pSubOtpLog.jsp", 200] },
  () => PostSubstituteAuthRequest$, () => PostSubstituteAuthResponse$
];
