import { Readable } from "node:stream";

import { HttpResponse, type HttpRequest } from "@smithy/core/protocols";

export interface FakeReply {
  statusCode: number;
  body?: unknown; // object 면 JSON, string 이면 그대로
  headers?: Record<string, string>;
}

/**
 * 네트워크를 타지 않는 가짜 requestHandler. 호출된 요청을 기록하고 준비된 응답을 순서대로 돌려준다.
 * 마지막 응답은 소진 후에도 반복된다. 실제 NodeHttpHandler 처럼 본문은 Readable 스트림으로 준다.
 */
export const createFakeHandler = (replies: FakeReply[]) => {
  const requests: HttpRequest[] = [];
  const handler = {
    metadata: { handlerProtocol: "http/1.1" },
    async handle(request: HttpRequest) {
      requests.push(request);
      const reply = replies[Math.min(requests.length - 1, replies.length - 1)];
      const text =
        reply.body === undefined ? "" : typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
      return {
        response: new HttpResponse({
          statusCode: reply.statusCode,
          headers: reply.headers ?? {},
          body: Readable.from([Buffer.from(text, "utf8")]),
        }),
      };
    },
    updateHttpClientConfig() {},
    httpHandlerConfigs: () => ({}),
    destroy() {},
  };
  return { handler, requests };
};
