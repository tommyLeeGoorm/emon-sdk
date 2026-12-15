# emon-sdk

> 최종 수정일: 2026-12-15

emon hist API 클라이언트를 Smithy 모델에서 생성하고, emon 전용 부품(프로토콜, 인증 헤더, 환경 가드, 로거)을 꽂아 쓰는 PoC다. 모노레포의 `@kdx/emon-sdk`로 옮기기 전에 구조를 확인하려고 만들었다. 운영 코드에 쓰지 않는다.

손코드, fetch 방식과 비교한 기록과 생성기를 고른 이유는 [labs](labs/README.md)에 있다.

## 사용

```ts
import {
  EmonHistClient,
  PostScoreHistCommand,
  EmonHistValidationException,
} from "emon-sdk/hist";

const client = new EmonHistClient({
  environment: "test",
  credentials: { apiKey, creditUser },
});

try {
  const out = await client.send(new PostScoreHistCommand({ dataList }));
} catch (e) {
  if (e instanceof EmonHistValidationException) {
    // emon 이 400 으로 거절했다. 다시 보내도 같다
  }
  throw e;
}
```

`environment`는 필수다. `test`이면 `_test` 경로로 보내고, `_test` 경로가 없는 오퍼레이션은 네트워크에 나가기 전에 `EmonHistEnvironmentGuardException`을 던진다. 기본 URL은 SDK가 갖고 있어서 `endpoint`는 넘기지 않아도 된다.

## 구조

| 위치 | 누가 쓰나 | 내용 |
|---|---|---|
| `smithy/model/hist.smithy` | 사람 | API 정의. 오퍼레이션, 입출력 구조, 예외, 민감 필드 |
| `smithy/smithy-build.json` | 사람 | 생성기 버전과 설정 |
| `src/hist/generated/` | 생성기 | 손으로 고치지 않는다. `pnpm gen`으로 다시 만든다 |
| `src/hist/index.ts` | 사람 | 생성된 클라이언트에 부품을 꽂는 연결 코드. 패키지가 내보내는 것은 여기서 정한다 |
| `src/hist/protocols/EmonJsonProtocol.ts` | 사람 | JSON 요청과 응답. HTTP 상태로 예외를 고른다 |
| `src/hist/auth/emonCredentials.ts` | 사람 | 인증 헤더를 붙인다 |
| `src/hist/environment/emonEnvironment.ts` | 사람 | test 환경에서 `_test` 경로로 바꾸거나 막는다 |
| `src/hist/errors.ts` | 사람 | 환경 가드 예외. 서버 응답이 아니라서 모델에 없다 |
| `src/shared/` | 사람 | 기본 URL, `environment` 검사, 로거, SDK 헤더 지우기, API 키 감싸기 |
| `test/` | 사람 | 가짜 `requestHandler`로 확인하는 테스트 |
| `labs/` | 기록 | 비교에 쓴 손코드와 fetch 방식 |

생성 코드도 저장소에 넣는다. 생성기를 올릴 때 바뀐 코드를 diff로 볼 수 있고, 생성기 없이도 빌드된다.

## 빌드

CommonJS(`dist-cjs`)로 낸다. 생성 코드의 import 경로에 확장자가 없어서 Node ESM으로는 바로 돌지 않기 때문이다. ESM 앱도 `import`로 부를 수 있고, `pnpm smoke`가 `require`와 `import`를 둘 다 확인한다.

## 남은 일

1. otp와 대체인증을 모델로 옮긴다. 둘 다 form 요청이고 대체인증은 XML 응답이라, 생성기로 풀리는지 먼저 확인한다. 손코드는 `labs/handwritten/src/otp`, `labs/handwritten/src/substitute-auth`에 있다.
2. trace 이벤트 플러그인을 옮긴다. 손코드는 `labs/handwritten/src/shared/traceEvents.ts`에 있다.
3. 모델의 우회 두 개(`@rpcv2Json` 표시, `@emonTestPath` 값 채우기)를 Java 플러그인으로 없앨지 정한다. 이유와 규모는 [생성기 실험](labs/README.md#생성기-실험)에 있다.

## 실행

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm smoke
```

모델을 고친 뒤에는 생성 코드를 다시 만든다. Smithy CLI를 `.tools/smithy-cli/`에 풀어 두고(저장소에는 넣지 않는다) 아래 명령을 돌린다. CLI 배포판에 Java 실행 환경이 들어 있어서 JDK는 따로 필요 없다.

```bash
pnpm gen
```

테스트는 네트워크를 타지 않는다. 자동 수정형 lint 스크립트는 없다.
