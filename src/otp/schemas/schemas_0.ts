import { TypeRegistry } from "@smithy/core/schema";
import type {
  StaticErrorSchema,
  StaticOperationSchema,
  StaticStructureSchema,
} from "@smithy/types";

import { EmonOtpServiceException } from "../models/EmonOtpServiceException.js";
import { InvalidOtpException, OtpAttemptLimitExceededException } from "../models/errors.js";

/*
 * 센티널: 0 = string. 트레이트 비트 8 = sensitive.
 * 커스텀 트레이트(이 PoC 정의):
 *  - member `formName`: application/x-www-form-urlencoded 키 이름 (FormShapeSerializer 가 읽는다)
 *  - error  `otpCodes`: 이 에러로 매핑되는 emon 응답 코드 목록 (EmonFormJsonProtocol.handleError 가 읽는다)
 */
const n0 = "kr.or.hrdkorea.emon.otp";
const s0 = "smithy.ts.sdk.synthetic.kr.or.hrdkorea.emon.otp";

/* eslint no-var: 0 */
const _s_registry = new TypeRegistry(s0);
export var EmonOtpServiceException$: StaticErrorSchema = [-3, s0, "EmonOtpServiceException", 0, [], []];
_s_registry.registerError(EmonOtpServiceException$, EmonOtpServiceException);

const n0_registry = new TypeRegistry(n0);
export var OtpAttemptLimitExceededException$: StaticErrorSchema = [-3, n0, "OtpAttemptLimitExceededException",
  { error: "client", otpCodes: ["AP009"] },
  ["code", "message"],
  [0, [0, { jsonName: "msg" }]]
];
n0_registry.registerError(OtpAttemptLimitExceededException$, OtpAttemptLimitExceededException);
export var InvalidOtpException$: StaticErrorSchema = [-3, n0, "InvalidOtpException",
  { error: "client", otpCodes: ["IE001", "CE001", "CE002", "CE003"] },
  ["code", "message"],
  [0, [0, { jsonName: "msg" }]]
];
n0_registry.registerError(InvalidOtpException$, InvalidOtpException);

export const errorTypeRegistries = [
  _s_registry,
  n0_registry,
];

export var VerifyOtpRequest$: StaticStructureSchema = [3, n0, "VerifyOtpRequest",
  0,
  [
    "userName", "userTel", "otpNo", "agentId", "userId", "courseAgentPk", "classAgentPk",
    "userDeviceTime", "clientIp", "sessionId", "evalCd", "evalType", "classTime",
  ],
  [
    [0, { sensitive: 1, formName: "USER_NM" }],
    [0, { sensitive: 1, formName: "USER_TEL" }],
    [0, { sensitive: 1, formName: "OTPNO" }],
    [0, { formName: "AGTID" }],
    [0, { formName: "USRID" }],
    [0, { formName: "COURSE_AGENT_PK" }],
    [0, { formName: "CLASS_AGENT_PK" }],
    [0, { formName: "USRDT" }],
    [0, { formName: "EXIP" }],
    [0, { formName: "SESSIONID" }],
    [0, { formName: "EVAL_CD" }],
    [0, { formName: "EVAL_TYPE" }],
    [0, { formName: "CLASS_TME" }],
  ],
  13
];
export var VerifyOtpResponse$: StaticStructureSchema = [3, n0, "VerifyOtpResponse",
  0,
  ["status", "code", "msg"],
  [0, 0, 0]
];
export var VerifyOtp$: StaticOperationSchema = [9, n0, "VerifyOtp",
  { http: ["POST", "/otp_accredit", 200] },
  () => VerifyOtpRequest$, () => VerifyOtpResponse$
];
