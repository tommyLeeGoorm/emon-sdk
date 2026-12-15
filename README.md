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

`environment`가 `test`이면 `_test` 경로로 보낸다. `_test` 경로가 없는 API는 보내기 전에 `EmonHistEnvironmentGuardException`을 던진다.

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
3. 모델의 우회 두 개를 Java 플러그인으로 없앨지 정한다. [생성기 실험](labs/README.md#생성기-실험) 참고.

## 실행

```bash
pnpm install
pnpm typecheck && pnpm test
pnpm build && pnpm smoke
pnpm gen    # 모델을 고친 뒤. .tools/smithy-cli/ 에 Smithy CLI 가 있어야 한다
```
