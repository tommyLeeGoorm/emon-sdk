# emon-sdk

> 최종 수정일: 2026-12-15

emon hist API 클라이언트를 Smithy 모델에서 생성하는 PoC다. 운영 코드에 쓰지 않는다. 다른 방식과 비교한 기록은 [labs](labs/README.md)에 있다.

## 사용

```ts
import { EmonHistClient, PostScoreHistCommand, EmonHistValidationException } from "emon-sdk/hist";

const client = new EmonHistClient({ environment: "test", credentials: { apiKey, creditUser } });

try {
  await client.send(new PostScoreHistCommand({ dataList }));
} catch (e) {
  if (e instanceof EmonHistValidationException) {
    // emon 이 400 으로 거절했다. 다시 보내도 같다
  }
  throw e;
}
```

`environment`가 `test`이면 `_test` 경로로 보낸다. `_test` 경로가 없는 API는 보내기 전에 `EmonHistEnvironmentGuardException`을 던진다. test 경로 표는 `src/hist/environment/`에 있다.

## 구조

```
smithy/model/hist.smithy   API 정의. 사람이 고치는 곳
src/hist/generated/        생성 코드. 고치지 않고 pnpm gen 으로 다시 만든다
src/hist/index.ts          생성된 클라이언트에 아래 부품을 꽂는다
src/hist/protocols/        emon JSON 요청과 응답
src/hist/auth/             인증 헤더
src/hist/environment/      test 환경 경로
src/shared/                기본 URL, 로거, API 키 감싸기
```

생성 코드의 import에 확장자가 없어서 CommonJS로 빌드한다. ESM 앱도 `import`로 부를 수 있다.

## 남은 일

1. otp와 대체인증을 모델로 옮긴다.
2. trace 이벤트 플러그인을 옮긴다.
3. 모델의 `@rpcv2Json` 표시는 생성기를 통과하려는 우회다. otp와 대체인증을 옮긴 뒤 우회가 늘어나면 생성기 Java 플러그인으로 없앤다. [생성기 실험](labs/README.md#생성기-실험) 참고.

## 실행

```bash
pnpm install
pnpm typecheck && pnpm test
pnpm build && pnpm smoke
pnpm gen    # 모델을 고친 뒤
```

`pnpm gen`에는 Smithy CLI가 필요하다. CLI 배포판에 Java 실행 환경이 들어 있어서 JDK는 따로 필요 없다. 모델을 고치지 않으면 설치하지 않아도 된다.

```bash
brew tap smithy-lang/tap && brew install smithy-cli
brew pin smithy-cli
```

버전은 함께 올려야 하는 세 곳에 고정한다.

| 무엇 | 어디 |
|---|---|
| Smithy CLI | `smithy/smithy-cli-version` |
| 생성기(smithy-typescript-codegen) | `smithy/smithy-build.json` |
| 런타임(`@smithy/core`) | `package.json` |

`pnpm gen`은 CLI 버전이 `smithy/smithy-cli-version`과 다르면 멈춘다. `brew pin`은 다른 패키지를 올릴 때 CLI가 같이 올라가지 않게 막는다.

brew로는 지난 버전을 설치할 수 없다. 새로 설치한 사람의 CLI가 고정 버전보다 높으면 `pnpm gen`이 멈추고, 그 사람이 버전을 낮출 방법은 없다. 이때는 팀이 고정 버전을 올린다.

1. `smithy/smithy-cli-version`을 새 버전으로 바꾼다.
2. `pnpm gen`으로 다시 생성한다.
3. 생성 코드 diff를 리뷰한다. 바뀐 게 없으면 버전 파일 한 줄만 커밋한다.

버전을 묶어 두는 대신, 버전이 올라가는 순간을 리뷰에서 잡는 방식이다. 모델을 고치는 사람이 한두 명이라 이 정도로 둔다.
