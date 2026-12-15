// smithy-typescript generated code
import type { MetadataBearer as __MetadataBearer } from "@smithy/types";

import { _ep0, _mw0, command } from "../commandBuilder";
import type { PostUserHistRequest, PostUserHistResponse } from "../models/models_0";
import { PostUserHist$ } from "../schemas/schemas_0";

/**
 * @public
 */
export type { __MetadataBearer };
/**
 * @public
 *
 * The input for {@link PostUserHistCommand}.
 */
export interface PostUserHistCommandInput extends PostUserHistRequest {}
/**
 * @public
 *
 * The output of {@link PostUserHistCommand}.
 */
export interface PostUserHistCommandOutput extends PostUserHistResponse, __MetadataBearer {}

/**
 * @public
 *
 * @example
 * Use a bare-bones client and the command you need to make an API call.
 * ```javascript
 * import { EmonHistClient, PostUserHistCommand } from "emon-hist-client"; // ES Modules import
 * // const { EmonHistClient, PostUserHistCommand } = require("emon-hist-client"); // CommonJS import
 * // import type { EmonHistClientConfig } from "emon-hist-client";
 * const config = {}; // type is EmonHistClientConfig
 * const client = new EmonHistClient(config);
 * const input = { // PostUserHistRequest
 *   dataList: [ // UserHistList // required
 *     { // UserHist
 *       agentPk: "STRING_VALUE", // required
 *       seq: Number("int"), // required
 *       userAgentPk: "STRING_VALUE", // required
 *       userName: "STRING_VALUE", // required
 *       changeState: "STRING_VALUE", // required
 *       regDate: "STRING_VALUE", // required
 *     },
 *   ],
 * };
 * const command = new PostUserHistCommand(input);
 * const response = await client.send(command);
 * // { // PostUserHistResponse
 * //   status: "STRING_VALUE",
 * //   code: "STRING_VALUE",
 * //   dataCnt: Number("int"),
 * // };
 *
 * ```
 *
 * @param PostUserHistCommandInput - {@link PostUserHistCommandInput}
 * @returns {@link PostUserHistCommandOutput}
 * @see {@link PostUserHistCommandInput} for command's `input` shape.
 * @see {@link PostUserHistCommandOutput} for command's `response` shape.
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
export class PostUserHistCommand extends command<PostUserHistCommandInput, PostUserHistCommandOutput>(
  _ep0,
  _mw0,
  "PostUserHist",
  PostUserHist$
) {
  /** @internal type navigation helper, not in runtime. */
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
