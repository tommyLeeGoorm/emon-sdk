import { createAggregatedClient } from "@smithy/core/client";
import type { HttpHandlerOptions as __HttpHandlerOptions } from "@smithy/types";

import {
  type PostScoreHistCommandInput,
  type PostScoreHistCommandOutput,
  PostScoreHistCommand,
} from "./commands/PostScoreHistCommand.js";
import {
  type PostUserHistCommandInput,
  type PostUserHistCommandOutput,
  PostUserHistCommand,
} from "./commands/PostUserHistCommand.js";
import { EmonHistClient } from "./EmonHistClient.js";

const commands = {
  PostScoreHistCommand,
  PostUserHistCommand,
};

export interface EmonHistRequestOptions extends __HttpHandlerOptions {}

export interface EmonHist {
  postScoreHist(args: PostScoreHistCommandInput, options?: EmonHistRequestOptions): Promise<PostScoreHistCommandOutput>;
  postScoreHist(args: PostScoreHistCommandInput, cb: (err: any, data?: PostScoreHistCommandOutput) => void): void;
  postScoreHist(
    args: PostScoreHistCommandInput,
    options: EmonHistRequestOptions,
    cb: (err: any, data?: PostScoreHistCommandOutput) => void
  ): void;

  postUserHist(args: PostUserHistCommandInput, options?: EmonHistRequestOptions): Promise<PostUserHistCommandOutput>;
  postUserHist(args: PostUserHistCommandInput, cb: (err: any, data?: PostUserHistCommandOutput) => void): void;
  postUserHist(
    args: PostUserHistCommandInput,
    options: EmonHistRequestOptions,
    cb: (err: any, data?: PostUserHistCommandOutput) => void
  ): void;
}

/**
 * 집계(aggregated) 클라이언트: `client.postScoreHist(...)` 형태의 편의 메서드를 제공한다.
 * 메서드는 아래 createAggregatedClient 가 prototype 에 런타임으로 붙이고, 위 interface 가 타입만 병합한다.
 */
export class EmonHist extends EmonHistClient implements EmonHist {}
createAggregatedClient(commands, EmonHist);
