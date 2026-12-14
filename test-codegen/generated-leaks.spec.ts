import { afterEach, describe, expect, it } from "vitest";

import { EmonHistClient as GeneratedClient } from "../src-codegen/generated/EmonHistClient";
import { EmonHistClient, EmonHistEnvironmentGuardException, EmonHistServiceException, PostUserHistCommand, PostScoreHistCommand } from "../src-codegen/hist/index.js";
import { createFakeHandler } from "./fakeHandler.js";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

const credentials = { apiKey: "test-key", creditUser: "test-user" };

// 생성 결과를 그대로 쓰면 B 에서 일부러 끊은 AWS 전제가 다시 들어오는지 확인한다.
describe("생성된 클라이언트의 AWS 전제", () => {
  it("생성 그대로는 AWS_MAX_ATTEMPTS / AWS_RETRY_MODE 환경변수를 읽고, 연결 코드는 읽지 않는다", async () => {
    process.env.AWS_MAX_ATTEMPTS = "7";
    process.env.AWS_RETRY_MODE = "adaptive";
    const raw = new GeneratedClient({ endpoint: "https://emon.example.test/api/v2" });
    expect(await raw.config.maxAttempts()).toBe(7);
    expect(await (raw.config.retryMode as () => Promise<string>)()).toBe("adaptive");

    const wired = new EmonHistClient({ environment: "production", credentials });
    expect(await wired.config.maxAttempts()).toBe(3);
    expect(wired.config.retryMode).toBe("standard");
  });

  it("AWS_ENDPOINT_URL 환경변수가 있어도 연결 코드는 기본 emon URL 로 나간다", async () => {
    process.env.AWS_ENDPOINT_URL = "https://not-emon.example.test";
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: {} }]);
    const client = new EmonHistClient({ environment: "production", credentials, requestHandler: handler });
    await client.send(new PostScoreHistCommand({ dataList: [] }));
    expect(requests[0].hostname).toBe("emonapi-server.hrdkorea.or.kr");
  });

  it("요청 헤더에 AWS/SDK 전용 헤더가 없다 (user-agent, amz-*, x-amz-*)", async () => {
    const { handler, requests } = createFakeHandler([{ statusCode: 200, body: {} }]);
    const client = new EmonHistClient({ environment: "production", credentials, requestHandler: handler });
    await client.send(new PostScoreHistCommand({ dataList: [] }));
    expect(Object.keys(requests[0].headers).sort()).toEqual(
      ["X-TQIAPI-HEADER", "X-TQIAPI-USER", "accept", "content-length", "content-type"].sort()
    );
  });

  it("B 손코드의 환경 가드 예외는 부모 클래스가 달라도 생성된 EmonHistServiceException 으로 instanceof 가 통과한다 (smithy ServiceException 의 hasInstance 덕분)", async () => {
    const { handler } = createFakeHandler([{ statusCode: 200, body: {} }]);
    const client = new EmonHistClient({ environment: "test", credentials, requestHandler: handler });
    const err = await client.send(new PostUserHistCommand({ dataList: [] })).catch((e) => e);
    expect(err).toBeInstanceOf(EmonHistEnvironmentGuardException);
    expect(err).toBeInstanceOf(EmonHistServiceException);
  });
});
