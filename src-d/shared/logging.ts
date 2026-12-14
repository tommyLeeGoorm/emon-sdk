export const SENSITIVE_MASK = "***SensitiveInformation***";

/**
 * 객체나 배열 안의 어느 깊이에서든 `sensitiveFields`에 든 이름의 값을 가린다.
 * 이름만 보므로 같은 이름이 다른 뜻으로 쓰이는 필드가 생기면 이 목록을 다시 봐야 한다.
 */
export const redact = (value: unknown, sensitiveFields: readonly string[]): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, sensitiveFields));
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, sensitiveFields.includes(key) ? SENSITIVE_MASK : redact(v, sensitiveFields)])
    );
  }
  return value;
};
