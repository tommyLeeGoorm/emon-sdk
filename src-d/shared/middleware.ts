import type { EmonLogger, EmonResponseMetadata } from "./types.js";

/**
 * 미들웨어는 호출을 지켜보는 용도다(관측, 이벤트 전송, 지연 측정). 요청과 응답을 볼 수도 바꿀 수도 없다.
 * 컨텍스트에는 입력의 마스킹된 사본만 있고 요청 헤더(apiKey)와 응답 본문은 없어서, 미들웨어가 개인정보와 키를 밖으로 내보낼 수 없다.
 * 같은 이유로 재시도 횟수나 결과도 바꿀 수 없다(otp는 재시도 금지 서비스다).
 */
export interface EmonCallContext {
  clientName: string;
  /** 오퍼레이션 이름. 예: "PostScoreHist". */
  commandName: string;
  /** 로그와 같은 규칙으로 민감 필드를 가린 입력 사본. 바꿔도 요청에는 영향이 없다. */
  input: unknown;
  /** 클라이언트에 넣은 logger. 미들웨어 안의 경고를 남길 때 쓴다. */
  logger?: EmonLogger;
}

export interface EmonAttemptContext extends EmonCallContext {
  /** 시도 번호. 첫 시도가 1이다. */
  attempt: number;
}

/** call 단계에서 next()가 성공하면 받는 값. 출력 본문은 주지 않는다. */
export interface EmonCallSummary {
  $metadata: EmonResponseMetadata;
}

/** attempt 단계에서 next()가 성공하면 받는 값. HTTP 응답을 받아 해석까지 성공했다는 뜻이다. */
export interface EmonAttemptSummary {
  httpStatus: number;
}

/**
 * 각 단계 함수는 `await next()`로 안쪽을 실행한다.
 * - call: 오퍼레이션 한 번 전체(요청 만들기, 재시도, 응답 해석). 실패하면 next()가 그 예외(모델링된 예외, `$fault`, `$metadata.attempts` 포함)로 reject한다.
 * - attempt: 재시도 안쪽, HTTP 전송과 해석 한 번. 실패하면 next()가 해석된 예외(5xx, FAIL 응답 등) 또는 연결 실패/TimeoutError 원본으로 reject한다.
 * 배열의 앞이 바깥쪽이다.
 *
 * 미들웨어가 던진 예외는 삼키고 `logger.warn`으로 남긴다. 호출 결과는 항상 안쪽 실행 결과이고, next()를 부르지 않아도 안쪽은 실행된다.
 * 단 next()를 기다리다 영원히 끝나지 않는 미들웨어는 호출을 붙잡는다.
 */
export interface EmonMiddleware {
  /** 경고 로그에 찍히는 이름. */
  name?: string;
  call?: (context: EmonCallContext, next: () => Promise<EmonCallSummary>) => void | Promise<void>;
  attempt?: (context: EmonAttemptContext, next: () => Promise<EmonAttemptSummary>) => void | Promise<void>;
}

export interface Layer<TSummary> {
  name?: string;
  run: (next: () => Promise<TSummary>) => void | Promise<void>;
}

const noop = () => undefined;

/** layers[0]이 가장 바깥이다. 결과는 언제나 core의 결과다. 레이어가 던지면 onLayerError로 알리고 무시한다. */
export const runLayers = <TSummary>(
  layers: readonly Layer<TSummary>[],
  core: () => Promise<TSummary>,
  onLayerError: (name: string | undefined, error: unknown) => void,
  index = 0
): Promise<TSummary> => {
  if (index === layers.length) {
    return core();
  }
  const layer = layers[index];
  let inner: Promise<TSummary> | undefined;
  const next = () => {
    inner ??= runLayers(layers, core, onLayerError, index + 1);
    inner.catch(noop); // 레이어가 기다리지 않아도 unhandled rejection이 되지 않게 한다
    return inner;
  };
  return (async () => {
    try {
      await layer.run(next);
    } catch (error) {
      onLayerError(layer.name, error);
    }
    return next(); // 레이어가 next()를 부르지 않았어도 안쪽은 실행한다
  })();
};
