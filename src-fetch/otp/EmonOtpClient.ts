import { type EmonClientConfig, type EmonResolvedConfig, resolveEmonConfig } from "../shared/config.js";
import { type FormFields, encodeForm } from "../shared/form.js";
import { type EmonRawResponse, executeOperation } from "../shared/http.js";
import { asString, parseJsonObject } from "../shared/json.js";
import type { EmonCallOptions, EmonOutput, EmonResponseMetadata } from "../shared/types.js";
import { EmonOtpServiceException, InvalidOtpException, OtpAttemptLimitExceededException } from "./errors.js";
import type { VerifyOtpRequest, VerifyOtpResponse } from "./types.js";

/**
 * OTP 인증은 재시도하지 않는다. 비멱등이고, 응답을 못 받은 요청도 emon은 이미 한 번으로 세어 5회면 잠근다(AP009).
 * 조용히 1로 덮어쓰지 않고 생성할 때 에러를 낸다. `maxAttempts: 3`을 넣은 사람이 재시도가 켜졌다고 오해하는 것을 막기 위해서다.
 * 타입으로도 좁혀 컴파일 시점에 먼저 걸리게 하고, JS 호출자를 위해 런타임 검사도 둔다.
 */
export interface EmonOtpClientConfig extends Omit<EmonClientConfig, "maxAttempts" | "retryBackoff"> {
  maxAttempts?: 1;
  retryBackoff?: never;
}

const VERIFY_OTP_FIELDS: FormFields = [
  ["userName", "USER_NM"],
  ["userTel", "USER_TEL"],
  ["otpNo", "OTPNO"],
  ["agentId", "AGTID"],
  ["userId", "USRID"],
  ["courseAgentPk", "COURSE_AGENT_PK"],
  ["classAgentPk", "CLASS_AGENT_PK"],
  ["userDeviceTime", "USRDT"],
  ["clientIp", "EXIP"],
  ["sessionId", "SESSIONID"],
  ["evalCd", "EVAL_CD"],
  ["evalType", "EVAL_TYPE"],
  ["classTime", "CLASS_TME"],
];
const SENSITIVE_FIELDS = ["userName", "userTel", "otpNo"] as const;
const INVALID_OTP_CODES = ["IE001", "CE001", "CE002", "CE003"];

const toException = (status: number, body: Record<string, unknown>, metadata: EmonResponseMetadata) => {
  const code = asString(body.code);
  const options = { message: asString(body.msg) ?? asString(body.message) ?? `emon OTP HTTP ${status}`, code, $metadata: metadata };
  if (status < 300 && code === "AP009") return new OtpAttemptLimitExceededException(options);
  if (status < 300 && code !== undefined && INVALID_OTP_CODES.includes(code)) return new InvalidOtpException(options);
  return new EmonOtpServiceException({ ...options, $fault: status >= 500 ? "server" : "client" });
};

const parseResponse = (raw: EmonRawResponse, metadata: EmonResponseMetadata): VerifyOtpResponse => {
  const body = parseJsonObject(raw.text);
  if (raw.status >= 300) {
    throw toException(raw.status, body ?? {}, metadata);
  }
  if (!body) {
    throw new EmonOtpServiceException({ message: "emon OTP 응답을 JSON 으로 읽을 수 없습니다", $fault: "server", $metadata: metadata });
  }
  const output = { status: asString(body.status), code: asString(body.code), msg: asString(body.msg) };
  if (output.status === "FAIL") {
    // HTTP 200 안에 실패가 들어 있다.
    throw toException(raw.status, output, metadata);
  }
  return output;
};

/** emon mOTP 인증 API 클라이언트. 인증 헤더가 없고(요청 본문에 AGTID 포함) 재시도하지 않는다. */
export class EmonOtpClient {
  readonly config: EmonResolvedConfig;

  constructor(config: EmonOtpClientConfig) {
    const { maxAttempts, retryBackoff } = (config ?? {}) as { maxAttempts?: unknown; retryBackoff?: unknown };
    if (maxAttempts !== undefined && maxAttempts !== 1) {
      throw new Error("EmonOtpClient: OTP 인증은 비멱등이라 maxAttempts 를 1 이외로 설정할 수 없습니다.");
    }
    if (retryBackoff !== undefined) {
      throw new Error("EmonOtpClient: OTP 인증은 비멱등이라 retryBackoff 를 지정할 수 없습니다.");
    }
    this.config = resolveEmonConfig(config, {
      clientName: "EmonOtpClient",
      service: "otp",
      defaultRequestTimeout: 10_000,
      defaultMaxAttempts: 1,
      requireIsolatedTest: true,
    });
  }

  /** mOTP 인증. `POST /otp_accredit`. */
  verifyOtp(input: VerifyOtpRequest, options?: EmonCallOptions): Promise<EmonOutput<VerifyOtpResponse>> {
    return executeOperation(
      this.config,
      {
        clientName: "EmonOtpClient",
        commandName: "VerifyOtp",
        input,
        sensitiveFields: SENSITIVE_FIELDS,
        buildRequest: () => ({
          path: "/otp_accredit",
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
          body: encodeForm(input, VERIFY_OTP_FIELDS),
        }),
        parseResponse,
      },
      options
    );
  }
}
