import { normalizeProvider } from "@smithy/core/client";
import type { BuildHandlerOptions, BuildMiddleware, Pluggable, Provider } from "@smithy/types";
import { HttpRequest } from "@smithy/core/protocols";

import { RedactedSecret } from "../../shared/secret.js";

/**
 * 사용자가 생성자에 주입하는 자격 증명. env 를 SDK 가 직접 읽지 않는다 (호출하는 쪽이 읽어서 넘긴다).
 * KDC / KDT 는 계정이 다르므로 클라이언트 인스턴스를 따로 만든다.
 */
export interface EmonCredentials {
  apiKey: string;
  creditUser: string;
}

/** 해석(resolve) 이후의 자격 증명. apiKey 는 RedactedSecret 으로 감싸 로그/직렬화에서 가린다. */
export interface EmonCredentialsIdentity {
  apiKey: RedactedSecret;
  creditUser: string;
}

export interface EmonCredentialsInputConfig {
  credentials: EmonCredentials | Provider<EmonCredentials>;
}

export interface EmonCredentialsResolvedConfig {
  credentials: Provider<EmonCredentialsIdentity>;
}

const validate = (c: EmonCredentials | undefined): EmonCredentials => {
  if (!c || typeof c.apiKey !== "string" || c.apiKey === "" || typeof c.creditUser !== "string" || c.creditUser === "") {
    // 값 자체는 메시지에 넣지 않는다.
    throw new Error("EmonHistClient: credentials.apiKey / credentials.creditUser 가 비어 있습니다.");
  }
  return c;
};

/**
 * resolveXConfig 체인의 한 단계 (SSOClient 의 resolveRegionConfig 등과 같은 모양).
 * 입력 객체를 변경해 돌려주는 점도 SDK 관례를 따랐다.
 */
export const resolveEmonCredentialsConfig = <T>(
  input: T & EmonCredentialsInputConfig
): T & EmonCredentialsResolvedConfig => {
  const source = input.credentials;
  if (typeof source !== "function") {
    validate(source); // 생성 시점에 빠르게 실패
  }
  const provider = normalizeProvider(source);
  const resolved: Provider<EmonCredentialsIdentity> = async () => {
    const { apiKey, creditUser } = validate(await provider());
    return { apiKey: new RedactedSecret(apiKey), creditUser };
  };
  return Object.assign(input, { credentials: resolved }) as unknown as T & EmonCredentialsResolvedConfig;
};

export const API_KEY_HEADER = "X-TQIAPI-HEADER";
export const CREDIT_USER_HEADER = "X-TQIAPI-USER";

export const emonCredentialsMiddleware =
  (config: EmonCredentialsResolvedConfig): BuildMiddleware<any, any> =>
  (next) =>
  async (args) => {
    if (HttpRequest.isInstance(args.request)) {
      const { apiKey, creditUser } = await config.credentials();
      args.request.headers[API_KEY_HEADER] = apiKey.reveal();
      args.request.headers[CREDIT_USER_HEADER] = creditUser;
    }
    return next(args);
  };

export const emonCredentialsMiddlewareOptions: BuildHandlerOptions = {
  step: "build",
  name: "emonCredentialsMiddleware",
  tags: ["AUTH", "EMON_CREDENTIALS"],
  override: true,
};

export const getEmonCredentialsPlugin = (config: EmonCredentialsResolvedConfig): Pluggable<any, any> => ({
  applyToStack: (clientStack) => {
    clientStack.add(emonCredentialsMiddleware(config), emonCredentialsMiddlewareOptions);
  },
});
