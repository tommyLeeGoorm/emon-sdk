import {
  HttpBindingProtocol,
  HttpInterceptingShapeDeserializer,
  HttpInterceptingShapeSerializer,
  JsonCodec2,
  type JsonShapeDeserializer2,
} from "@smithy/core/protocols";
import { NormalizedSchema, type TypeRegistry } from "@smithy/core/schema";
import type {
  CodecSettings,
  EndpointBearer,
  HandlerExecutionContext,
  HttpRequest as IHttpRequest,
  HttpResponse as IHttpResponse,
  MetadataBearer,
  OperationSchema,
  ResponseMetadata,
  SerdeFunctions,
  StaticErrorSchema,
} from "@smithy/types";

import { readJsonErrorBody } from "../../shared/errorBody.js";

/**
 * emon hist API(JSON 본문, 경로/메서드는 http 트레이트)용 프로토콜.
 *
 * 표준 프로토콜(restJson1 등)과 다른 점:
 *  1. 에러 식별자가 응답에 없다. (`__type` 도, `x-amzn-errortype` 헤더도 없음)
 *     -> 에러 스키마의 `httpError` 트레이트(HTTP 상태코드)로 조회한다.
 *  2. 에러 바디의 메시지 필드가 `msg` 다. -> 스키마 member 의 `jsonName` 트레이트로 매핑.
 *  3. 게이트웨이가 JSON 이 아닌 본문(HTML 등)을 5xx 로 돌려줄 수 있다. -> 파싱 실패를 삼키고 서비스 예외로 바꿔 던진다.
 *
 * AWS 쪽 AwsRestJsonProtocol 과 같은 뼈대(HttpBindingProtocol + JsonCodec + HttpIntercepting*)를 따랐다.
 */
export class EmonJsonProtocol extends HttpBindingProtocol {
  private readonly codec: JsonCodec2;
  protected serializer: HttpInterceptingShapeSerializer<any>;
  protected deserializer: HttpInterceptingShapeDeserializer<any>;

  public constructor(options: { defaultNamespace: string; errorTypeRegistries?: TypeRegistry[] }) {
    super(options);
    const settings: CodecSettings & { jsonName: boolean } = {
      timestampFormat: { useTrait: true, default: 7 },
      httpBindings: true,
      jsonName: true,
    };
    this.codec = new JsonCodec2(settings);
    this.serializer = new HttpInterceptingShapeSerializer(this.codec.createSerializer(), settings);
    this.deserializer = new HttpInterceptingShapeDeserializer(this.codec.createDeserializer(), settings);
  }

  public getShapeId(): string {
    return "kr.or.hrdkorea.emon#emonJson";
  }

  public getPayloadCodec(): JsonCodec2 {
    return this.codec;
  }

  protected getDefaultContentType(): string {
    return "application/json";
  }

  public async serializeRequest<Input extends object>(
    operationSchema: OperationSchema,
    input: Input,
    context: HandlerExecutionContext & SerdeFunctions & EndpointBearer
  ): Promise<IHttpRequest> {
    const request = await super.serializeRequest(operationSchema, input, context);
    request.headers["content-type"] = this.getDefaultContentType();
    request.headers["accept"] = this.getDefaultContentType();
    if (request.body == null) {
      request.body = "{}";
    }
    return request;
  }

  public async deserializeResponse<Output extends MetadataBearer>(
    operationSchema: OperationSchema,
    context: HandlerExecutionContext & SerdeFunctions,
    response: IHttpResponse
  ): Promise<Output> {
    if (response.statusCode >= 300) {
      // 부모의 에러 분기는 본문 JSON 파싱 실패 시 SyntaxError 를 그대로 던진다(= 서비스 예외가 아님). 그래서 에러 분기만 직접 처리한다.
      const dataObject = await readJsonErrorBody(context, response);
      await this.handleError(operationSchema, context, response, dataObject, this.deserializeMetadata(response));
      throw new Error("EmonJsonProtocol: handleError 가 예외를 던지지 않았습니다.");
    }
    return super.deserializeResponse<Output>(operationSchema, context, response);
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
    const status = response.statusCode;
    const registry = this.compositeErrorRegistry;

    const modeled = registry.find(
      (schema) => Array.isArray(schema) && schema[0] === -3 && (schema[3] as { httpError?: number })?.httpError === status
    ) as StaticErrorSchema | undefined;
    const errorSchema = modeled ?? registry.getBaseException();

    const message = dataObject?.msg ?? dataObject?.message ?? `emon HTTP ${status}`;
    const fallbackFault = status >= 500 ? "server" : "client";

    if (!errorSchema) {
      throw Object.assign(new Error(message), { $metadata: metadata, $fault: fallbackFault });
    }

    const ErrorCtor = registry.getErrorCtor(errorSchema);
    const ns = NormalizedSchema.of(errorSchema);
    const $fault = (ns.getMergedTraits().error as "client" | "server" | undefined) ?? fallbackFault;
    const exception = new ErrorCtor({ name: errorSchema[2], $fault, $metadata: metadata, message });

    // 모델링된 에러 멤버를 채운다 (message 멤버는 jsonName=msg 로 위에서 이미 반영되지만 다른 멤버가 생길 때를 대비한 일반 경로).
    const output: Record<string, unknown> = {};
    // 공개 타입($ShapeDeserializer)에는 readObject 가 없어 구현 클래스로 단언한다.
    const errorDeserializer = this.codec.createDeserializer() as JsonShapeDeserializer2;
    for (const [name, member] of ns.structIterator()) {
      const wireName = member.getMergedTraits().jsonName ?? name;
      if (dataObject?.[wireName] != null) {
        output[name] = errorDeserializer.readObject(member, dataObject[wireName]);
      }
    }
    throw Object.assign(exception, { $fault }, output);
  }
}
