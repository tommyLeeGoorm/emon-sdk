import { makeBuilder } from "@smithy/core/client";
import { getEndpointPlugin } from "@smithy/core/endpoints";
import type { EndpointParameterInstructions } from "@smithy/types";

import { commonParams } from "./endpoint/EndpointParameters.js";
import type { EmonOtpClientResolvedConfig, ServiceInputTypes, ServiceOutputTypes } from "./EmonOtpClient.js";

export const command = makeBuilder<EmonOtpClientResolvedConfig, ServiceInputTypes, ServiceOutputTypes>(
  commonParams,
  "EmonOtp",
  "EmonOtpClient",
  getEndpointPlugin
);

export const _ep0: EndpointParameterInstructions = {};

export const _mw0 = (Command: any, cs: any, config: any, o: any) => [];
