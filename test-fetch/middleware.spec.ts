import { AsyncLocalStorage } from "node:async_hooks";

import { describe, expect, it } from "vitest";

import { EmonHistClient, type EmonMiddleware, type EmonTraceEvent, withTraceEvents } from "../src-fetch/hist/index.js";
import { EmonOtpClient } from "../src-fetch/otp/index.js";
import { EmonSubstituteAuthClient } from "../src-fetch/substitute-auth/index.js";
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
const otpInput = {
  userName: "FAKE-NAME",
  userTel: "01099998888",
  otpNo: "OTPVALUE9",
  agentId: "test-agent",
  userId: "user-1",
  courseAgentPk: "course-1",
  classAgentPk: "class-1",
  userDeviceTime: "260101000000",
  clientIp: "127.0.0.1",
  sessionId: "sess-1",
  evalCd: "51",
  evalType: "attend",
  classTime: "1",
};

const collectEvents = () => {
  const events: EmonTraceEvent[] = [];
  return { events, emit: (e: EmonTraceEvent) => void events.push(e) };
};

const makeHist = (replies: FakeReply[], extra: Record<string, unknown> = {}) => {
  const { fetch, requests } = createFakeFetch(replies);
  const client = new EmonHistClient({ endpoint, credentials, environment: "production", fetch, retryBackoff: () => 0, ...extra });
  return { client, requests };
};

const hangUntilAborted = (signal: AbortSignal) =>
  new Promise<Response>((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));

describe("미들웨어 체인", () => {
  it("배열 앞이 바깥쪽이다 (call과 attempt 모두)", async () => {
    const log: string[] = [];
    const tracer = (name: string): EmonMiddleware => ({
      call: async (_c, next) => {
        log.push(`${name} call in`);
        await next();
        log.push(`${name} call out`);
      },
      attempt: async (_c, next) => {
        log.push(`${name} attempt in`);
        await next();
        log.push(`${name} attempt out`);
      },
    });
    const { client } = makeHist([{ statusCode: 200, body: {} }], { middleware: [tracer("A"), tracer("B")] });
    await client.postScoreHist({ dataList: [scoreHist] });
    expect(log).toEqual([
      "A call in", "B call in", "A attempt in", "B attempt in",
      "B attempt out", "A attempt out", "B call out", "A call out",
    ]);
  });

  it("컨텍스트에는 clientName, commandName, 시도 번호가 있다", async () => {
    const seen: unknown[] = [];
    const m: EmonMiddleware = {
      call: async (c, next) => { seen.push(["call", c.clientName, c.commandName]); await next(); },
      attempt: async (c, next) => { seen.push(["attempt", c.commandName, c.attempt]); await next(); },
    };
    const { client } = makeHist([{ statusCode: 503 }, { statusCode: 200, body: {} }], { middleware: [m] });
    await client.postScoreHist({ dataList: [scoreHist] });
    expect(seen).toEqual([
      ["call", "EmonHistClient", "PostScoreHist"],
      ["attempt", "PostScoreHist", 1],
      ["attempt", "PostScoreHist", 2],
    ]);
  });

  it("미들웨어가 던진 예외는 삼키고 logger.warn 으로 남기며, 호출 결과는 그대로다", async () => {
    const warns: any[] = [];
    const boom: EmonMiddleware = {
      name: "boom",
      call: () => { throw new Error("before next"); },
      attempt: async (_c, next) => { await next(); throw new Error("after next"); },
    };
    const { client, requests } = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], {
      middleware: [boom],
      logger: { warn: (o: unknown) => warns.push(o) },
    });
    const out = await client.postScoreHist({ dataList: [scoreHist] });
    expect(out.status).toBe("SUCCESS");
    expect(requests).toHaveLength(1);
    expect(warns.map((w) => [w.middleware, w.error.message])).toEqual([["boom", "before next"], ["boom", "after next"]]);
  });

  it("next() 를 부르지 않는 미들웨어가 있어도 호출은 실행되고, 실패는 그대로 전달된다", async () => {
    const { client, requests } = makeHist([{ statusCode: 400, body: { msg: "bad" } }], { middleware: [{ call: () => undefined }] });
    const err = await client.postScoreHist({ dataList: [scoreHist] }).catch((e) => e);
    expect(err.name).toBe("EmonHistValidationException");
    expect(requests).toHaveLength(1);
  });
});

