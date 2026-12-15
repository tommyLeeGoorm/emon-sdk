import { collectBody } from "@smithy/core/protocols";
import type { HttpResponse as IHttpResponse, SerdeFunctions } from "@smithy/types";

/**
 * 에러 응답 본문을 JSON 객체로 읽는다. JSON 이 아니거나(HTML 게이트웨이 에러 등) 비어 있으면 {} 를 돌려준다.
 * 부모 프로토콜(HttpBindingProtocol.deserializeResponse)의 에러 분기는 파싱 실패 시 SyntaxError 를 그대로 던져
 * "서비스 예외가 아닌 에러"가 되므로, 에러 분기는 우리가 직접 처리한다.
 * 본문 원문은 개인정보가 섞일 수 있어 메시지/로그에 싣지 않는다.
 */
export const readJsonErrorBody = async (
  context: SerdeFunctions,
  response: IHttpResponse
): Promise<Record<string, any>> => {
  const bytes = await collectBody(response.body, context);
  if (bytes.byteLength === 0) {
    return {};
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed !== null && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};
