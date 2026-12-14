import { createAggregatedClient } from "@smithy/core/client";
import type { HttpHandlerOptions as __HttpHandlerOptions } from "@smithy/types";

import {
  type PostSubstituteAuthCommandInput,
  type PostSubstituteAuthCommandOutput,
  PostSubstituteAuthCommand,
} from "./commands/PostSubstituteAuthCommand.js";
import { EmonSubstituteAuthClient } from "./EmonSubstituteAuthClient.js";

const commands = {
  PostSubstituteAuthCommand,
};

export interface EmonSubstituteAuthRequestOptions extends __HttpHandlerOptions {}

export interface EmonSubstituteAuth {
  postSubstituteAuth(args: PostSubstituteAuthCommandInput, options?: EmonSubstituteAuthRequestOptions): Promise<PostSubstituteAuthCommandOutput>;
  postSubstituteAuth(args: PostSubstituteAuthCommandInput, cb: (err: any, data?: PostSubstituteAuthCommandOutput) => void): void;
  postSubstituteAuth(
    args: PostSubstituteAuthCommandInput,
    options: EmonSubstituteAuthRequestOptions,
    cb: (err: any, data?: PostSubstituteAuthCommandOutput) => void
  ): void;
}

export class EmonSubstituteAuth extends EmonSubstituteAuthClient implements EmonSubstituteAuth {}
createAggregatedClient(commands, EmonSubstituteAuth);
