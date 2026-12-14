/** 본문을 JSON 객체로 읽는다. 빈 본문은 `{}`, JSON이 아니거나 객체가 아니면 undefined다. */
export const parseJsonObject = (text: string): Record<string, unknown> | undefined => {
  if (text.trim() === "") {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
};

export const asString = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
export const asNumber = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined);
