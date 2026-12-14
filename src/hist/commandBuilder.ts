import { makeBuilder } from "@smithy/core/client";
import { getEndpointPlugin } from "@smithy/core/endpoints";
import type { EndpointParameterInstructions } from "@smithy/types";

import { commonParams } from "./endpoint/EndpointParameters.js";
import type { EmonHistClientResolvedConfig, ServiceInputTypes, ServiceOutputTypes } from "./EmonHistClient.js";

/**
 * client-sso 의 commandBuilder.ts 대응. 두 번째 인자는 smithy 서비스 이름, 세 번째는 클라이언트 이름.
 */
export const command = makeBuilder<EmonHistClientResolvedConfig, ServiceInputTypes, ServiceOutputTypes>(
  commonParams,
  "EmonHist",
  "EmonHistClient",
  getEndpointPlugin
);

export const _ep0: EndpointParameterInstructions = {};

export const _mw0 = (Command: any, cs: any, config: any, o: any) => [];
