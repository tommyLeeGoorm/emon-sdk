import { describe, expect, it } from "vitest";

import {
  EmonOtpClient,
  EmonOtpServiceException,
  InvalidOtpException,
  OtpAttemptLimitExceededException,
} from "../src-fetch/otp/index.js";
import { createFakeFetch, type FakeReply } from "./fakeFetch.js";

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
  const { fetch, requests } = createFakeFetch(replies);
  const client = new EmonOtpClient({ endpoint, environment: "production", fetch, ...extra });
  return { client, requests };
};

describe("EmonOtpClient", () => {
  it("요청을 form-urlencoded 로 직렬화한다 (wire 이름 매핑, RFC3986 인코딩)", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "SUCCESS", code: "200", msg: "ok" } }]);
    await client.verifyOtp({ ...input, userName: "A B&C" });

    const req = requests[0];
    expect(req.method).toBe("POST");
    expect(req.url).toBe("https://emonotp.example.test/api/v2/otp_accredit");
    expect(req.headers["content-type"]).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(req.body);
    expect(params.get("USER_NM")).toBe("A B&C");
    expect(params.get("USER_TEL")).toBe("01000000000");
    expect(params.get("OTPNO")).toBe("000000");
    expect(params.get("AGTID")).toBe("test-agent");
    expect(params.get("CLASS_TME")).toBe("1");
    expect([...params.keys()]).toHaveLength(13);
    expect(req.body).toContain("USER_NM=A%20B%26C"); // qs.stringify 와 같은 %20
  });

  it("SUCCESS 응답을 파싱한다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: { status: "SUCCESS", code: "200", msg: "인증에 성공하였습니다." } }]);
    const out = await client.verifyOtp(input);
    expect(out.status).toBe("SUCCESS");
    expect(out.code).toBe("200");
    expect(out.msg).toBe("인증에 성공하였습니다.");
    expect(out.$metadata.httpStatusCode).toBe(200);
  });

  it("HTTP 200 + FAIL + AP009 는 OtpAttemptLimitExceededException 으로 던진다", async () => {
    const { client, requests } = makeClient([{ statusCode: 200, body: { status: "FAIL", code: "AP009", msg: "5회 초과" } }]);
    const err = await client.verifyOtp(input).catch((e) => e);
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
    const err = await client.verifyOtp(input).catch((e) => e);
    expect(err).toBeInstanceOf(InvalidOtpException);
    expect(err.$fault).toBe("client");
    expect(err.code).toBe(code);
  });

  it("목록에 없는 FAIL 코드는 부모 EmonOtpServiceException 으로 던진다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: { status: "FAIL", code: "XX999", msg: "?" } }]);
    const err = await client.verifyOtp(input).catch((e) => e);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err).not.toBeInstanceOf(InvalidOtpException);
    expect(err.code).toBe("XX999");
    expect(err.$fault).toBe("client");
  });

  it("5xx 여도 1번만 호출한다 (재시도 금지)", async () => {
    const { client, requests } = makeClient([{ statusCode: 503, body: { msg: "unavailable" } }]);
    const err = await client.verifyOtp(input).catch((e) => e);
    expect(requests).toHaveLength(1);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err.$fault).toBe("server");
    expect(err.$metadata.httpStatusCode).toBe(503);
    expect(err.$metadata.attempts).toBe(1);
  });

  it("재시도를 켜려는 설정은 생성 시점에 거부한다", () => {
    const { fetch } = createFakeFetch([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", fetch, maxAttempts: 3 as any })).toThrow(/maxAttempts/);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", fetch, retryBackoff: (() => 0) as any })).toThrow(/retryBackoff/);
    expect(() => new EmonOtpClient({ endpoint, environment: "production", fetch, maxAttempts: 1 })).not.toThrow();
  });

  it("endpoint 를 주지 않으면 SDK 기본 호스트/경로로 나가고, 덮어쓰면 덮어쓴 값을 쓴다", async () => {
    const { fetch, requests } = createFakeFetch([{ statusCode: 200, body: { status: "SUCCESS" } }]);
    const client = new EmonOtpClient({ environment: "production", fetch });
    await client.verifyOtp(input);
    expect(requests[0].url).toBe("https://emonotp.hrdkorea.or.kr/api/v2/otp_accredit");
    const { client: c2, requests: r2 } = makeClient([{ statusCode: 200, body: { status: "SUCCESS" } }]);
    await c2.verifyOtp(input);
    expect(new URL(r2[0].url).hostname).toBe("emonotp.example.test");
  });

  it("environment 누락/오류는 생성 시 실패한다", () => {
    const { fetch } = createFakeFetch([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ fetch } as any)).toThrow(/environment/);
    expect(() => new EmonOtpClient({ environment: "dev", fetch } as any)).toThrow(/environment/);
  });

  it("environment=test 에 fetch 도 endpoint 덮어쓰기도 없으면 생성자에서 throw 한다 (기본 URL 이 운영이므로)", () => {
    expect(() => new EmonOtpClient({ environment: "test" })).toThrow(/test/);
    // B의 "옵션 객체만 준 requestHandler" 에 해당하는 경우는 D에 없다: fetch 는 함수이거나 아예 없다.
    expect(() => new EmonOtpClient({ environment: "test", endpoint: "" })).toThrow(/test/);
  });

  it("environment=test 에 가짜 fetch 또는 endpoint 덮어쓰기가 있으면 통과한다", () => {
    const { fetch } = createFakeFetch([{ statusCode: 200, body: {} }]);
    expect(() => new EmonOtpClient({ environment: "test", fetch })).not.toThrow();
    expect(() => new EmonOtpClient({ environment: "test", endpoint })).not.toThrow();
  });
});

describe("EmonOtpClient (D 전용 확인)", () => {
  it("JSON 이 아닌 200 응답은 서비스 예외(server)로 던진다", async () => {
    const { client } = makeClient([{ statusCode: 200, body: "<html>oops" }]);
    const err = await client.verifyOtp(input).catch((e) => e);
    expect(err).toBeInstanceOf(EmonOtpServiceException);
    expect(err.$fault).toBe("server");
  });

  it("logger 에는 userName / userTel / otpNo 가 가려진다", async () => {
    const infos: unknown[] = [];
    const { client } = makeClient([{ statusCode: 200, body: { status: "SUCCESS" } }], { logger: { info: (o: unknown) => infos.push(o) } });
    await client.verifyOtp(input);
    const logged = (infos[0] as any).input;
    expect([logged.userName, logged.userTel, logged.otpNo]).toEqual(Array(3).fill("***SensitiveInformation***"));
    expect(logged.agentId).toBe("test-agent");
  });
});
