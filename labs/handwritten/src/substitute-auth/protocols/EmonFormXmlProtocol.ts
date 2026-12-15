import { HttpBindingProtocol } from "@smithy/core/protocols";
import { NormalizedSchema, type TypeRegistry } from "@smithy/core/schema";
import type {
  EndpointBearer,
  HandlerExecutionContext,
  HttpRequest as IHttpRequest,
  HttpResponse as IHttpResponse,
  MetadataBearer,
  OperationSchema,
  ResponseMetadata,
  SerdeFunctions,
  ShapeDeserializer,
  ShapeSerializer,
  StaticErrorSchema,
} from "@smithy/types";

import { FormShapeSerializer } from "../../shared/FormShapeSerializer.js";
import { XmlCodec, XmlShapeDeserializer } from "./XmlShapeDeserializer.js";

/** RetVal 값. 101 성공, 102 거절. */
const RET_VAL_SUCCESS = "101";

/**
 * emon 대체인증 결과 전송(pSubOtpLog.jsp)용 프로토콜: 요청은 form-urlencoded, 응답은 XML.
 *
 * 판정:
 *  - HTTP >= 300: 부모 예외(EmonSubstituteAuthServiceException). 5xx 는 server, 4xx 는 client.
 *  - HTTP 200 + RetVal 101: 성공.
 *  - HTTP 200 + RetVal 102: 모델링된 SubstituteAuthRejectedException (에러 스키마의 `retVals` 트레이트로 조회).
 *  - HTTP 200 + RetVal 없음/알 수 없는 값/XML 아님: 부모 예외 (server).
 * 응답 본문 원문은 개인정보가 섞일 수 있어 예외 메시지에 싣지 않는다.
 */
export class EmonFormXmlProtocol extends HttpBindingProtocol {
  private readonly codec = new XmlCodec();
  protected serializer: ShapeSerializer<string | Uint8Array> = new FormShapeSerializer();
  protected deserializer: ShapeDeserializer<string | Uint8Array> = new XmlShapeDeserializer();

  public constructor(options: { defaultNamespace: string; errorTypeRegistries?: TypeRegistry[] }) {
    super(options);
  }

  public getShapeId(): string {
    return "kr.or.hrdkorea.emon#emonFormXml";
  }

  public getPayloadCodec(): XmlCodec {
    return this.codec;
  }

  protected getDefaultContentType(): string {
    return "application/x-www-form-urlencoded";
  }

  public async serializeRequest<Input extends object>(
    operationSchema: OperationSchema,
    input: Input,
    context: HandlerExecutionContext & SerdeFunctions & EndpointBearer
  ): Promise<IHttpRequest> {
    const request = await super.serializeRequest(operationSchema, input, context);
    request.headers["content-type"] = this.getDefaultContentType();
    request.headers["accept"] = "application/xml, text/xml, */*";
    return request;
  }

  public async deserializeResponse<Output extends MetadataBearer>(
    operationSchema: OperationSchema,
    context: HandlerExecutionContext & SerdeFunctions,
    response: IHttpResponse
  ): Promise<Output> {
    if (response.statusCode >= 300) {
      await this.handleError(operationSchema, context, response, {}, this.deserializeMetadata(response));
      throw new Error("EmonFormXmlProtocol: handleError 가 예외를 던지지 않았습니다.");
    }
    const output = await super.deserializeResponse<Output & { retVal?: string }>(operationSchema, context, response);
    if (output.retVal !== RET_VAL_SUCCESS) {
      await this.handleError(operationSchema, context, response, { retVal: output.retVal }, output.$metadata);
    }
    return output;
  }

  protected async handleError(
    operationSchema: OperationSchema,
    context: HandlerExecutionContext & SerdeFunctions,
    response: IHttpResponse,
    dataObject: any,
    metadata: ResponseMetadata
  ): Promise<never> {
    void operationSchema;
    void context;
    const registry = this.compositeErrorRegistry;
    const status = response.statusCode;
    const retVal: string | undefined = typeof dataObject?.retVal === "string" ? dataObject.retVal : undefined;

    const modeled =
      status >= 300 || retVal === undefined
        ? undefined
        : (registry.find(
            (schema) =>
              Array.isArray(schema) &&
              schema[0] === -3 &&
              ((schema[3] as { retVals?: string[] })?.retVals ?? []).includes(retVal)
          ) as StaticErrorSchema | undefined);
    const errorSchema = modeled ?? registry.getBaseException();
    const fallbackFault = status >= 400 && status < 500 ? "client" : "server";
    const message = status >= 300 ? `emon substitute-auth HTTP ${status}` : `Emon RetVal ${retVal ?? "missing"}`;

    if (!errorSchema) {
      throw Object.assign(new Error(message), { $metadata: metadata, $fault: fallbackFault });
    }
    const ErrorCtor = registry.getErrorCtor(errorSchema);
    const ns = NormalizedSchema.of(errorSchema);
    const $fault = (ns.getMergedTraits().error as "client" | "server" | undefined) ?? fallbackFault;
    const output: Record<string, unknown> = {};
    if (retVal !== undefined) {
      output.retVal = retVal;
    }
    const exception = new ErrorCtor({ name: errorSchema[2], $fault, $metadata: metadata, message, ...output });
    // $retryable 은 설정하지 않는다.
    throw Object.assign(exception, { $fault }, output);
  }
}
