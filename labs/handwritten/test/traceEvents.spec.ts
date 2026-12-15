import { AsyncLocalStorage } from "node:async_hooks";

import { ConfiguredRetryStrategy } from "@smithy/core/retry";
import { describe, expect, it } from "vitest";

import { EmonHistClient, PostScoreHistCommand, PostUserHistCommand, getTraceEventsPlugin, type EmonTraceEvent } from "../src/hist/index.js";
import { EmonOtpClient, VerifyOtpCommand } from "../src/otp/index.js";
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

const makeHist = (replies: FakeReply[], options: Parameters<typeof getTraceEventsPlugin>[0], extra: Record<string, unknown> = {}) => {
  const { handler, requests } = createFakeHandler(replies);
  const client = new EmonHistClient({
    endpoint,
    credentials,
    environment: "production",
    requestHandler: handler,
    retryStrategy: new ConfiguredRetryStrategy(3, () => 0),
    ...extra,
  });
  client.middlewareStack.use(getTraceEventsPlugin(options));
  return { client, requests };
};

describe("getTraceEventsPlugin", () => {
  it("503 후 200 이면 attempt 이벤트 2개와 call 이벤트 1개를 순서대로 낸다", async () => {
    const events: EmonTraceEvent[] = [];
    const { client } = makeHist([{ statusCode: 503, body: { msg: "down" } }, { statusCode: 200, body: { status: "SUCCESS" } }], {
      emit: (e) => void events.push(e),
      getTraceId: () => "trace-1",
    });
    await client.send(new PostScoreHistCommand({ dataList: [scoreHist] }));

    expect(events).toHaveLength(3);
    const base = { traceId: "trace-1", clientName: "EmonHistClient", commandName: "PostScoreHist" };
    expect(events[0]).toMatchObject({ ...base, phase: "attempt", attempt: 1, httpStatus: 503, outcome: "error", errorName: "EmonHistServiceException", fault: "server" });
    expect(events[1]).toMatchObject({ ...base, phase: "attempt", attempt: 2, httpStatus: 200, outcome: "success" });
    expect(events[2]).toMatchObject({ ...base, phase: "call", attempts: 2, httpStatus: 200, outcome: "success" });
  });

  it("AsyncLocalStorage 의 traceId 가 재시도 사이에도 유지되어 모든 이벤트에 같은 값이 실린다", async () => {
    const als = new AsyncLocalStorage<{ traceId: string }>();
    const events: EmonTraceEvent[] = [];
    const { client } = makeHist([{ statusCode: 503 }, { statusCode: 503 }, { statusCode: 200, body: {} }], {
      emit: (e) => void events.push(e),
      getTraceId: () => als.getStore()?.traceId,
    }, { retryStrategy: new ConfiguredRetryStrategy(3, () => 5) });
    await als.run({ traceId: "t-A" }, () => client.send(new PostScoreHistCommand({ dataList: [scoreHist] })));
    expect(events).toHaveLength(4);
    expect(new Set(events.map((e) => e.traceId))).toEqual(new Set(["t-A"]));
  });

  it("emit 이 throw 하거나 reject 해도 호출은 성공하고 logger.warn 만 남는다", async () => {
    const warns: any[] = [];
    const logger = { debug() {}, info() {}, error() {}, warn: (o: unknown) => warns.push(o) };
    const throwing = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], { emit: () => { throw new Error("emit boom"); } }, { logger });
    expect((await throwing.client.send(new PostScoreHistCommand({ dataList: [scoreHist] }))).status).toBe("SUCCESS");

    const rejecting = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], { emit: () => Promise.reject(new Error("emit rejected")) }, { logger });
    expect((await rejecting.client.send(new PostScoreHistCommand({ dataList: [scoreHist] }))).status).toBe("SUCCESS");

    const hanging = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], { emit: () => new Promise<void>(() => undefined) });
    expect((await hanging.client.send(new PostScoreHistCommand({ dataList: [scoreHist] }))).status).toBe("SUCCESS");

    await new Promise((r) => setTimeout(r, 0));
    expect(warns.map((w) => w.error.message)).toEqual(expect.arrayContaining(["emit boom", "emit rejected"]));
  });

  it("이벤트에 개인정보와 apiKey 가 없고 traceId 는 emon 요청 헤더에 실리지 않는다", async () => {
    const events: EmonTraceEvent[] = [];
    const options = { emit: (e: EmonTraceEvent) => void events.push(e), getTraceId: () => "trace-secret-id" };

    const o = createFakeHandler([{ statusCode: 200, body: { status: "FAIL", code: "IE001", msg: "bad" } }]);
    const otp = new EmonOtpClient({ environment: "production", requestHandler: o.handler });
    otp.middlewareStack.use(getTraceEventsPlugin(options));
    await otp
      .send(new VerifyOtpCommand({
        userName: "FAKE-NAME", userTel: "01099998888", otpNo: "OTPVALUE9", agentId: "test-agent", userId: "user-1",
        courseAgentPk: "c", classAgentPk: "c", userDeviceTime: "t", clientIp: "127.0.0.1", sessionId: "s", evalCd: "51", evalType: "attend", classTime: "1",
      }))
      .catch(() => undefined);

    const h = makeHist([{ statusCode: 200, body: {} }], options);
    await h.client.send(new PostUserHistCommand({ dataList: [{ agentPk: "a", seq: 1, userAgentPk: "u", userName: "FAKE-NAME", changeState: "I", regDate: "x" }] }));

    const seen = JSON.stringify(events);
    for (const secret of ["FAKE-NAME", "01099998888", "OTPVALUE9", "test-key"]) {
      expect(seen).not.toContain(secret);
    }
    expect(events.map((e) => e.errorName).filter(Boolean)).toEqual(["InvalidOtpException", "InvalidOtpException"]);
    expect(JSON.stringify([h.requests[0].headers, o.requests[0].headers])).not.toContain("trace-secret-id");
  });
});
