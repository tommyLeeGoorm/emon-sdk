// smithy-typescript generated code
import { createAggregatedClient } from "@smithy/core/client";
import type { HttpHandlerOptions as __HttpHandlerOptions, MetricsRecorder as __MetricsRecorder } from "@smithy/types";

import {
  type PostScoreHistCommandInput,
  type PostScoreHistCommandOutput,
  PostScoreHistCommand,
} from "./commands/PostScoreHistCommand";
import {
  type PostUserHistCommandInput,
  type PostUserHistCommandOutput,
  PostUserHistCommand,
} from "./commands/PostUserHistCommand";
import { EmonHistClient } from "./EmonHistClient";

const commands = {
  PostScoreHistCommand,
  PostUserHistCommand,
};

/**
 * @public
 */
export interface EmonHistRequestOptions extends __HttpHandlerOptions {
  metricsRecorder?: __MetricsRecorder<unknown>;
}

export interface EmonHist {
  /**
   * @see {@link PostScoreHistCommand}
   */
  postScoreHist(
    args: PostScoreHistCommandInput,
    options?: EmonHistRequestOptions
  ): Promise<PostScoreHistCommandOutput>;
  postScoreHist(
    args: PostScoreHistCommandInput,
    cb: (err: any, data?: PostScoreHistCommandOutput) => void
  ): void;
  postScoreHist(
    args: PostScoreHistCommandInput,
    options: EmonHistRequestOptions,
    cb: (err: any, data?: PostScoreHistCommandOutput) => void
  ): void;

  /**
   * @see {@link PostUserHistCommand}
   */
  postUserHist(
    args: PostUserHistCommandInput,
    options?: EmonHistRequestOptions
  ): Promise<PostUserHistCommandOutput>;
  postUserHist(
    args: PostUserHistCommandInput,
    cb: (err: any, data?: PostUserHistCommandOutput) => void
  ): void;
  postUserHist(
    args: PostUserHistCommandInput,
    options: EmonHistRequestOptions,
    cb: (err: any, data?: PostUserHistCommandOutput) => void
  ): void;
}

/**
 * @public
 */
export class EmonHist extends EmonHistClient implements EmonHist {}
createAggregatedClient(commands, EmonHist);
