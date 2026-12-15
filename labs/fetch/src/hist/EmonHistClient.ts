import { type EmonClientConfig, type EmonResolvedConfig, resolveEmonConfig } from "../shared/config.js";
import { type EmonRawResponse, type EmonRequest, executeOperation } from "../shared/http.js";
import { asNumber, asString, parseJsonObject } from "../shared/json.js";
import type { EmonCallOptions, EmonOutput, EmonResponseMetadata } from "../shared/types.js";
import {
  type EmonCredentialsIdentity,
  type EmonCredentialsInput,
  resolveCredentials,
} from "./credentials.js";
import {
  EmonHistEnvironmentGuardException,
  EmonHistServiceException,
  EmonHistUnauthorizedException,
  EmonHistValidationException,
} from "./errors.js";
import type {
  PostScoreHistRequest,
  PostScoreHistResponse,
  PostUserHistRequest,
  PostUserHistResponse,
} from "./types.js";

export interface EmonHistClientConfig extends EmonClientConfig {
  credentials: EmonCredentialsInput;
}

export interface EmonHistResolvedConfig extends EmonResolvedConfig {
  credentials: () => Promise<EmonCredentialsIdentity>;
}

interface HistOperation {
  commandName: string;
  path: string;
  /** environment가 test일 때 쓰는 경로. 없으면 test에서는 호출을 막는다. */
  testPath?: string;
  /** dataList 한 건에서 emon으로 보낼 필드. 여기 없는 필드는 보내지 않는다(개인정보가 딸려 나가지 않게). */
  itemFields: readonly string[];
  sensitiveFields: readonly string[];
}

const POST_SCORE_HIST: HistOperation = {
  commandName: "PostScoreHist",
  path: "/score_hist",
  testPath: "/score_hist_test",
  itemFields: ["agentPk", "seq", "userAgentPk", "courseAgentPk", "classAgentPk", "evalType", "score", "changeState", "regDate"],
  sensitiveFields: [],
};
const POST_USER_HIST: HistOperation = {
  commandName: "PostUserHist",
  path: "/user_hist",
  itemFields: ["agentPk", "seq", "userAgentPk", "userName", "changeState", "regDate"],
  sensitiveFields: ["userName"],
};

const pickFields = (item: object, fields: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(fields.flatMap((f) => (f in item ? [[f, (item as Record<string, unknown>)[f]]] : [])));

const toBody = (op: HistOperation, input: { dataList?: readonly object[] }): string =>
  JSON.stringify({ dataList: input.dataList?.map((item) => pickFields(item, op.itemFields)) });

const API_KEY_HEADER = "X-TQIAPI-HEADER";
const CREDIT_USER_HEADER = "X-TQIAPI-USER";

const toException = (status: number, body: Record<string, unknown>, metadata: EmonResponseMetadata) => {
  const options = { message: asString(body.msg) ?? asString(body.message) ?? `emon HTTP ${status}`, $metadata: metadata };
  if (status === 400) return new EmonHistValidationException(options);
  if (status === 401) return new EmonHistUnauthorizedException(options);
  return new EmonHistServiceException({ ...options, $fault: status >= 500 ? "server" : "client" });
};

const parseResponse = (raw: EmonRawResponse, metadata: EmonResponseMetadata) => {
  const body = parseJsonObject(raw.text);
  if (raw.status >= 300) {
    // 게이트웨이가 JSON이 아닌 본문(HTML 등)을 줘도 서비스 예외로 바꾼다. 본문 원문은 메시지에 싣지 않는다.
    throw toException(raw.status, body ?? {}, metadata);
  }
  if (!body) {
    throw new EmonHistServiceException({ message: "emon 응답을 JSON 으로 읽을 수 없습니다", $fault: "server", $metadata: metadata });
  }
  return { status: asString(body.status), code: asString(body.code), dataCnt: asNumber(body.data_cnt) };
};

/** emon hist(이력 전송) API 클라이언트. */
export class EmonHistClient {
  readonly config: EmonHistResolvedConfig;

  constructor(config: EmonHistClientConfig) {
    this.config = {
      ...resolveEmonConfig(config, {
        clientName: "EmonHistClient",
        service: "hist",
        defaultRequestTimeout: 5000,
        defaultMaxAttempts: 3,
        requireIsolatedTest: false,
      }),
      credentials: resolveCredentials(config.credentials),
    };
  }

  /** 성적 이력 전송. `POST /score_hist` (environment가 test이면 `/score_hist_test`). */
  postScoreHist(input: PostScoreHistRequest, options?: EmonCallOptions): Promise<EmonOutput<PostScoreHistResponse>> {
    return this.#call(POST_SCORE_HIST, input, options);
  }

  /** 사용자 이력 전송. `POST /user_hist`. `_test` 경로가 없어 environment가 test이면 요청 전에 막는다. */
  postUserHist(input: PostUserHistRequest, options?: EmonCallOptions): Promise<EmonOutput<PostUserHistResponse>> {
    return this.#call(POST_USER_HIST, input, options);
  }

  #call<TInput extends { dataList?: readonly object[] }>(op: HistOperation, input: TInput, options?: EmonCallOptions) {
    return executeOperation(
      this.config,
      {
        clientName: "EmonHistClient",
        commandName: op.commandName,
        input,
        sensitiveFields: op.sensitiveFields,
        buildRequest: () => this.#buildRequest(op, input),
        parseResponse,
      },
      options
    );
  }

  async #buildRequest(op: HistOperation, input: { dataList?: readonly object[] }): Promise<EmonRequest> {
    let path = op.path;
    if (this.config.environment === "test") {
      if (op.testPath === undefined) {
        throw new EmonHistEnvironmentGuardException(
          `environment=test 에서는 운영 emon 으로 나가는 요청을 막습니다: ${op.commandName} (_test 경로 없음)`
        );
      }
      path = op.testPath;
    }
    const { apiKey, creditUser } = await this.config.credentials();
    return {
      path,
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        [API_KEY_HEADER]: apiKey.reveal(),
        [CREDIT_USER_HEADER]: creditUser,
      },
      body: toBody(op, input),
    };
  }
}
