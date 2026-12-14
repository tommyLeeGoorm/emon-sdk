import { HttpRequest } from "@smithy/core/protocols";
import type { AbsoluteLocation, FinalizeRequestHandlerOptions, FinalizeRequestMiddleware, Pluggable } from "@smithy/types";

/**
 * @smithy/core 의 retry 미들웨어는 모든 요청에 AWS 전용 헤더(`amz-sdk-invocation-id`, `amz-sdk-request`)를 붙인다.
 * 정부 API(emon)에 보낼 이유가 없어 요청이 나가기 직전에 지운다.
 *
 * @smithy/core/retry 에 getOmitRetryHeadersPlugin 이 있지만 `awsAuthMiddleware` 앞에 끼워 넣도록 하드코딩되어 있어
 * (relation: "before", toMiddleware: "awsAuthMiddleware") 그 미들웨어가 없는 이 스택에서는 쓸 수 없다 -> 직접 작성.
 * 재시도 미들웨어(priority high)보다 안쪽(priority low)에 두어 매 시도마다 지운다.
 */
const omitSdkHeadersMiddleware: FinalizeRequestMiddleware<any, any> = (next) => async (args) => {
  if (HttpRequest.isInstance(args.request)) {
    delete args.request.headers["amz-sdk-invocation-id"];
    delete args.request.headers["amz-sdk-request"];
  }
  return next(args);
};

const omitSdkHeadersMiddlewareOptions: FinalizeRequestHandlerOptions & AbsoluteLocation = {
  step: "finalizeRequest",
  priority: "low",
  name: "emonOmitSdkHeadersMiddleware",
  tags: ["RETRY", "HEADERS", "OMIT_SDK_HEADERS"],
  override: true,
};

export const getOmitSdkHeadersPlugin = (): Pluggable<any, any> => ({
  applyToStack: (clientStack) => {
    clientStack.add(omitSdkHeadersMiddleware, omitSdkHeadersMiddlewareOptions);
  },
});
