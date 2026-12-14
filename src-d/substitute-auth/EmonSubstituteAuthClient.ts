import { type EmonClientConfig, type EmonResolvedConfig, resolveEmonConfig } from "../shared/config.js";
import { type FormFields, encodeForm } from "../shared/form.js";
import { type EmonRawResponse, executeOperation } from "../shared/http.js";
import type { EmonCallOptions, EmonOutput, EmonResponseMetadata } from "../shared/types.js";
import { EmonSubstituteAuthServiceException, SubstituteAuthRejectedException } from "./errors.js";
import type { PostSubstituteAuthRequest, PostSubstituteAuthResponse } from "./types.js";
import { readRetVal } from "./xml.js";

export type EmonSubstituteAuthClientConfig = EmonClientConfig;

const POST_SUBSTITUTE_AUTH_FIELDS: FormFields = [
  ["agentId", "AGTID"],
  ["userId", "USRID"],
  ["courseAgentPk", "COURSE_AGENT_PK"],
  ["classAgentPk", "CLASS_AGENT_PK"],
  ["classTime", "CLASS_TME"],
  ["evalCd", "EVAL_CD"],
  ["evalType", "EVAL_TYPE"],
  ["authResult", "m_Ret"],
  ["authResultCode", "m_retCD"],
  ["transactionId", "m_trnID"],
  ["transactionDate", "m_trnDT"],
];
const SENSITIVE_FIELDS = ["authResultCode"] as const;

const RET_VAL_SUCCESS = "101";
const RET_VAL_REJECTED = "102";

const parseResponse = (raw: EmonRawResponse, metadata: EmonResponseMetadata): PostSubstituteAuthResponse => {
  // 응답 본문 원문은 개인정보가 섞일 수 있어 예외 메시지에 싣지 않는다.
  if (raw.status >= 300) {
    throw new EmonSubstituteAuthServiceException({
      message: `emon substitute-auth HTTP ${raw.status}`,
      $fault: raw.status >= 400 && raw.status < 500 ? "client" : "server",
      $metadata: metadata,
    });
  }
  const retVal = readRetVal(raw.text);
  if (retVal === RET_VAL_SUCCESS) {
    return { retVal };
  }
  const options = { message: `Emon RetVal ${retVal ?? "missing"}`, retVal, $metadata: metadata };
  if (retVal === RET_VAL_REJECTED) {
    throw new SubstituteAuthRejectedException(options);
  }
  throw new EmonSubstituteAuthServiceException({ ...options, $fault: "server" });
};

/**
 * emon 대체인증 결과 전송 클라이언트. 인증 헤더가 없다(본문에 AGTID 포함).
 *
 * 기본 maxAttempts는 1이다. 호출하는 앱이 이미 재시도(인라인 백오프, 큐)를 가지고 있어 SDK까지 재시도하면 횟수가 곱으로 늘어난다.
 * 막지 않는 것은 emon이 m_trnID로 중복 전송을 거르는지(멱등성)가 확인되지 않았고, 재시도를 SDK로 모으려는 앱도 있을 수 있어서다.
 */
export class EmonSubstituteAuthClient {
  readonly config: EmonResolvedConfig;

  constructor(config: EmonSubstituteAuthClientConfig) {
    this.config = resolveEmonConfig(config, {
      clientName: "EmonSubstituteAuthClient",
      service: "substituteAuth",
      defaultRequestTimeout: 10_000,
      defaultMaxAttempts: 1,
      requireIsolatedTest: true,
    });
  }

  /** 대체인증 결과 전송. `POST /pSubOtpLog.jsp`. */
  postSubstituteAuth(
    input: PostSubstituteAuthRequest,
    options?: EmonCallOptions
  ): Promise<EmonOutput<PostSubstituteAuthResponse>> {
    return executeOperation(
      this.config,
      {
        clientName: "EmonSubstituteAuthClient",
        commandName: "PostSubstituteAuth",
        input,
        sensitiveFields: SENSITIVE_FIELDS,
        buildRequest: () => ({
          path: "/pSubOtpLog.jsp",
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/xml, text/xml, */*" },
          body: encodeForm(input, POST_SUBSTITUTE_AUTH_FIELDS),
        }),
        parseResponse,
      },
      options
    );
  }
}
