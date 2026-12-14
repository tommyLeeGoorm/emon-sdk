import { RedactedSecret } from "../shared/secret.js";

/** 호출하는 쪽이 읽어서 넘긴다. SDK는 환경변수를 읽지 않는다. KDC와 KDT는 계정이 달라 클라이언트를 따로 만든다. */
export interface EmonCredentials {
  apiKey: string;
  creditUser: string;
}

/** 해석 이후의 자격 증명. apiKey는 로그와 직렬화에서 가려진다. */
export interface EmonCredentialsIdentity {
  apiKey: RedactedSecret;
  creditUser: string;
}

export type EmonCredentialsInput = EmonCredentials | (() => EmonCredentials | Promise<EmonCredentials>);

const validate = (c: EmonCredentials | undefined): EmonCredentials => {
  if (!c || typeof c.apiKey !== "string" || c.apiKey === "" || typeof c.creditUser !== "string" || c.creditUser === "") {
    // 값 자체는 메시지에 넣지 않는다.
    throw new Error("EmonHistClient: credentials.apiKey / credentials.creditUser 가 비어 있습니다.");
  }
  return c;
};

/** 객체는 생성할 때 바로 검사하고, 함수는 호출할 때마다 검사한다. 원본 apiKey는 클로저에만 남는다. */
export const resolveCredentials = (input: EmonCredentialsInput | undefined): (() => Promise<EmonCredentialsIdentity>) => {
  if (typeof input !== "function") {
    validate(input);
  }
  return async () => {
    const { apiKey, creditUser } = validate(typeof input === "function" ? await input() : input);
    return { apiKey: new RedactedSecret(apiKey), creditUser };
  };
};
