const INSPECT = Symbol.for("nodejs.util.inspect.custom");

/**
 * 로그/직렬화/inspect 로 새어 나가면 안 되는 문자열(apiKey)을 감싼다.
 * 값은 #private 필드에만 있고, 꺼내려면 reveal() 을 명시적으로 불러야 한다.
 * (client.config 를 통째로 console.log / JSON.stringify 해도 키가 보이지 않게 하려는 장치)
 */
export class RedactedSecret {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  reveal(): string {
    return this.#value;
  }

  toString(): string {
    return "[REDACTED]";
  }

  toJSON(): string {
    return "[REDACTED]";
  }

  [INSPECT](): string {
    return "[REDACTED]";
  }
}
