import type { EmonFetch } from "../src-fetch/shared/types.js";

export interface FakeReply {
  statusCode: number;
  body?: unknown; // object면 JSON, string이면 그대로
}

export interface RecordedRequest {
  url: string;
  method?: string;
  headers: Record<string, string>;
  body: string;
}

/**
 * 네트워크를 타지 않는 가짜 fetch. 호출된 요청을 기록하고 준비된 응답을 순서대로 돌려준다.
 * 마지막 응답은 소진 후에도 반복된다.
 */
export const createFakeFetch = (replies: FakeReply[]) => {
  const requests: RecordedRequest[] = [];
  const fakeFetch: EmonFetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method,
      headers: init?.headers as Record<string, string>,
      body: String(init?.body ?? ""),
    });
    const reply = replies[Math.min(requests.length - 1, replies.length - 1)];
    const text = reply.body === undefined ? "" : typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
    return new Response(text, { status: reply.statusCode });
  };
  return { fetch: fakeFetch, requests };
};
