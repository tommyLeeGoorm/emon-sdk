import { makeBuilder } from "@smithy/core/client";
import { getEndpointPlugin } from "@smithy/core/endpoints";
import type { EndpointParameterInstructions } from "@smithy/types";

import { commonParams } from "./endpoint/EndpointParameters.js";
import type {
  EmonSubstituteAuthClientResolvedConfig,
  ServiceInputTypes,
  ServiceOutputTypes,
} from "./EmonSubstituteAuthClient.js";

export const command = makeBuilder<EmonSubstituteAuthClientResolvedConfig, ServiceInputTypes, ServiceOutputTypes>(
  commonParams,
  "EmonSubstituteAuth",
  "EmonSubstituteAuthClient",
  getEndpointPlugin
);

export const _ep0: EndpointParameterInstructions = {};

export const _mw0 = (Command: any, cs: any, config: any, o: any) => [];
