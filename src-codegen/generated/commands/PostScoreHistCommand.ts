// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { PostScoreHistRequest, PostScoreHistResponse } from "../models/models_0";
import { PostScoreHist$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link PostScoreHistCommand}.
 */
export interface PostScoreHistCommandInput extends PostScoreHistRequest {}
/**
 * @public
 *
 * The output of {@link PostScoreHistCommand}.
 */
export interface PostScoreHistCommandOutput extends PostScoreHistResponse, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { EmonHistClient, PostScoreHistCommand } from "emon-hist-client"; // ES Modules import
 * // const { EmonHistClient, PostScoreHistCommand } = require("emon-hist-client"); // CommonJS import
 * // import type { EmonHistClientConfig } from "emon-hist-client";
 * const config = {}; // type is EmonHistClientConfig
 * const client = new EmonHistClient(config);
 * const input = { // PostScoreHistRequest
 *   dataList: [ // ScoreHistList // required
 *     { // ScoreHist
 *       agentPk: "STRING_VALUE", // required
 *       seq: Number("int"), // required
 *       userAgentPk: "STRING_VALUE", // required
 *       courseAgentPk: "STRING_VALUE", // required
 *       classAgentPk: "STRING_VALUE", // required
 *       evalType: "STRING_VALUE",
 *       score: Number("int"), // required
 *       changeState: "STRING_VALUE", // required
 *       regDate: "STRING_VALUE", // required
 *     },
 *   ],
 * };
 * const command = new PostScoreHistCommand(input);
 * const response = await client.send(command);
 * // { // PostScoreHistResponse
 * //   status: "STRING_VALUE",
 * //   code: "STRING_VALUE",
 * //   dataCnt: Number("int"),
 * // };
 *
 * ```
 *
 * @param PostScoreHistCommandInput - {@link PostScoreHistCommandInput}
 * @returns {@link PostScoreHistCommandOutput}
 * @see {@link PostScoreHistCommandInput} for command's `input` shape.
 * @see {@link PostScoreHistCommandOutput} for command's `response` shape.
 * @see {@link EmonHistClientResolvedConfig | config} for EmonHistClient's `config` shape.
 *
 * @throws {@link EmonHistValidationException} (client fault)
 *  HTTP 400. 응답 바디의 msg 가 message 가 된다.
 *
 * @throws {@link EmonHistUnauthorizedException} (client fault)
 *  인증 헤더 거부. HTTP 401 가정.
 *
 * @throws {@link EmonHistServiceException}
 * <p>Base exception class for all service exceptions from EmonHist service.</p>
 *
 *
 */
export class PostScoreHistCommand extends command<PostScoreHistCommandInput, PostScoreHistCommandOutput>(
  _ep0,
  _mw0,
  "PostScoreHist",
  PostScoreHist$
) {
  /** @internal type navigation helper, not in runtime. */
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
