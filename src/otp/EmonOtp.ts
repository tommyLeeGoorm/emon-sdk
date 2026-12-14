import { createAggregatedClient } from "@smithy/core/client";
import type { HttpHandlerOptions as __HttpHandlerOptions } from "@smithy/types";

import {
  type VerifyOtpCommandInput,
  type VerifyOtpCommandOutput,
  VerifyOtpCommand,
} from "./commands/VerifyOtpCommand.js";
import { EmonOtpClient } from "./EmonOtpClient.js";

const commands = {
  VerifyOtpCommand,
};

export interface EmonOtpRequestOptions extends __HttpHandlerOptions {}

export interface EmonOtp {
  verifyOtp(args: VerifyOtpCommandInput, options?: EmonOtpRequestOptions): Promise<VerifyOtpCommandOutput>;
  verifyOtp(args: VerifyOtpCommandInput, cb: (err: any, data?: VerifyOtpCommandOutput) => void): void;
  verifyOtp(
    args: VerifyOtpCommandInput,
    options: EmonOtpRequestOptions,
    cb: (err: any, data?: VerifyOtpCommandOutput) => void
  ): void;
}

export class EmonOtp extends EmonOtpClient implements EmonOtp {}
createAggregatedClient(commands, EmonOtp);
