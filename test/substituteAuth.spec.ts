import { describe, expect, it } from "vitest";

import {
  EmonSubstituteAuth,
  EmonSubstituteAuthClient,
  EmonSubstituteAuthServiceException,
  PostSubstituteAuthCommand,
  SubstituteAuthRejectedException,
} from "../src/substitute-auth/index.js";
import { createFakeHandler, type FakeReply } from "./fakeHandler.js";

const endpoint = "https://emon-sub.example.test/EAIServer/SOURCE/ExConn/LMS";

// 가짜 값만 사용한다. authResultCode 는 실제로는 본인확인 DI(개인정보)가 들어가는 자리다.
const FAKE_DI = "FAKE-DI-VALUE-0000";
const input = {
  agentId: "test-agent",
  userId: "user-1",
  courseAgentPk: "course-1",
  classAgentPk: "class-1",
  classTime: "01",
  evalCd: "51",
  evalType: "attend",
  authResult: "T",
  authResultCode: FAKE_DI,
  transactionId: "receipt-1",
  transactionDate: "260101000000",
};

const xml = (retValXml: string) => `<?xml version="1.0" encoding="UTF-8"?><Result>${retValXml}</Result>`;
const text101 = xml("<RetVal>101</RetVal>");
const cdata101 = xml("<RetVal><![CDATA[101]]></RetVal>");

const makeClient = (replies: FakeReply[], extra: Record<string, unknown> = {}) => {
  const { handler, requests } = createFakeHandler(replies);
  const client = new EmonSubstituteAuthClient({
    endpoint,
    environment: "production",
    requestHandler: handler,
    ...extra,
  });
  return { client, requests };
};

