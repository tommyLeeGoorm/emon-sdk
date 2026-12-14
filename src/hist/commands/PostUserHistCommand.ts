import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder.js";
import type { PostUserHistRequest, PostUserHistResponse } from "../models/models_0.js";
import { PostUserHist$ } from "../schemas/schemas_0.js";

export type { __MetadataBearer };
export interface PostUserHistCommandInput extends PostUserHistRequest {}
export interface PostUserHistCommandOutput extends PostUserHistResponse, __MetadataBearer {}

/**
 * 사용자 이력(user_hist) 전송. `POST /user_hist`. `_test` 경로가 없어 environment=test 에서는 호출이 차단된다.
 */
export class PostUserHistCommand extends command<PostUserHistCommandInput, PostUserHistCommandOutput>(
  _ep0,
  _mw0,
  "PostUserHist",
  PostUserHist$
) {
  protected declare static __types: {
    api: {
      input: PostUserHistRequest;
      output: PostUserHistResponse;
    };
    sdk: {
      input: PostUserHistCommandInput;
      output: PostUserHistCommandOutput;
    };
  };
}
