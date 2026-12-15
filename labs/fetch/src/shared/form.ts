/** `[입력 필드 이름, form 키]` 쌍. form 키는 emon이 정한 이름이다. */
export type FormFields = readonly (readonly [field: string, wireName: string])[];

// encodeURIComponent가 남기는 ! ' ( ) * 도 인코딩해서 qs.stringify와 같은 RFC3986 결과를 낸다.
const encode = (value: string): string =>
  encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** 값이 없는 필드는 건너뛴다. */
export const encodeForm = (input: object, fields: FormFields): string =>
  fields
    .flatMap(([field, wireName]) => {
      const value = (input as Record<string, unknown>)[field];
      return value == null ? [] : [`${encode(wireName)}=${encode(String(value))}`];
    })
    .join("&");
