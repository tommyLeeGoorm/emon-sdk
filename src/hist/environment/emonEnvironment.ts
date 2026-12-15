import { getSmithyContext } from "@smithy/core/client";
import { HttpRequest } from "@smithy/core/protocols";
import type { BuildHandlerOptions, BuildMiddleware, Pluggable } from "@smithy/types";

import type { EmonEnvironmentResolvedConfig } from "../../shared/environment.js";
import { EmonHistEnvironmentGuardException } from "../errors.js";

/**
 * environment=test 일 때 보낼 경로. emon 이 test 경로를 열어 둔 오퍼레이션만 적는다.
 * emon 규격이라기보다 우리 운영 장치라서 모델이 아니라 여기에 둔다.
 */
export const EMON_HIST_TEST_PATHS: Readonly<Record<string, string>> = {
  PostScoreHist: "/score_hist_test",
};

export {
  type EmonEnvironment,
  type EmonEnvironmentInputConfig,
  type EmonEnvironmentResolvedConfig,
  resolveEmonEnvironmentConfig,
} from "../../shared/environment.js";

/**
 * 테스트 환경에서 운영 hist 경로로 나가는 것을 막는 가드.
 * build 단계(직렬화가 끝나 request.path 가 확정된 뒤, 재시도 이전)에서 한 번 실행된다.
 * test 경로는 아래 표에서 찾는다. 표에 없는 오퍼레이션은 test 환경에서 막는다.
 */
export const emonEnvironmentMiddleware =
  (config: EmonEnvironmentResolvedConfig): BuildMiddleware<any, any> =>
  (next, context) =>
  async (args) => {
    if (config.environment === "production" || !HttpRequest.isInstance(args.request)) {
      return next(args);
    }
    const operationSchema = getSmithyContext(context).operationSchema as
      | [number, string, string, { http?: [string, string, number] }]
      | undefined;
    const operationName = operationSchema?.[2] ?? "(unknown)";
    const testPath = EMON_HIST_TEST_PATHS[operationName];
    const livePath = operationSchema?.[3]?.http?.[1];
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