describe("withTraceEvents", () => {
  it("503 후 200 이면 attempt 이벤트 2개와 call 이벤트 1개를 순서대로 낸다", async () => {
    const { events, emit } = collectEvents();
    const { client } = makeHist([{ statusCode: 503, body: { msg: "down" } }, { statusCode: 200, body: { status: "SUCCESS" } }], {
      middleware: [withTraceEvents({ emit, getTraceId: () => "trace-1" })],
    });
    await client.postScoreHist({ dataList: [scoreHist] });

    expect(events).toHaveLength(3);
    const base = { traceId: "trace-1", clientName: "EmonHistClient", commandName: "PostScoreHist" };
    expect(events[0]).toMatchObject({ ...base, phase: "attempt", attempt: 1, httpStatus: 503, outcome: "error", errorName: "EmonHistServiceException", fault: "server" });
    expect(events[1]).toMatchObject({ ...base, phase: "attempt", attempt: 2, httpStatus: 200, outcome: "success" });
    expect(events[1].errorName).toBeUndefined();
    expect(events[2]).toMatchObject({ ...base, phase: "call", attempts: 2, httpStatus: 200, outcome: "success" });
    for (const e of events) expect(e.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("모델링된 예외로 끝나면 call 이벤트에 errorName 과 fault 가 담긴다 (otp AP009, substitute-auth 102)", async () => {
    const otp = collectEvents();
    const o = createFakeFetch([{ statusCode: 200, body: { status: "FAIL", code: "AP009", msg: "locked" } }]);
    const otpClient = new EmonOtpClient({ environment: "production", fetch: o.fetch, middleware: [withTraceEvents({ emit: otp.emit })] });
    await otpClient.verifyOtp(otpInput).catch(() => undefined);
    expect(otp.events.map((e) => [e.phase, e.outcome, e.errorName, e.fault, e.attempts ?? e.attempt])).toEqual([
      ["attempt", "error", "OtpAttemptLimitExceededException", "client", 1],
      ["call", "error", "OtpAttemptLimitExceededException", "client", 1],
    ]);
    expect(otp.events[1].httpStatus).toBe(200);

    const sub = collectEvents();
    const s = createFakeFetch([{ statusCode: 200, body: "<Result><RetVal>102</RetVal></Result>" }]);
    const subClient = new EmonSubstituteAuthClient({ environment: "production", fetch: s.fetch, middleware: [withTraceEvents({ emit: sub.emit })] });
    await subClient.postSubstituteAuth({} as any).catch(() => undefined);
    expect(sub.events[1]).toMatchObject({ phase: "call", outcome: "error", errorName: "SubstituteAuthRejectedException", fault: "client" });
  });

  it("연결 실패와 시간 초과는 httpStatus 없이 원본 에러 이름으로 attempt 이벤트를 낸다", async () => {
    const failed = collectEvents();
    const c1 = new EmonHistClient({
      endpoint, credentials, environment: "production", maxAttempts: 2, retryBackoff: () => 0,
      fetch: async () => { throw new TypeError("fetch failed"); },
      middleware: [withTraceEvents({ emit: failed.emit })],
    });
    await c1.postScoreHist({ dataList: [scoreHist] }).catch(() => undefined);
    expect(failed.events).toHaveLength(3);
    expect(failed.events[0]).toMatchObject({ phase: "attempt", attempt: 1, outcome: "error", errorName: "TypeError" });
    expect(failed.events[0].httpStatus).toBeUndefined();
    expect(failed.events[0].fault).toBeUndefined();
    expect(failed.events[2]).toMatchObject({ phase: "call", attempts: 2, errorName: "TypeError" });

    const timedOut = collectEvents();
    const c2 = new EmonHistClient({
      endpoint, credentials, environment: "production", maxAttempts: 1, requestTimeout: 10,
      fetch: (_url, init) => hangUntilAborted(init!.signal!),
      middleware: [withTraceEvents({ emit: timedOut.emit })],
    });
    await c2.postScoreHist({ dataList: [scoreHist] }).catch(() => undefined);
    expect(timedOut.events[0]).toMatchObject({ phase: "attempt", outcome: "error", errorName: "TimeoutError" });
  });

  it("AsyncLocalStorage 의 traceId 가 재시도 사이에도 유지되어 모든 이벤트에 같은 값이 실린다", async () => {
    const als = new AsyncLocalStorage<{ traceId: string }>();
    const { events, emit } = collectEvents();
    const { client } = makeHist([{ statusCode: 503 }, { statusCode: 503 }, { statusCode: 200, body: {} }], {
      retryBackoff: () => 5, // 실제 타이머를 거친다
      middleware: [withTraceEvents({ emit, getTraceId: () => als.getStore()?.traceId })],
    });
    await Promise.all([
      als.run({ traceId: "t-A" }, () => client.postScoreHist({ dataList: [scoreHist] })),
      als.run({ traceId: "t-B" }, () => client.postScoreHist({ dataList: [scoreHist] })),
    ]);
    // 가짜 응답은 요청 순서대로 나가므로 호출별 응답 조합은 달라도, 이벤트의 traceId 는 호출마다 일정해야 한다.
    const byTrace = (id: string) => events.filter((e) => e.traceId === id);
    expect(byTrace("t-A").length + byTrace("t-B").length).toBe(events.length);
    for (const id of ["t-A", "t-B"]) {
      expect(byTrace(id).filter((e) => e.phase === "call")).toHaveLength(1);
      expect(byTrace(id).filter((e) => e.phase === "attempt").length).toBeGreaterThanOrEqual(1);
    }
    expect(events.some((e) => e.phase === "attempt" && (e.attempt ?? 0) >= 2)).toBe(true);
  });

  it("emit 이 throw 하거나 reject 해도 호출은 성공하고 logger.warn 만 남는다", async () => {
    const warns: any[] = [];
    const logger = { warn: (o: unknown) => warns.push(o) };
    const throwing = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], {
      logger,
      middleware: [withTraceEvents({ emit: () => { throw new Error("emit boom"); } })],
    });
    expect((await throwing.client.postScoreHist({ dataList: [scoreHist] })).status).toBe("SUCCESS");

    const rejecting = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], {
      logger,
      middleware: [withTraceEvents({ emit: () => Promise.reject(new Error("emit rejected")) })],
    });
    expect((await rejecting.client.postScoreHist({ dataList: [scoreHist] })).status).toBe("SUCCESS");
    await new Promise((r) => setTimeout(r, 0));
    expect(warns.map((w) => w.error.message)).toEqual(
      expect.arrayContaining(["emit boom", "emit rejected"])
    );
  });

  it("emit 이 끝나지 않아도 호출은 기다리지 않는다", async () => {
    const { client } = makeHist([{ statusCode: 200, body: { status: "SUCCESS" } }], {
      middleware: [withTraceEvents({ emit: () => new Promise<void>(() => undefined) })],
    });
    expect((await client.postScoreHist({ dataList: [scoreHist] })).status).toBe("SUCCESS");
  });

  it("이벤트와 미들웨어 컨텍스트에 개인정보와 apiKey 가 없다", async () => {
    const { events, emit } = collectEvents();
    const contexts: unknown[] = [];
    const spy: EmonMiddleware = {
      call: async (c, next) => { contexts.push(c, await next()); },
      attempt: async (c, next) => { contexts.push(c, await next()); },
    };
    const middleware = [spy, withTraceEvents({ emit })];

    const o = createFakeFetch([{ statusCode: 200, body: { status: "FAIL", code: "IE001", msg: "bad" } }]);
    await new EmonOtpClient({ environment: "production", fetch: o.fetch, middleware }).verifyOtp(otpInput).catch(() => undefined);
    const h = makeHist([{ statusCode: 200, body: {} }], { middleware });
    await h.client.postUserHist({ dataList: [{ agentPk: "a", seq: 1, userAgentPk: "u", userName: "FAKE-NAME", changeState: "I", regDate: "x" }] });

    const seen = JSON.stringify([events, contexts]);
    for (const secret of ["FAKE-NAME", "01099998888", "OTPVALUE9", "test-key"]) {
      expect(seen).not.toContain(secret);
    }
    // 마스킹된 입력은 들어 있다 (필드 이름은 남고 값만 가려진다)
    expect(seen).toContain("***SensitiveInformation***");
    // 요청과 헤더 자체가 컨텍스트에 없다
    for (const c of contexts as object[]) {
      expect(Object.keys(c)).not.toEqual(expect.arrayContaining(["request", "headers", "body", "response"]));
    }
  });

  it("traceId 를 emon 요청 헤더에 싣지 않는다", async () => {
    const { emit } = collectEvents();
    const { client, requests } = makeHist([{ statusCode: 200, body: {} }], {
      middleware: [withTraceEvents({ emit, getTraceId: () => "trace-secret-id" })],
    });
    await client.postScoreHist({ dataList: [scoreHist] });
    expect(Object.keys(requests[0].headers).sort()).toEqual(["X-TQIAPI-HEADER", "X-TQIAPI-USER", "accept", "content-type"]);
    expect(JSON.stringify(requests[0])).not.toContain("trace-secret-id");
  });
});
