import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder.js";
import type { VerifyOtpRequest, VerifyOtpResponse } from "../models/models_0.js";
import { VerifyOtp$ } from "../schemas/schemas_0.js";

export type { __MetadataBearer };
export interface VerifyOtpCommandInput extends VerifyOtpRequest {}
export interface VerifyOtpCommandOutput extends VerifyOtpResponse, __MetadataBearer {}

/**
 * mOTP 인증 요청. `POST /otp_accredit` (form-urlencoded). 재시도하지 않는다.
 * 응답 status 가 FAIL 이면 코드에 따라 OtpAttemptLimitExceededException / InvalidOtpException 등으로 던진다.
 */
export class VerifyOtpCommand extends command<VerifyOtpCommandInput, VerifyOtpCommandOutput>(
  _ep0,
  _mw0,
  "VerifyOtp",
  VerifyOtp$
) {
  protected declare static __types: {
    api: {
      input: VerifyOtpRequest;
      output: VerifyOtpResponse;
    };
    sdk: {
      input: VerifyOtpCommandInput;
      output: VerifyOtpCommandOutput;
    };
  };
}
