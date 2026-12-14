import { inspect } from "node:util";

import { ConfiguredRetryStrategy } from "@smithy/core/retry";
import { describe, expect, it } from "vitest";

import {
  EmonHist,
  EmonHistClient,
  EmonHistEnvironmentGuardException,
  EmonHistServiceException,
  EmonHistValidationException,
  PostScoreHistCommand,
  PostUserHistCommand,
} from "../src/hist/index.js";
import { createFakeHandler, type FakeReply } from "./fakeHandler.js";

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

const makeClient = (replies: FakeReply[], extra: Record<string, unknown> = {}) => {
  const { handler, requests } = createFakeHandler(replies);
  const client = new EmonHistClient({
    endpoint,
    credentials,
    environment: "production",
    requestHandler: handler,
    ...extra,
  });
  return { client, requests };
};

describe("EmonHistClient", () => {
  it("요청 URL / 메서드 / 헤더 / 바디를 직렬화한다", async () => {
    const { client, requests } = makeClient([
      { statusCode: 200, body: { status: "SUCCESS", code: "200", data_cnt: 1 } },
    ]);
    const out = await client.send(new PostScoreHistCommand({ dataList: [scoreHist] }));

    expect(requests).toHaveLength(1);
    const req = requests[0];
    expect(req.method).toBe("POST");
    expect(`${req.protocol}//${req.hostname}${req.path}`).toBe("https://emon.example.test/api/v2/score_hist");
    expect(req.headers["X-TQIAPI-HEADER"]).toBe("test-key");
    expect(req.headers["X-TQIAPI-USER"]).toBe("test-user");
    expect(req.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(new TextDecoder().decode(req.body as Uint8Array))).toEqual({ dataList: [scoreHist] });
    // retry 미들웨어가 붙이는 AWS 전용 헤더는 emon 으로 나가지 않는다
    expect(Object.keys(req.headers).filter((h) => h.startsWith("amz-"))).toEqual([]);

    // 응답: jsonName(data_cnt) -> dataCnt
    expect(out.status).toBe("SUCCESS");
    expect(out.dataCnt).toBe(1);
    expect(out.$metadata.httpStatusCode).toBe(200);
  });

  it("집계 클라이언트 메서드 client.postScoreHist() 가 동작한다", async () => {
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: { status: "SUCCESS", data_cnt: 1 } }]);
    const client = new EmonHist({ endpoint, credentials, environment: "production", requestHandler: handler });
    const out = await client.postScoreHist({ dataList: [scoreHist] });
    expect(out.dataCnt).toBe(1);
    expect(requests[0].path).toBe("/api/v2/score_hist");
  });

  it("environment=test 이면 경로를 _test 로 바꾼다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "SUCCESS" } }], {
      environment: "test",
    });
    await client.send(new PostScoreHistCommand({ dataList: [scoreHist] }));
    expect(requests[0].path).toBe("/api/v2/score_hist_test");
  });

  it("environment=test 에서 _test 경로가 없는 오퍼레이션은 요청 전에 막는다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: {} }], { environment: "test" });
    const call = client.send(
      new PostUserHistCommand({
        dataList: [{ agentPk: "a", seq: 1, userAgentPk: "u", userName: "테스트", changeState: "I", regDate: "x" }],
      })
    );
    await expect(call).rejects.toBeInstanceOf(EmonHistEnvironmentGuardException);
    expect(requests).toHaveLength(0);
  });

  it("HTTP 400 은 모델링된 EmonHistValidationException(msg -> message)으로 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 400, body: { msg: "seq 누락" } }]);
    const err = await client.send(new PostScoreHistCommand({ dataList: [scoreHist] })).catch((e) => e);

    expect(err).toBeInstanceOf(EmonHistValidationException);
    expect(err).toBeInstanceOf(EmonHistServiceException);
    expect(err.name).toBe("EmonHistValidationException");
    expect(err.$fault).toBe("client");
    expect(err.$metadata.httpStatusCode).toBe(400);
    expect(err.message).toBe("seq 누락");
    expect(requests).toHaveLength(1); // 4xx 는 재시도하지 않는다
  });

  it("5xx 는 기본 설정(maxAttempts=3, 기본 retryStrategy)으로 3번 호출 후 서비스 예외를 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: { msg: "unavailable" } }]);
    const err = await client.send(new PostScoreHistCommand({ dataList: [scoreHist] })).catch((e) => e);
    expect(requests).toHaveLength(3);
    expect(err).toBeInstanceOf(EmonHistServiceException);
    expect(err).not.toBeInstanceOf(EmonHistValidationException);
    expect(err.$fault).toBe("server");
    expect(err.$metadata.httpStatusCode).toBe(503);
    expect(err.$metadata.attempts).toBe(3);
  });

  it("JSON 이 아닌 5xx 본문(HTML)도 서비스 예외로 바뀌고 재시도 대상이다", async () => {
    const { client, requests } = makeClient([{ statusCode: 502, body: "<html>Bad Gateway</html>" }], {
      retryStrategy: new ConfiguredRetryStrategy(3, () => 0),
    });
    const err = await client.send(new PostScoreHistCommand({ dataList: [scoreHist] })).catch((e) => e);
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
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: {} }]);
    const client = new EmonHistClient({ credentials, environment: "production", requestHandler: handler });
    await client.send(new PostScoreHistCommand({ dataList: [scoreHist] }));
    expect(`${requests[0].protocol}//${requests[0].hostname}${requests[0].path}`).toBe(
      "https://emonapi-server.hrdkorea.or.kr/api/v2/score_hist"
    );

    const test = createFakeHandler([{ statusCode: 200, body: {} }]);
    const c2 = new EmonHistClient({ credentials, environment: "test", requestHandler: test.handler });
    await c2.send(new PostScoreHistCommand({ dataList: [scoreHist] }));
    expect(test.requests[0].path).toBe("/api/v2/score_hist_test"); // 기본 호스트 + _test 경로

    const over = createFakeHandler([{ statusCode: 200, body: {} }]);
    const c3 = new EmonHistClient({ credentials, environment: "test", endpoint, requestHandler: over.handler });
    await c3.send(new PostScoreHistCommand({ dataList: [scoreHist] }));
    expect(over.requests[0].hostname).toBe("emon.example.test");
  });
});
