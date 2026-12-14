import { inspect } from "node:util";

import { describe, expect, it } from "vitest";

import {
  EmonHistClient,
  EmonHistEnvironmentGuardException,
  EmonHistServiceException,
  EmonHistUnauthorizedException,
  EmonHistValidationException,
} from "../src-fetch/hist/index.js";
import { createFakeFetch, type FakeReply } from "./fakeFetch.js";

const credentials = { apiKey: "test-key", creditUser: "test-user" };
const endpoint = "https://emon.example.test/api/v2";

const scoreHist = {
  agentPk: "test-agent",
  seq: 1,
  userAgentPk: "user-1",
  courseAgentPk: "course-1",
  classAgentPk: "class-1",
  score: 90,
  changeState: "I",
  regDate: "20260101000000",
};

// 실제 fetch처럼 취소 신호가 이미 와 있으면 바로 거절하고, 아니면 신호가 올 때까지 멈춰 있는다.
const hangUntilAborted = (signal: AbortSignal) =>
  new Promise<Response>((_resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason));
  });

const makeClient = (replies: FakeReply[], extra: Record<string, unknown> = {}) => {
  const { fetch, requests } = createFakeFetch(replies);
  const client = new EmonHistClient({ endpoint, credentials, environment: "production", fetch, ...extra });
  return { client, requests };
};

describe("EmonHistClient", () => {
  it("요청 URL / 메서드 / 헤더 / 바디를 직렬화한다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "SUCCESS", code: "200", data_cnt: 1 } }]);
    const out = await client.postScoreHist({ dataList: [scoreHist] });

    expect(requests).toHaveLength(1);
    const req = requests[0];
    expect(req.method).toBe("POST");
    expect(req.url).toBe("https://emon.example.test/api/v2/score_hist");
    expect(req.headers["X-TQIAPI-HEADER"]).toBe("test-key");
    expect(req.headers["X-TQIAPI-USER"]).toBe("test-user");
    expect(req.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(req.body)).toEqual({ dataList: [scoreHist] });
    // B의 retry 미들웨어가 붙이던 AWS 전용 헤더는 D에는 처음부터 없다
    expect(Object.keys(req.headers).filter((h) => h.startsWith("amz-"))).toEqual([]);

    // 응답: data_cnt -> dataCnt
    expect(out.status).toBe("SUCCESS");
    expect(out.dataCnt).toBe(1);
    expect(out.$metadata.httpStatusCode).toBe(200);
  });

  it("정의되지 않은 필드는 emon 으로 보내지 않는다 (B의 스키마와 같은 동작)", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: {} }, { statusCode: 200, body: {} }]);
    // DB 문서를 통째로 넘긴 상황: _id, phone 같은 필드가 딸려 온다
    const row = { ...scoreHist, _id: "doc-1", phone: "01000000000" };
    await client.postScoreHist({ dataList: [row], extra: "x" } as never);
    expect(JSON.parse(requests[0].body)).toEqual({ dataList: [scoreHist] });

    const user = { agentPk: "a", seq: 1, userAgentPk: "u", userName: "테스트", changeState: "I", regDate: "20260101000000" };
    await client.postUserHist({ dataList: [{ ...user, _id: "doc-2" }] } as never);
    expect(JSON.parse(requests[1].body)).toEqual({ dataList: [user] });
  });

  it("environment=test 이면 경로를 _test 로 바꾼다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "SUCCESS" } }], { environment: "test" });
    await client.postScoreHist({ dataList: [scoreHist] });
    expect(new URL(requests[0].url).pathname).toBe("/api/v2/score_hist_test");
  });

  it("environment=test 에서 _test 경로가 없는 오퍼레이션은 요청 전에 막는다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: {} }], { environment: "test" });
    const call = client.postUserHist({
      dataList: [{ agentPk: "a", seq: 1, userAgentPk: "u", userName: "테스트", changeState: "I", regDate: "x" }],
    });
    await expect(call).rejects.toBeInstanceOf(EmonHistEnvironmentGuardException);
    expect(requests).toHaveLength(0);
  });

  it("HTTP 400 은 모델링된 EmonHistValidationException(msg -> message)으로 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 400, body: { msg: "seq 누락" } }]);
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);

    expect(err).toBeInstanceOf(EmonHistValidationException);
    expect(err).toBeInstanceOf(EmonHistServiceException);
    expect(err.name).toBe("EmonHistValidationException");
    expect(err.$fault).toBe("client");
    expect(err.$metadata.httpStatusCode).toBe(400);
    expect(err.message).toBe("seq 누락");
    expect(requests).toHaveLength(1); // 4xx 는 재시도하지 않는다
  });

  it("5xx 는 기본 설정(maxAttempts=3, 기본 retryBackoff)으로 3번 호출 후 서비스 예외를 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: { msg: "unavailable" } }]);
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(requests).toHaveLength(3);
    expect(err).toBeInstanceOf(EmonHistServiceException);
    expect(err).not.toBeInstanceOf(EmonHistValidationException);
    expect(err.$fault).toBe("server");
    expect(err.$metadata.httpStatusCode).toBe(503);
    expect(err.$metadata.attempts).toBe(3);
  });

  it("JSON 이 아닌 5xx 본문(HTML)도 서비스 예외로 바뀌고 재시도 대상이다", async () => {
    const { client, requests } = makeClient([{ statusCode: 502, body: "<html>Bad Gateway</html>" }], {
      retryBackoff: () => 0,
    });
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(requests).toHaveLength(3);
    expect(err).toBeInstanceOf(EmonHistServiceException);
    expect(err.message).toBe("emon HTTP 502");
  });

  it("apiKey 는 config 의 JSON / inspect 출력에 나타나지 않는다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: {} }]);
    const resolved = await client.config.credentials();
    expect(JSON.stringify(resolved)).not.toContain("test-key");
    expect(inspect(resolved, { depth: 5 })).not.toContain("test-key");
    expect(inspect(client.config, { depth: 5 })).not.toContain("test-key");
  });

  it("environment 누락은 생성 시점에 실패한다", () => {
    expect(() => new EmonHistClient({ endpoint, credentials } as any)).toThrow(/environment/);
  });

  it("endpoint 를 주지 않으면 SDK 기본 호스트/경로로 나가고, 덮어쓰면 덮어쓴 값을 쓴다", async () => {
    const { fetch, requests } = createFakeFetch([{ statusCode: 200, body: {} }]);
    const client = new EmonHistClient({ credentials, environment: "production", fetch });
    await client.postScoreHist({ dataList: [scoreHist] });
    expect(requests[0].url).toBe("https://emonapi-server.hrdkorea.or.kr/api/v2/score_hist");

    const test = createFakeFetch([{ statusCode: 200, body: {} }]);
    const c2 = new EmonHistClient({ credentials, environment: "test", fetch: test.fetch });
    await c2.postScoreHist({ dataList: [scoreHist] });
    expect(test.requests[0].url).toBe("https://emonapi-server.hrdkorea.or.kr/api/v2/score_hist_test"); // 기본 호스트 + _test 경로

    const over = createFakeFetch([{ statusCode: 200, body: {} }]);
    const c3 = new EmonHistClient({ credentials, environment: "test", endpoint, fetch: over.fetch });
    await c3.postScoreHist({ dataList: [scoreHist] });
    expect(new URL(over.requests[0].url).hostname).toBe("emon.example.test");
  });
});