describe("EmonSubstituteAuthClient", () => {
  it("endpoint 를 주지 않으면 SDK 기본 호스트/경로로 나가고, 덮어쓰면 덮어쓴 값을 쓴다", async () => {
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: text101 }]);
    const client = new EmonSubstituteAuthClient({ environment: "production", requestHandler: handler });
    await client.send(new PostSubstituteAuthCommand(input));
    expect(`${requests[0].protocol}//${requests[0].hostname}${requests[0].path}`).toBe(
      "https://emon.hrdkorea.or.kr/EAIServer/SOURCE/ExConn/LMS/pSubOtpLog.jsp"
    );

    const { client: c2, requests: r2 } = makeClient([{ statusCode: 200, body: text101 }]);
    await c2.send(new PostSubstituteAuthCommand(input));
    expect(`${r2[0].hostname}${r2[0].path}`).toBe("emon-sub.example.test/EAIServer/SOURCE/ExConn/LMS/pSubOtpLog.jsp");
  });

  it("environment 누락은 실패, test 에 handler/endpoint 가 없으면 throw, 있으면 통과", () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: text101 }]);
    expect(() => new EmonSubstituteAuthClient({ requestHandler: handler } as any)).toThrow(/environment/);
    expect(() => new EmonSubstituteAuthClient({ environment: "test" })).toThrow(/test/);
    expect(() => new EmonSubstituteAuthClient({ environment: "test", requestHandler: handler })).not.toThrow();
    expect(() => new EmonSubstituteAuthClient({ environment: "test", endpoint })).not.toThrow();
  });

  it("form 바디를 wire 이름으로, RFC3986 인코딩으로 직렬화한다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: text101 }]);
    await client.send(new PostSubstituteAuthCommand({ ...input, transactionId: "a b&c=d" }));
    const req = requests[0];
    expect(req.method).toBe("POST");
    expect(req.headers["content-type"]).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(String(req.body));
    expect([...params.keys()].sort()).toEqual(
      ["AGTID", "USRID", "COURSE_AGENT_PK", "CLASS_AGENT_PK", "CLASS_TME", "EVAL_CD", "EVAL_TYPE", "m_Ret", "m_retCD", "m_trnID", "m_trnDT"].sort()
    );
    expect(params.get("m_Ret")).toBe("T");
    expect(params.get("m_retCD")).toBe(FAKE_DI);
    expect(params.get("m_trnID")).toBe("a b&c=d");
    expect(String(req.body)).toContain("m_trnID=a%20b%26c%3Dd");
    expect(Object.keys(req.headers).filter((h) => h.startsWith("amz-"))).toEqual([]);
  });

  it.each([
    ["텍스트", text101],
    ["CDATA", cdata101],
  ])("RetVal 101(%s)은 성공이고 출력은 { retVal: '101' } 이다", async (_label, body) => {
    const { client } = makeClient([{ statusCode: 200, body }]);
    const out = await client.send(new PostSubstituteAuthCommand(input));
    expect(out.retVal).toBe("101");
    expect(out.$metadata.httpStatusCode).toBe(200);
  });

  it("집계 클라이언트 client.postSubstituteAuth() 가 동작한다", async () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: text101 }]);
    const client = new EmonSubstituteAuth({ endpoint, environment: "production", requestHandler: handler });
    expect((await client.postSubstituteAuth(input)).retVal).toBe("101");
  });

  it.each([
    ["텍스트", xml("<RetVal>102</RetVal>")],
    ["CDATA", xml("<RetVal><![CDATA[102]]></RetVal>")],
  ])("RetVal 102(%s)는 SubstituteAuthRejectedException 으로 던진다", async (_label, body) => {
    const { client, requests } = makeClient([{ statusCode: 200, body }]);
    const err = await client.send(new PostSubstituteAuthCommand(input)).catch((e) => e);
    expect(err).toBeInstanceOf(SubstituteAuthRejectedException);
    expect(err).toBeInstanceOf(EmonSubstituteAuthServiceException);
    expect(err.$fault).toBe("client");
    expect(err.$metadata.httpStatusCode).toBe(200);
    expect(err.retVal).toBe("102");
    expect(err.message).toBe("Emon RetVal 102");
    expect(err.$retryable).toBeUndefined();
    expect(requests).toHaveLength(1);
  });

  it.each([
    ["RetVal 없음", { statusCode: 200, body: xml("") }, "Emon RetVal missing"],
    ["알 수 없는 RetVal", { statusCode: 200, body: xml("<RetVal>999</RetVal>") }, "Emon RetVal 999"],
    ["XML 이 아닌 응답", { statusCode: 200, body: "<html><body>oops" }, "Emon RetVal missing"],
    ["빈 본문", { statusCode: 200, body: "" }, "Emon RetVal missing"],
  ] as [string, FakeReply, string][])("%s 는 서비스 기본 예외(server)로 던진다", async (_label, reply, message) => {
    const { client } = makeClient([reply]);
    const err = await client.send(new PostSubstituteAuthCommand(input)).catch((e) => e);
    expect(err).toBeInstanceOf(EmonSubstituteAuthServiceException);
    expect(err).not.toBeInstanceOf(SubstituteAuthRejectedException);
    expect(err.$fault).toBe("server");
    expect(err.message).toBe(message);
  });

  it("5xx 는 서비스 기본 예외(server)이고, 기본 설정에서는 1번만 호출한다", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: "<html>down</html>" }]);
    const err = await client.send(new PostSubstituteAuthCommand(input)).catch((e) => e);
    expect(requests).toHaveLength(1);
    expect(err).toBeInstanceOf(EmonSubstituteAuthServiceException);
    expect(err.$fault).toBe("server");
    expect(err.$metadata.httpStatusCode).toBe(503);
    expect(err.$metadata.attempts).toBe(1);
  });

  it("maxAttempts 를 3 으로 올리면 5xx 에서 3번 호출한다", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: "" }], { maxAttempts: 3 });
    const err = await client.send(new PostSubstituteAuthCommand(input)).catch((e) => e);
    expect(requests).toHaveLength(3);
    expect(err.$metadata.attempts).toBe(3);
  });

  it("m_retCD(DI)는 logger 에 입력이 찍힐 때 가려진다", async () => {
    const infos: unknown[] = [];
    const errors: unknown[] = [];
    const logger = { debug() {}, info: (o: unknown) => infos.push(o), warn() {}, error: (o: unknown) => errors.push(o) };
    const { client } = makeClient([{ statusCode: 200, body: text101 }], { logger });
    await client.send(new PostSubstituteAuthCommand(input));
    expect(JSON.stringify(infos)).not.toContain(FAKE_DI);
    expect((infos[0] as any).input.authResultCode).toBe("***SensitiveInformation***");
    expect((infos[0] as any).input.userId).toBe("user-1");

    const failing = makeClient([{ statusCode: 200, body: xml("<RetVal>102</RetVal>") }], { logger });
    await failing.client.send(new PostSubstituteAuthCommand(input)).catch(() => undefined);
    expect(errors).toHaveLength(1);
    expect(JSON.stringify(errors)).not.toContain(FAKE_DI);
  });
});
