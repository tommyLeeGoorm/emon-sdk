import { NormalizedSchema } from "@smithy/core/schema";
import type { Codec, Schema, SerdeFunctions, ShapeDeserializer, ShapeSerializer } from "@smithy/types";
import { XMLParser, XMLValidator } from "fast-xml-parser";

/**
 * 구조체(문자열 스칼라 멤버만)를 XML 응답에서 읽는다.
 * 루트 요소 이름은 구조체의 `xmlName` 트레이트, 멤버 요소 이름은 멤버의 `xmlName` 트레이트(없으면 멤버 이름).
 *
 * @smithy/core 에는 XML 코덱이 없다 (AWS 쪽은 @aws-sdk/xml-builder + @aws-sdk/core 의 XmlShapeDeserializer).
 * 값은 CDATA 든 텍스트든 같은 문자열로 읽힌다 (fast-xml-parser 기본 동작: CDATA 를 텍스트에 합친다).
 * 잘못된 XML 이거나 루트가 없으면 빈 객체를 돌려준다. 호출한 프로토콜이 "RetVal 없음"으로 처리한다.
 */
export class XmlShapeDeserializer implements ShapeDeserializer<string | Uint8Array> {
  private readonly parser = new XMLParser({
    ignoreAttributes: true,
    parseTagValue: false, // "101" 을 숫자 101 로 바꾸지 않는다
    trimValues: true,
  });

  public setSerdeContext(_serdeContext: SerdeFunctions): void {}

  public async read(schema: Schema, data: string | Uint8Array): Promise<Record<string, unknown>> {
    const text = typeof data === "string" ? data : new TextDecoder().decode(data);
    if (text.trim() === "" || XMLValidator.validate(text) !== true) {
      return {};
    }
    const ns = NormalizedSchema.of(schema);
    const rootName = (ns.getMergedTraits().xmlName as string | undefined) ?? ns.getName(true);
    if (!rootName) {
      return {};
    }
    const root = (this.parser.parse(text) as Record<string, unknown>)?.[rootName];
    if (root === null || typeof root !== "object") {
      return {};
    }
    const out: Record<string, unknown> = {};
    for (const [memberName, member] of ns.structIterator()) {
      const element = (root as Record<string, unknown>)[(member.getMergedTraits().xmlName as string | undefined) ?? memberName];
      if (typeof element === "string" && element !== "") {
        out[memberName] = element;
      }
    }
    return out;
  }
}

/** HttpProtocol.setSerdeContext 가 getPayloadCodec().setSerdeContext 를 호출하므로 Codec 모양만 맞춘다. */
export class XmlCodec implements Codec<string, string> {
  public setSerdeContext(_serdeContext: SerdeFunctions): void {}
  public createSerializer(): ShapeSerializer<string> {
    throw new Error("XmlCodec: 요청 직렬화는 FormShapeSerializer 가 담당합니다.");
  }
  public createDeserializer(): ShapeDeserializer<string> {
    return new XmlShapeDeserializer() as unknown as ShapeDeserializer<string>;
  }
}
