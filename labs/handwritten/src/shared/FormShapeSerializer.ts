import { extendedEncodeURIComponent } from "@smithy/core/protocols";
import { NormalizedSchema } from "@smithy/core/schema";
import type { Schema, SerdeFunctions, ShapeSerializer } from "@smithy/types";

/**
 * 구조체(스칼라 멤버만)를 application/x-www-form-urlencoded 문자열로 직렬화한다.
 * 기존 `qs.stringify(info)` 와 같은 결과(RFC3986 인코딩, 공백 = %20)를 낸다.
 * 키 이름은 member 의 `formName` 트레이트, 없으면 멤버 이름.
 *
 * @smithy/core 에는 form 직렬화기가 없다 (AWS query 프로토콜용 QuerySerializer 는 @aws-sdk/core 쪽).
 * 그래서 ShapeSerializer 인터페이스(write / flush / setSerdeContext)만 맞춰서 직접 구현했다.
 */
export class FormShapeSerializer implements ShapeSerializer<string> {
  private buffer = "";

  public setSerdeContext(_serdeContext: SerdeFunctions): void {}

  public write(schema: Schema, value: unknown): void {
    const ns = NormalizedSchema.of(schema);
    if (!ns.isStructSchema() || value === null || typeof value !== "object") {
      throw new Error("FormShapeSerializer: 최상위 값은 구조체여야 합니다.");
    }
    const record = value as Record<string, unknown>;
    const pairs: string[] = [];
    for (const [memberName, member] of ns.structIterator()) {
      const memberValue = record[memberName];
      if (memberValue == null) {
        continue;
      }
      if (!(member.isStringSchema() || member.isNumericSchema() || member.isBooleanSchema())) {
        throw new Error(`FormShapeSerializer: ${memberName} 는 문자열/숫자/불리언만 지원합니다.`);
      }
      const wireName = (member.getMergedTraits().formName as string | undefined) ?? memberName;
      pairs.push(`${extendedEncodeURIComponent(wireName)}=${extendedEncodeURIComponent(String(memberValue))}`);
    }
    this.buffer = pairs.join("&");
  }

  public flush(): string {
    const out = this.buffer;
    this.buffer = "";
    return out;
  }
}
