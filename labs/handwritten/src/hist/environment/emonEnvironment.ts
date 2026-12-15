import { getSmithyContext } from "@smithy/core/client";
import { HttpRequest } from "@smithy/core/protocols";
import type { BuildHandlerOptions, BuildMiddleware, Pluggable } from "@smithy/types";

import type { EmonEnvironmentResolvedConfig } from "../../shared/environment.js";
import { EmonHistEnvironmentGuardException } from "../models/errors.js";

export {
  type EmonEnvironment,
  type EmonEnvironmentInputConfig,
  type EmonEnvironmentResolvedConfig,
  resolveEmonEnvironmentConfig,
} from "../../shared/environment.js";

/**
 * 테스트 환경에서 운영 hist 경로로 나가는 것을 막는 가드.
 * build 단계(직렬화가 끝나 request.path 가 확정된 뒤, 재시도 이전)에서 한 번 실행된다.
 * 오퍼레이션 스키마의 `emonTestPath` 커스텀 트레이트를 읽는다.
 */
export const emonEnvironmentMiddleware =
  (config: EmonEnvironmentResolvedConfig): BuildMiddleware<any, any> =>
  (next, context) =>
  async (args) => {
    if (config.environment === "production" || !HttpRequest.isInstance(args.request)) {
      return next(args);
    }
    const operationSchema = getSmithyContext(context).operationSchema as
      | [number, string, string, { http?: [string, string, number]; emonTestPath?: string }]
      | undefined;
    const operationName = operationSchema?.[2] ?? "(unknown)";
    const traits = operationSchema?.[3];
    const testPath = traits?.emonTestPath;
    const livePath = traits?.http?.[1];
    if (typeof testPath !== "string" || typeof livePath !== "string") {
      throw new EmonHistEnvironmentGuardException(
        `environment=test 에서는 운영 emon 으로 나가는 요청을 막습니다: ${operationName} (_test 경로 없음)`
      );
    }
    const request = args.request;
    if (!request.path.endsWith(livePath)) {
      throw new EmonHistEnvironmentGuardException(
        `environment=test: 예상한 경로(${livePath})로 끝나지 않아 요청을 막습니다: ${operationName}`
      );
    }
    request.path = request.path.slice(0, request.path.length - livePath.length) + testPath;
    return next(args);
  };

export const emonEnvironmentMiddlewareOptions: BuildHandlerOptions = {
  step: "build",
  name: "emonEnvironmentMiddleware",
  tags: ["EMON_ENVIRONMENT_GUARD"],
  override: true,
};

export const getEmonEnvironmentPlugin = (config: EmonEnvironmentResolvedConfig): Pluggable<any, any> => ({
  applyToStack: (clientStack) => {
    clientStack.add(emonEnvironmentMiddleware(config), emonEnvironmentMiddlewareOptions);
  },
});
