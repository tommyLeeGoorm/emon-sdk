import { describe, expect, it } from "vitest";

import {
  EmonOtp,
  EmonOtpClient,
  EmonOtpServiceException,
  InvalidOtpException,
  OtpAttemptLimitExceededException,
  VerifyOtpCommand,
} from "../src/otp/index.js";
import { createFakeHandler, type FakeReply } from "./fakeHandler.js";

const endpoint = "https://emonotp.example.test/api/v2";

// 가짜 값만 사용한다 (실제 이름/전화번호/인증번호 아님).
const input = {
  userName: "TEST USER",
  userTel: "01000000000",
  otpNo: "000000",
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

const makeClient = (replies: FakeReply[], extra: Record<string, unknown> = {}) => {
  const { handler, requests } = createFakeHandler(replies);
  const client = new EmonOtpClient({ endpoint, environment: "production", requestHandler: handler, ...extra });
  return { client, requests };
};

describe("EmonOtpClient", () => {
  it("요청을 form-urlencoded 로 직렬화한다 (wire 이름 매핑, RFC3986 인코딩)", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "SUCCESS", code: "200", msg: "ok" } }]);
    await client.send(new VerifyOtpCommand({ ...input, userName: "A B&C" }));

    const req = requests[0];
    expect(req.method).toBe("POST");
    expect(`${req.protocol}//${req.hostname}${req.path}`).toBe("https://emonotp.example.test/api/v2/otp_accredit");
    expect(req.headers["content-type"]).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(String(req.body));
    expect(params.get("USER_NM")).toBe("A B&C");
    expect(params.get("USER_TEL")).toBe("01000000000");
    expect(params.get("OTPNO")).toBe("000000");
    expect(params.get("AGTID")).toBe("test-agent");
    expect(params.get("CLASS_TME")).toBe("1");
    expect([...params.keys()]).toHaveLength(13);
    expect(String(req.body)).toContain("USER_NM=A%20B%26C"); // qs.stringify 와 같은 %20
  });

  it("SUCCESS 응답을 파싱한다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: { status: "SUCCESS", code: "200", msg: "인증에 성공하였습니다." } }]);
    const out = await client.send(new VerifyOtpCommand(input));
    expect(out.status).toBe("SUCCESS");
    expect(out.code).toBe("200");
    expect(out.msg).toBe("인증에 성공하였습니다.");
    expect(out.$metadata.httpStatusCode).toBe(200);
  });

  it("집계 클라이언트 client.verifyOtp() 가 동작한다", async () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: { status: "SUCCESS", msg: "ok" } }]);
    const client = new EmonOtp({ endpoint, environment: "production", requestHandler: handler });
    expect((await client.verifyOtp(input)).status).toBe("SUCCESS");
  });

  it("HTTP 200 + FAIL + AP009 는 OtpAttemptLimitExceededException 으로 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "FAIL", code: "AP009", msg: "5회 초과" } }]);
    const err = await client.send(new VerifyOtpCommand(input)).catch((e) => e);
    expect(err).toBeInstanceOf(OtpAttemptLimitExceededException);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err.$fault).toBe("client");
    expect(err.$metadata.httpStatusCode).toBe(200);
    expect(err.code).toBe("AP009");
    expect(err.message).toBe("5회 초과");
    expect(err.$retryable).toBeUndefined();
    expect(requests).toHaveLength(1);
  });

  it.each(["IE001", "CE001", "CE002", "CE003"])("FAIL + %s 는 InvalidOtpException 으로 던진다", async (code) => {
    const { client } = makeClient([{ statusCode: 200, body: { status: "FAIL", code, msg: "fail" } }]);
    const err = await client.send(new VerifyOtpCommand(input)).catch((e) => e);
    expect(err).toBeInstanceOf(InvalidOtpException);
    expect(err.$fault).toBe("client");
    expect(err.code).toBe(code);
  });

  it("목록에 없는 FAIL 코드는 부모 EmonOtpServiceException 으로 던진다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: { status: "FAIL", code: "XX999", msg: "?" } }]);
    const err = await client.send(new VerifyOtpCommand(input)).catch((e) => e);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err).not.toBeInstanceOf(InvalidOtpException);
    expect(err.code).toBe("XX999");
    expect(err.$fault).toBe("client");
  });

  it("5xx 여도 1번만 호출한다 (재시도 금지)", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: { msg: "unavailable" } }]);
    const err = await client.send(new VerifyOtpCommand(input)).catch((e) => e);
    expect(requests).toHaveLength(1);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err.$fault).toBe("server");
    expect(err.$metadata.httpStatusCode).toBe(503);
    expect(err.$metadata.attempts).toBe(1);
  });

  it("재시도를 켜려는 설정은 생성 시점에 거부한다", () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", requestHandler: handler, maxAttempts: 3 as any })).toThrow(/maxAttempts/);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", requestHandler: handler, retryStrategy: {} as any })).toThrow(/retryStrategy/);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", requestHandler: handler, maxAttempts: 1 })).not.toThrow();
  });

  it("endpoint 를 주지 않으면 SDK 기본 호스트/경로로 나가고, 덮어쓰면 덮어쓴 값을 쓴다", async () => {
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: { status: "SUCCESS" } }]);
    const client = new EmonOtpClient({ environment: "production", requestHandler: handler });
    await client.send(new VerifyOtpCommand(input));
    expect(`${requests[0].protocol}//${requests[0].hostname}${requests[0].path}`).toBe(
      "https://emonotp.hrdkorea.or.kr/api/v2/otp_accredit"
    );
    const { client: c2, requests: r2 } = makeClient([{ statusCode: 200, body: { status: "SUCCESS" } }]);
    await c2.send(new VerifyOtpCommand(input));
    expect(r2[0].hostname).toBe("emonotp.example.test");
  });

  it("environment 누락/오류는 생성 시 실패한다", () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ requestHandler: handler } as any)).toThrow(/environment/);
    expect(() => new EmonOtpClient({ environment: "dev", requestHandler: handler } as any)).toThrow(/environment/);
  });

  it("environment=test 에 handler 도 endpoint 덮어쓰기도 없으면 생성자에서 throw 한다 (기본 URL 이 운영이므로)", () => {
    expect(() => new EmonOtpClient({ environment: "test" })).toThrow(/test/);
    // 옵션 객체만 준 requestHandler 는 실제 네트워크를 타므로 인정하지 않는다
    expect(() => new EmonOtpClient({ environment: "test", requestHandler: { requestTimeout: 1000 } })).toThrow(/test/);
  });

  it("environment=test 에 가짜 handler 또는 endpoint 덮어쓰기가 있으면 통과한다", () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ environment: "test", requestHandler: handler })).not.toThrow();
    expect(() => new EmonOtpClient({ environment: "test", endpoint })).not.toThrow();
  });
});
