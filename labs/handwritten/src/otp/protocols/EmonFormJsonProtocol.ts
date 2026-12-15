import {
  HttpBindingProtocol,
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
  ShapeDeserializer,
  ShapeSerializer,
  StaticErrorSchema,
} from "@smithy/types";

import { readJsonErrorBody } from "../../shared/errorBody.js";
import { FormShapeSerializer } from "../../shared/FormShapeSerializer.js";

/**
 * emon OTP API용 프로토콜: 요청은 form-urlencoded, 응답은 JSON.
 *
 * 구조: HttpBindingProtocol(경로/메서드는 http 트레이트) + 요청 본문 직렬화기만 FormShapeSerializer 로 교체.
 *
 * 에러 규칙:
 *  1. HTTP >= 300: 상태코드에 따라 부모(EmonOtpServiceException) 로 던진다 (5xx 는 $fault server).
 *  2. HTTP 200 이어도 바디 status === 'FAIL' 이면 실패다. `code` 를 에러 스키마의 `otpCodes` 트레이트로 조회해
 *     모델링된 에러로 던진다. 목록에 없는 코드는 부모 예외($fault client)로 던진다.
 */
export class EmonFormJsonProtocol extends HttpBindingProtocol {
  private readonly codec: JsonCodec2;
  protected serializer: ShapeSerializer<string | Uint8Array>;
  protected deserializer: ShapeDeserializer<string | Uint8Array>;

  public constructor(options: { defaultNamespace: string; errorTypeRegistries?: TypeRegistry[] }) {
    super(options);
    const settings: CodecSettings & { jsonName: boolean } = {
      timestampFormat: { useTrait: true, default: 7 },
      httpBindings: false,
      jsonName: true,
    };
    this.codec = new JsonCodec2(settings);
    this.serializer = new FormShapeSerializer();
    this.deserializer = this.codec.createDeserializer();
  }

  public getShapeId(): string {
    return "kr.or.hrdkorea.emon#emonFormJson";
  }

  public getPayloadCodec(): JsonCodec2 {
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
    request.headers["accept"] = "application/json";
    return request;
  }

  public async deserializeResponse<Output extends MetadataBearer>(
    operationSchema: OperationSchema,
    context: HandlerExecutionContext & SerdeFunctions,
    response: IHttpResponse
  ): Promise<Output> {
    if (response.statusCode >= 300) {
      const dataObject = await readJsonErrorBody(context, response);
      await this.handleError(operationSchema, context, response, dataObject, this.deserializeMetadata(response));
      throw new Error("EmonFormJsonProtocol: handleError 가 예외를 던지지 않았습니다.");
    }
    const output = await super.deserializeResponse<Output & { status?: string; code?: string; msg?: string }>(
      operationSchema,
      context,
      response
    );
    if (output.status === "FAIL") {
      // 200 OK 안에 실패가 들어 있는 경우. 파싱된 출력 필드를 에러 바디처럼 다룬다.
      await this.handleError(
        operationSchema,
        context,
        response,
        { status: output.status, code: output.code, msg: output.msg },
        output.$metadata
      );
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
    const code: string | undefined = typeof dataObject?.code === "string" ? dataObject.code : undefined;
    const isHttpError = response.statusCode >= 300;

    const modeled = isHttpError || code === undefined
      ? undefined
      : (registry.find(
          (schema) =>
            Array.isArray(schema) &&
            schema[0] === -3 &&
            ((schema[3] as { otpCodes?: string[] })?.otpCodes ?? []).includes(code)
        ) as StaticErrorSchema | undefined);
    const errorSchema = modeled ?? registry.getBaseException();

    const fallbackFault = response.statusCode >= 500 ? "server" : "client";
    const message: string = dataObject?.msg ?? dataObject?.message ?? `emon OTP HTTP ${response.statusCode}`;

    if (!errorSchema) {
      throw Object.assign(new Error(message), { $metadata: metadata, $fault: fallbackFault });
    }
    const ErrorCtor = registry.getErrorCtor(errorSchema);
    const ns = NormalizedSchema.of(errorSchema);
    const $fault = (ns.getMergedTraits().error as "client" | "server" | undefined) ?? fallbackFault;

    const output: Record<string, unknown> = {};
    // 공개 타입($ShapeDeserializer)에는 readObject 가 없어 구현 클래스로 단언한다.
    const errorDeserializer = this.codec.createDeserializer() as JsonShapeDeserializer2;
    for (const [name, member] of ns.structIterator()) {
      const wireName = member.getMergedTraits().jsonName ?? name;
      if (dataObject?.[wireName] != null) {
        output[name] = errorDeserializer.readObject(member, dataObject[wireName]);
      }
    }
    // 부모 예외로 떨어질 때도 어떤 코드였는지 남긴다.
    if (code !== undefined && output.code === undefined) {
      output.code = code;
    }
    const exception = new ErrorCtor({ name: errorSchema[2], $fault, $metadata: metadata, message, ...output });
    // $retryable 은 의도적으로 설정하지 않는다.
    throw Object.assign(exception, { $fault }, output);
  }
}
