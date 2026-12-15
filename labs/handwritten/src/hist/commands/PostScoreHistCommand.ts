import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder.js";
import type { PostScoreHistRequest, PostScoreHistResponse } from "../models/models_0.js";
import { PostScoreHist$ } from "../schemas/schemas_0.js";

export type { __MetadataBearer };
export interface PostScoreHistCommandInput extends PostScoreHistRequest {}
export interface PostScoreHistCommandOutput extends PostScoreHistResponse, __MetadataBearer {}

/**
 * 성적 이력(score_hist) 전송. `POST /score_hist` (environment=test 이면 `/score_hist_test`).
 */
export class PostScoreHistCommand extends command<PostScoreHistCommandInput, PostScoreHistCommandOutput>(
  _ep0,
  _mw0,
  "PostScoreHist",
  PostScoreHist$
) {
  protected declare static __types: {
    api: {
      input: PostScoreHistRequest;
      output: PostScoreHistResponse;
    };
    sdk: {
      input: PostScoreHistCommandInput;
      output: PostScoreHistCommandOutput;
    };
  };
}
