import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder.js";
import type { PostSubstituteAuthRequest, PostSubstituteAuthResponse } from "../models/models_0.js";
import { PostSubstituteAuth$ } from "../schemas/schemas_0.js";

export type { __MetadataBearer };
export interface PostSubstituteAuthCommandInput extends PostSubstituteAuthRequest {}
export interface PostSubstituteAuthCommandOutput extends PostSubstituteAuthResponse, __MetadataBearer {}

/**
 * 대체인증 결과 전송. `POST /pSubOtpLog.jsp` (form-urlencoded 요청, XML 응답). RetVal 101 이 아니면 예외로 던진다.
 */
export class PostSubstituteAuthCommand extends command<PostSubstituteAuthCommandInput, PostSubstituteAuthCommandOutput>(
  _ep0,
  _mw0,
  "PostSubstituteAuth",
  PostSubstituteAuth$
) {
  protected declare static __types: {
    api: {
      input: PostSubstituteAuthRequest;
      output: PostSubstituteAuthResponse;
    };
    sdk: {
      input: PostSubstituteAuthCommandInput;
      output: PostSubstituteAuthCommandOutput;
    };
  };
}