// B 테스트에는 없지만 D의 직접 구현이라 확인이 필요한 동작. (B는 smithy가 보장해서 따로 테스트하지 않았다)
describe("EmonHistClient (D 전용 확인)", () => {
  it("HTTP 401 은 EmonHistUnauthorizedException 으로 던진다", async () => {
    const { client } = makeClient([{ statusCode: 401, body: { msg: "denied" } }]);
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(err).toBeInstanceOf(EmonHistUnauthorizedException);
    expect(err.$fault).toBe("client");
  });

  it("연결 실패는 maxAttempts 만큼 다시 시도하고, 던진 에러에 attempts 를 남긴다", async () => {
    let calls = 0;
    const client = new EmonHistClient({
      endpoint,
      credentials,
      environment: "production",
      retryBackoff: () => 0,
      fetch: async () => {
        calls++;
        throw new TypeError("fetch failed");
      },
    });
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(calls).toBe(3);
    expect(err).toBeInstanceOf(TypeError);
    expect(err.$metadata.attempts).toBe(3);
  });

  it("시간 초과는 연결 실패처럼 다시 시도한다", async () => {
    let calls = 0;
    const client = new EmonHistClient({
      endpoint,
      credentials,
      environment: "production",
      requestTimeout: 10,
      retryBackoff: () => 0,
      fetch: (_url, init) => {
        calls++;
        return hangUntilAborted(init!.signal!);
      },
    });
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(calls).toBe(3);
    expect(err.name).toBe("TimeoutError");
  });

  it("호출 쪽이 abortSignal 로 취소하면 다시 시도하지 않는다", async () => {
    let calls = 0;
    const controller = new AbortController();
    const client = new EmonHistClient({
      endpoint,
      credentials,
      environment: "production",
      retryBackoff: () => 0,
      fetch: (_url, init) => {
        calls++;
        return hangUntilAborted(init!.signal!);
      },
    });
    const pending = client.postScoreHist({ dataList: [scoreHist] }, { abortSignal: controller.signal }).catch((e) => e);
    controller.abort();
    const err = await pending;
    expect(calls).toBe(1);
    expect(err.name).toBe("AbortError");
  });

  it("logger 에는 userName 이 가려지고 에러는 이름/메시지만 남는다", async () => {
    const infos: unknown[] = [];
    const errors: unknown[] = [];
    const logger = { info: (o: unknown) => infos.push(o), error: (o: unknown) => errors.push(o) };
    const user = { agentPk: "a", seq: 1, userAgentPk: "u", userName: "FAKE-NAME", changeState: "I", regDate: "x" };
    const ok = makeClient([{ statusCode: 200, body: {} }], { logger });
    await ok.client.postUserHist({ dataList: [user] });
    expect(JSON.stringify(infos)).not.toContain("FAKE-NAME");
    const bad = makeClient([{ statusCode: 400, body: { msg: "bad" } }], { logger });
    await bad.client.postUserHist({ dataList: [user] }).catch(() => undefined);
    expect(JSON.stringify(errors)).not.toContain("FAKE-NAME");
    expect((errors[0] as any).error).toEqual({ name: "EmonHistValidationException", message: "bad" });
  });
});
