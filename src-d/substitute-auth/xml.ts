import { XMLParser, XMLValidator } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false, // "101"을 숫자 101로 바꾸지 않는다
  trimValues: true,
});

/**
 * `<Result><RetVal>101</RetVal></Result>`에서 RetVal을 문자열로 꺼낸다. CDATA와 텍스트는 같은 값으로 읽힌다.
 * 잘못된 XML, 루트 없음, 빈 값은 모두 undefined다. 판정은 호출한 쪽이 한다.
 */
export const readRetVal = (text: string): string | undefined => {
  if (text.trim() === "" || XMLValidator.validate(text) !== true) {
    return undefined;
  }
  const root = (parser.parse(text) as Record<string, unknown>).Result;
  if (root === null || typeof root !== "object") {
    return undefined;
  }
  const retVal = (root as Record<string, unknown>).RetVal;
  return typeof retVal === "string" && retVal !== "" ? retVal : undefined;
};
