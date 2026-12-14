/**
 * emon 대체인증 결과 전송 API 클라이언트. 서브패스: `<pkg>/substitute-auth`
 *
 * @packageDocumentation
 */
export * from "./EmonSubstituteAuthClient.js";
export type { ClientInputEndpointParameters } from "./endpoint/EndpointParameters.js";
export * from "./commands/index.js";
export { Command as $Command } from "@smithy/core/client";
export * from "./schemas/schemas_0.js";

export * from "./models/errors.js";
export * from "./models/models_0.js";

export { EmonSubstituteAuthServiceException } from "./models/EmonSubstituteAuthServiceException.js";
export { getTraceEventsPlugin, type EmonTraceEvent, type TraceEventsOptions } from "../shared/traceEvents.js";
