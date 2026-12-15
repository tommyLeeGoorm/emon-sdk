# labs

> 최종 수정일: 2026-12-15

emon SDK를 세 가지 방식으로 만들어 비교한 기록이다. 생성기 방식으로 가기로 했고([선택](#선택)), 생성기 방식은 저장소 루트로 옮겼다. 여기 남은 두 방식은 다시 쓰지 않는다. 비교 근거와 손코드 참고용으로 둔다.

| 이름 | 위치 | 방식 |
|---|---|---|
| 손코드 (B) | `handwritten/src/`, `handwritten/test/` | aws-sdk-js-v3의 생성 코드 모양을 손으로 쓰고, 런타임은 `@smithy/core`에 맡긴다 |
| fetch (D) | `fetch/src/`, `fetch/test/` | Node 내장 `fetch` 위의 얇은 클라이언트 |
| 생성기 (A) | 루트의 `smithy/`, `src/`, `test/` | Smithy 모델에서 smithy-typescript 생성기로 hist 클라이언트를 만들고, 손코드의 부품을 꽂는다 |

아래에서 B, D, A는 이 셋을 가리킨다. 경로는 `labs/` 기준이다. 본문의 테스트 수와 줄 수는 비교할 때 잰 값이다.

## 클라이언트

emon은 서비스마다 호스트와 프로토콜이 다르다. AWS도 서비스 하나에 클라이언트 하나를 두므로 서브패스를 셋으로 나눴다.

| 서브패스 | 클라이언트 | 요청과 응답 | 오퍼레이션 | 재시도 |
|---|---|---|---|---|
| `emon-sdk/hist` | `EmonHistClient` | JSON 요청, JSON 응답 | `score_hist`, `user_hist` 전송 | 기본 3회 |
| `emon-sdk/otp` | `EmonOtpClient` | form 요청, JSON 응답 | mOTP 인증 | 1회 고정. 다른 값을 넣으면 생성할 때 에러가 난다 |
| `emon-sdk/substitute-auth` | `EmonSubstituteAuthClient` | form 요청, XML 응답 | 대체인증 결과 전송(`pSubOtpLog.jsp`) | 기본 1회. 설정으로 올릴 수 있다 |

OTP는 재시도하면 안 된다. 요청이 멱등하지 않고, emon이 실패 횟수를 세서 5회가 되면 잠근다(`AP009`).\
대체인증 결과 전송은 데이터 처리 서버가 DB를 폴링해 다시 보낸다. SDK까지 재시도하면 시도 횟수가 곱으로 늘어나서 기본값을 1로 뒀다.

## 설정

기본 URL은 emon이 정한 값이라 SDK가 갖는다(`handwritten/src/shared/endpoint.ts`). 호출하는 쪽은 호스트를 몰라도 된다.

| 설정 | 필수 여부 | 설명 |
|---|---|---|
| `environment` | 필수, 기본값 없음 | `production` 또는 `test`. 운영 emon을 실수로 호출하지 않게 막는 장치다 |
| `endpoint` | 선택 | 목 서버를 가리킬 때만 덮어쓴다 |
| `credentials` | hist만 필수 | `apiKey`, `creditUser`. 호출하는 쪽이 읽어서 넘긴다. SDK는 환경변수를 읽지 않는다 |

`environment`가 `test`일 때 동작은 클라이언트마다 다르다.

1. hist는 `_test` 경로로 보낸다. `_test` 경로가 없는 `user_hist`는 요청 전에 막는다.
2. otp와 substitute-auth는 테스트 경로가 없다. 가짜 `requestHandler`나 `endpoint` 덮어쓰기가 없으면 생성자에서 에러가 난다. 기본 URL이 운영이라서, 그대로 두면 개발 서버가 운영 emon을 호출하기 때문이다.

## 서버별 사용

운영 서버는 사용자가 기다리는 요청만 emon에 직접 보낸다. 기다릴 필요가 없는 전송과 재시도는 데이터 처리 서버가 맡는다. 두 서버가 같은 SDK를 쓰고, 어느 서버가 무엇을 호출하는지만 다르다.\
두 서버 사이에는 큐가 없다. 운영 서버가 DB에 남긴 전송 대기 기록을 데이터 처리 서버가 주기적으로 읽는다.

![서버별 emon SDK 사용](../diagrams/emon-sdk-usage.svg)

### 운영 서버

MOTP 인증과 PASS 결과 전송을 맡는다. 둘 다 사용자가 응답을 기다린다.

```ts
import {
  EmonOtpClient,
  VerifyOtpCommand,
  OtpAttemptLimitExceededException,
  InvalidOtpException,
} from "emon-sdk/otp";
import {
  EmonSubstituteAuthClient,
  PostSubstituteAuthCommand,
  SubstituteAuthRejectedException,
} from "emon-sdk/substitute-auth";

const otp = new EmonOtpClient({ environment });
const substituteAuth = new EmonSubstituteAuthClient({ environment });

// MOTP 인증: 재시도하지 않는다. 예외 종류로 사용자 응답을 정한다
async function verifyOtp(input: VerifyOtpInput) {
  try {
    return await otp.send(new VerifyOtpCommand(input));
  } catch (e) {
    if (e instanceof OtpAttemptLimitExceededException) {
      // AP009: 5회 실패로 잠겼다. 잠금 해제를 안내한다
    } else if (e instanceof InvalidOtpException) {
      // IE001, CE001~CE003. 아래 미결 사항 참고
    }
    throw e;
  }
}

// PASS 결과 전송: 인증 기록을 pending으로 먼저 저장하고 한 번 보낸다
async function recordPass(input: PassInput) {
  const record = await passRecords.savePending(input);
  try {
    await substituteAuth.send(new PostSubstituteAuthCommand(record.payload));
    await passRecords.markSent(record.id);
  } catch (e) {
    if (e instanceof SubstituteAuthRejectedException) {
      // RetVal 102: emon이 거절했다. 다시 보내도 같으니 rejected로 닫고 알린다
      await passRecords.markRejected(record.id);
      await alertRejected(record, e);
      return;
    }
    // 연결 실패, 5xx: pending으로 둔다. 데이터 처리 서버가 폴링해 다시 보낸다
  }
  // 전송 결과와 관계없이 수강생에게는 인증 완료로 응답한다
}
```

인증 자체(PASS 업체)가 실패하면 증거가 없으므로 기록을 만들지 않는다. 재전송 대상은 인증에 성공한 뒤 emon 신고만 실패한 기록이다. payload의 `m_trnDT`에는 원래 인증 시각이 들어가서, 늦게 보내도 emon에는 실제 인증 시각이 남는다.

거절(102)과 연결 실패를 다르게 처리할 수 있는 건 SDK가 예외를 종류별로 나눠 주기 때문이다. 실패를 문자열 하나로만 돌려주면 둘을 구분할 수 없어서, 다시 보내도 결과가 같은 거절까지 재시도하게 된다.

### 데이터 처리 서버

hist 배치 전송과 PASS 결과 재전송을 맡는다. 성적, 출석 배치와 hist 폴러가 어디서 데이터를 읽어 emon으로 보내는지는 [데이터 처리 서버 흐름](../diagrams/pipeline-batch.svg)에 그렸다. 지금은 hist를 KDC 인증 정보로만 보낸다.\
KDT도 연동할 수 있게 열어 둔다. SDK는 사업 구분을 모르고 인증 정보만 받으므로, KDT 인증 정보로 `EmonHistClient` 인스턴스를 하나 더 만들면 된다.

```ts
import { EmonHistClient, PostScoreHistCommand } from "emon-sdk/hist";
import {
  EmonSubstituteAuthClient,
  PostSubstituteAuthCommand,
  SubstituteAuthRejectedException,
} from "emon-sdk/substitute-auth";

const kdcHist = new EmonHistClient({ environment, credentials: kdcCredentials });
const substituteAuth = new EmonSubstituteAuthClient({ environment });

// hist 배치: 운영 서버가 저장한 전송 대기 기록을 주기적으로 읽어 보낸다
async function sendScoreHist() {
  const dataList = await scoreHist.findPending("kdc");
  await kdcHist.send(new PostScoreHistCommand({ dataList }));
}

// PASS 결과 재전송: 주기적으로 실행한다. SDK는 1번만 보내고, 횟수와 간격은 이 함수가 정한다
async function resendPendingPass(now = new Date()) {
  let record;
  while ((record = await passRecords.claimNext(now, LEASE_MS))) {
    try {
      await substituteAuth.send(new PostSubstituteAuthCommand(record.payload));
      await passRecords.markSent(record.id);
    } catch (e) {
      if (e instanceof SubstituteAuthRejectedException) {
        await passRecords.markRejected(record.id);
        await alertRejected(record, e);
      } else if (record.attemptCount + 1 >= MAX_ATTEMPTS) {
        await passRecords.markGaveUp(record.id);
        await alertGaveUp(record, e);
      } else {
        await passRecords.scheduleRetry(record.id, nextAttemptAt(record.attemptCount, now));
      }
    }
  }
}
```

`credentials`는 각 서버가 자기 설정에서 읽어 넘긴다. SDK는 환경변수를 읽지 않는다.

### 전송 대기 기록

큐가 하던 일(재시도 횟수, 간격, 중복 처리 방지)을 기록의 필드로 옮긴다. 이 테이블이 outbox 역할을 한다.

```ts
interface PassTransmission {
  status: "pending" | "sent" | "rejected" | "gave_up";
  payload: PostSubstituteAuthRequest; // 인증 증거. 다시 보낼 때 그대로 쓴다
  attemptCount: number;
  nextAttemptAt: Date;                // 실패할 때마다 뒤로 민다(백오프)
  leaseUntil?: Date;                  // 처리 중 표시. 지나면 다른 인스턴스가 집어 간다
}
// 인덱스: { status: 1, nextAttemptAt: 1 }
```

`claimNext`는 아래 조건을 만족하는 기록 하나를 `findOneAndUpdate` 한 번으로 집고, `leaseUntil`을 지금부터 `LEASE_MS` 뒤로 정한다. 인스턴스가 여러 개여도 한 기록은 한 곳만 처리한다.

1. `status`가 `pending`이다.
2. `nextAttemptAt`이 지금보다 이르다.
3. `leaseUntil`이 없거나 이미 지났다.

큐 대신 폴링을 고른 이유는 다음과 같다.

1. 인증 증거는 보내기 전에 어차피 DB에 저장해야 한다. 큐는 같은 정보를 한 번 더 들고 있는 사본이다.
2. DB 저장과 큐 등록은 한 번에 성공하거나 실패할 수 없다. 큐 등록만 실패하면 DB에는 기록이 남지만 그 기록을 다시 집어 가는 곳이 없다. 폴링은 DB에 기록이 있는 한 언젠가 집어 간다.
3. 재전송은 급하지 않다. emon 일일 점검 전에만 도착하면 된다.
4. hist 배치도 DB를 폴링한다. 같은 방식으로 맞추면 운영할 장치가 하나 줄고 Redis 의존이 빠진다.

처리 중 표시에 만료 시간이 없으면, 재전송 도중 프로세스가 죽었을 때 그 기록은 다시 집히지 않는다. `leaseUntil`은 만료 시간을 둬서 폴러가 알아서 다시 집어 가게 한다.

### 테스트

테스트 경로가 없는 otp와 substitute-auth는 가짜 핸들러나 목 서버 주소를 줘야 생성된다.

```ts
const otp = new EmonOtpClient({ environment: "test", requestHandler: fakeHandler });
const hist = new EmonHistClient({ environment: "test", credentials, endpoint: "http://localhost:4010" });
```

그림 원본은 `../diagrams/emon-sdk-usage.json`이다. 고치면 draftr로 다시 그린다.

## 동작 방식

### 용어

| 이름 | 하는 일 | 예 |
|---|---|---|
| Command | 무엇을 보낼지 담는다. API 하나에 클래스 하나다 | `new PostScoreHistCommand({ dataList })` |
| Client | 어떻게 보낼지 정한다. 설정(환경, 인증 정보, 재시도 횟수)과 미들웨어 줄을 갖고 있다 | `new EmonHistClient({ environment, credentials })` |
| 미들웨어 | 모든 요청이 거치는 단계다. 로깅, 환경 가드, 인증 헤더, 재시도가 여기 있다 | `getRetryPlugin`, `getEmonCredentialsPlugin` |
| Protocol | 입력 객체를 HTTP 요청으로 바꾸고, HTTP 응답을 출력 객체나 예외로 바꾼다 | `EmonJsonProtocol`, `EmonFormXmlProtocol` |
| Errors | emon이 보낸 실패를 종류별 예외로 나눈다 | `OtpAttemptLimitExceededException` |

앱은 Command를 만들어 `client.send()`에 넘기기만 한다. 나머지는 Client가 미들웨어 줄에 태워 처리한다.

```ts
const hist = new EmonHistClient({ environment: "production", credentials });
const output = await hist.send(new PostScoreHistCommand({ dataList }));
```

### 요청 하나가 지나가는 순서

`PostScoreHistCommand`를 보냈고, 첫 시도에 emon이 503을 줬다고 가정한 그림이다.

![요청 하나가 지나가는 순서](../diagrams/emon-sdk-request-flow.svg)

미들웨어는 단계 순서대로 줄을 선다. 요청은 위에서 아래로 내려가고, 응답은 같은 줄을 거꾸로 올라온다.

1. initialize: 로깅. 내려갈 때는 그냥 넘기고, 응답이 올라오면 입출력을 기록한다. sensitive 필드는 가린다.
2. serialize: Protocol이 입력 객체를 HTTP 요청으로 바꾼다.
3. build: 환경 가드가 test 환경이면 `_test` 경로로 바꾸고, 인증 헤더를 붙인다.
4. finalizeRequest: 재시도. 5xx나 연결 실패면 잠깐 쉬고 아래 단계를 다시 부른다.
5. 맨 아래의 HTTP 핸들러가 실제로 emon에 보낸다.
6. deserialize: 응답이 올라오면 Protocol이 본문을 출력 객체로 바꾼다. 실패 응답이면 모델링된 예외를 던진다.

돌아온 출력에는 `$metadata`가 붙는다. 몇 번 시도했는지(`attempts`), HTTP 상태 코드가 무엇이었는지 여기서 볼 수 있다.

### 이렇게 나눈 이유

로깅, 재시도, 환경 가드, 인증 헤더는 모든 API에 똑같이 필요하다. 이걸 미들웨어에 한 번만 두면, 호출하는 곳마다 try/catch와 로그와 가드를 따로 쓰지 않아도 된다. emon API가 하나 늘면 Command 하나와 스키마만 추가한다.

OTP처럼 규칙이 다른 API는 그 Client의 설정만 바꾼다. OTP Client는 재시도를 1회로 고정한다. 같은 미들웨어 줄을 쓰면서도 정책은 Client마다 다르게 가져갈 수 있다.

## 구조

![emon SDK 구조](../diagrams/emon-sdk-structure.svg)

`emon-sdk/hist`의 `PostScoreHistCommand` 하나를 예로 그렸다. 클라이언트는 두 시점에 일한다.

1. 생성할 때: 설정 해석 체인이 앱이 넘긴 값과 기본값을 합친다. 각 단계는 앞 단계 결과에 필드를 더한다. 여기서 environment가 없으면 에러가 나고, apiKey는 로그에 찍히지 않게 감싸진다.
2. send할 때: Command를 미들웨어 줄에 태운다. 미들웨어는 생성할 때 해석한 설정을 읽는다.

otp와 substitute-auth도 모양이 같다. 다른 점은 다음과 같다.

| 서브패스 | Protocol | 인증 헤더, 환경 가드 | 재시도 |
|---|---|---|---|
| `hist` | `EmonJsonProtocol` (JSON, JSON) | 있다 | 최대 3회 |
| `otp` | `EmonFormJsonProtocol` (form, JSON) | 없다. test 환경에서는 가짜 핸들러나 목 서버 주소가 있어야 생성된다 | 1회 고정 |
| `substitute-auth` | `EmonFormXmlProtocol` (form, XML) | 없다. otp와 같다 | 기본 1회 |

그림 원본은 `../diagrams/emon-sdk-structure.json`이다.

client-sso와 같은 자리에 같은 역할의 파일을 뒀다. `<svc>`는 `hist`, `otp`, `substitute-auth` 중 하나다.

| 이 PoC | client-sso | 역할 |
|---|---|---|
| `handwritten/src/<svc>/Emon*Client.ts` | `SSOClient.ts` | config 타입, `resolveXConfig` 체인, `middlewareStack.use(...)` |
| `handwritten/src/<svc>/commandBuilder.ts` | `commandBuilder.ts` | `makeBuilder`로 Command 팩토리를 만든다 |
| `handwritten/src/<svc>/commands/*.ts` | `commands/*.ts` | 오퍼레이션별 Command 클래스 |
| `handwritten/src/<svc>/schemas/schemas_0.ts` | `schemas/schemas_0.ts` | static schema 배열과 `TypeRegistry.registerError` |
| `handwritten/src/<svc>/models/errors.ts`<br>`handwritten/src/<svc>/models/*ServiceException.ts` | `models/errors.ts`<br>`models/SSOServiceException.ts` | 모델링된 에러와 부모 예외 |
| `handwritten/src/<svc>/models/models_0.ts` | `models/models_0.ts` | 입출력 인터페이스 |
| `handwritten/src/<svc>/runtimeConfig.shared.ts` | `runtimeConfig.shared.ts` | `protocol`, `protocolSettings` 기본값 |
| `handwritten/src/<svc>/runtimeConfig.ts`<br>`handwritten/src/shared/runtimeConfig.node.ts` | `runtimeConfig.ts` | Node 런타임 값. 환경변수 로딩은 뺐다 |
| `handwritten/src/<svc>/endpoint/*`<br>`handwritten/src/shared/endpoint.ts` | `endpoint/*` | 서비스별 기본 URL 표와 resolver. 규칙 세트 대신 URL을 그대로 쓴다 |
| `handwritten/src/hist/protocols/EmonJsonProtocol.ts` | `@aws-sdk/core`의 `AwsRestJsonProtocol` | JSON 요청과 응답. 에러는 HTTP 상태 코드로 구분한다 |
| `handwritten/src/otp/protocols/EmonFormJsonProtocol.ts` | 없음 | form 요청, JSON 응답. HTTP 200 안의 `FAIL`을 에러로 바꾼다 |
| `handwritten/src/substitute-auth/protocols/EmonFormXmlProtocol.ts`<br>`handwritten/src/substitute-auth/protocols/XmlShapeDeserializer.ts` | `@aws-sdk/core`의 XML 프로토콜 | form 요청, XML 응답. RetVal 101과 102를 판정한다 |
| `handwritten/src/shared/FormShapeSerializer.ts` | 없음 | form 직렬화기. otp와 substitute-auth가 같이 쓴다 |
| `handwritten/src/hist/auth/emonCredentials.ts` | `auth/*` | 인증 헤더를 붙이는 미들웨어. sigv4 자리에 들어간다 |
| `handwritten/src/hist/environment/emonEnvironment.ts` | 없음 | test 환경에서 `_test` 경로로 바꾸거나 막는 미들웨어 |
| `handwritten/src/shared/environment.ts` | 없음 | `environment` 검사, test 환경 격리 검사 |
| `handwritten/src/otp/retry/resolveEmonOtpRetryConfig.ts` | 없음 | 재시도 1회 고정 |
| `handwritten/src/shared/omitSdkHeaders.ts` | 없음 | 재시도 미들웨어가 붙이는 `amz-sdk-*` 헤더를 지운다 |
| `handwritten/src/shared/loggerPlugin.ts` | `@aws-sdk/core`의 `getLoggerPlugin` | 입출력 로깅. sensitive 필드를 가린다 |
| `handwritten/src/shared/secret.ts` | 없음 | `apiKey`가 `JSON.stringify`나 `inspect`에 찍히지 않게 감싼다 |

client-sso에 있지만 뺀 것은 다음과 같다. emon에는 의미가 없거나 쓰는 곳이 없다.

1. sigv4와 httpAuthScheme
2. region, user-agent, host-header, recursion-detection
3. pagination, runtimeExtensions
4. `SSO.ts` 같은 메서드형 클라이언트(`createAggregatedClient`). v2 SDK 사용자를 위한 호환 장치라, 처음 만드는 SDK에는 필요 없다. 호출 방식은 `client.send(new ...Command())` 하나로 통일했다.
5. 브라우저와 React Native용 runtimeConfig
6. CJS 빌드, TS 3.4용 타입

## 결과

동작은 한다. 오퍼레이션 4개를 AWS 최신 구조로 만들었고 테스트 41개가 통과한다. 그런데 손으로 쓰고 유지하기에는 비용이 크다. `handwritten/src`가 약 2,500줄이다. 같은 일을 하는 기존 연동 코드는 100줄 남짓이다.

### 내부 API 의존

뼈대가 되는 함수 셋이 모두 `@internal`이다. 이 셋을 빼면 구조가 성립하지 않는다.

1. `makeBuilder`: Command 팩토리
2. `getSchemaSerdePlugin`: 스키마 기반 직렬화 미들웨어
3. `resolveRetryConfig`: 재시도 설정

이 밖에 `collectBody`, `extendedEncodeURIComponent`, `getSmithyContext`, `normalizeProvider`, `NoOpLogger`, `parseUrl`, `HttpRequest`도 `@internal`이다. 패치 버전에서도 깨질 수 있어서 `@smithy/core`를 정확한 버전(3.42.1)으로 고정했다.

문서에 없는 계약에도 기댄다.

1. 부모 예외는 이름 규칙으로 찾는다. 네임스페이스가 `smithy.ts.sdk.synthetic.`로 시작하고 이름이 `ServiceException`으로 끝나야 한다. 어기면 에러 없이 plain `Error`가 나온다.
2. 로그 마스킹은 핸들러 컨텍스트의 `inputFilterSensitiveLog` 필드에 기댄다.
3. 예외에 `$retryable`이 있으면 재시도 대상이 된다. 그래서 OTP 예외에는 이 값을 두면 안 된다.

### AWS 전제를 걷어낸 곳

`@smithy/core`는 범용 Smithy 런타임이지만 AWS 전제가 남아 있다. 하나씩 막는 코드를 따로 써야 했다.

1. 재시도 미들웨어가 모든 요청에 `amz-sdk-invocation-id`, `amz-sdk-request` 헤더를 붙인다. 이걸 빼는 공식 플러그인은 AWS 인증 미들웨어 앞에 끼우게 돼 있어서 쓸 수 없었다. `omitSdkHeaders.ts`를 직접 만들었다.
2. `endpoint`를 덮어쓰지 않으면 `AWS_ENDPOINT_URL*` 환경변수와 `~/.aws` 설정 파일을 읽어 endpoint를 바꿀 수 있다. 같은 파드에서 AWS SDK를 같이 쓰면 emon 요청이 다른 곳으로 나갈 수 있다. `ignoreConfiguredEndpointUrls: true`로 막았다.
3. `HttpProtocol`의 응답 메타데이터 처리가 `x-amzn-*` 헤더를 읽는다.
4. XML 코덱과 logger 미들웨어는 `@smithy/core`가 아니라 `@aws-sdk/core`에 있다. 둘 다 직접 만들었다. XML에는 쓸 코덱이 없지만, 기본 클래스가 코덱의 `setSerdeContext`를 꼭 부르기 때문에 빈 코덱을 하나 둬야 했다.

### 손으로 쓴 스키마

static schema는 코드 생성기가 쓰는 형식이다. 사람이 쓰면 실수를 막아 줄 장치가 거의 없다.

1. 멤버 이름 배열과 타입 배열을 위치로 맞춘다.
2. 숫자 값을 외워야 한다. 0은 string, 1은 숫자, 8은 sensitive다. 배열 마지막 숫자는 앞에서 몇 개가 필수인지를 뜻한다.
3. 트레이트 객체에 아무 키나 들어가서 오타를 컴파일러가 잡지 못한다. 직접 만든 트레이트(`emonTestPath`, `formName`, `otpCodes`)도 마찬가지다.

AWS가 Command마다 직렬화 함수를 두던 구조에서 스키마 기반으로 옮긴 건 오퍼레이션이 수천 개이고 코드를 생성하기 때문이다. 오퍼레이션이 10여 개이고 손으로 쓰는 emon에서는 그 이점이 생기지 않고 비용만 남는다.

### 다음 방향

1. 지금 구조를 유지한다. 버전을 고정하고, 내부 API가 바뀌면 바로 깨지는 테스트를 둔다.
2. 구조만 가져온다. Client, Command, `ServiceException`(`$fault`, `$metadata`), 미들웨어 스택, config resolver 체인은 그대로 쓰고, 런타임은 작게 직접 쓴다. 직렬화는 Command마다 함수를 둔다. 위에서 AWS 전제를 걷어내려고 쓴 코드가 전부 필요 없어진다.
3. Smithy 모델로 emon API를 정의하고 코드를 생성한다. 오퍼레이션이 많이 늘어날 때 맞는 방법이다.

### B와 D 비교

`handwritten/src/`(이하 B)와 같은 동작을 Node 내장 `fetch` 위의 얇은 클라이언트로 다시 만들었다(`fetch/src/`, 이하 D). B 테스트 37개가 확인하는 동작을 D에서도 하나씩 확인한다. D에는 B에서 `@smithy/core`가 대신 해 주던 재시도, 타임아웃, 취소를 직접 확인하는 테스트 8개가 더 있다.

| 항목 | B | D |
|---|---|---|
| 소스 | 55개 파일, 2,306줄 (코드 1,668줄) | 23개 파일, 약 950줄 (코드 약 740줄) |
| 런타임 의존성 | `@smithy/core`, `@smithy/node-http-handler`, `fast-xml-parser` | `fast-xml-parser` |
| 설치 크기 | 약 9.3MB | 약 2.2MB |
| hist에 API 하나 추가 | 5개 파일, 약 75줄 | 2개 파일, 약 30줄 |
| 새 서비스 하나 추가 | 15개 파일, 약 570줄 | 5개 파일, 약 180줄 |
| `@internal` API 의존 | 3개 | 없음 |
| 호출 방식 | `client.send(new PostScoreHistCommand(input))` | `client.postScoreHist(input)` |

표는 미들웨어를 넣기 전 기준이다. 코드 줄은 빈 줄과 주석을 뺀 줄이다. D의 줄 수에는 재시도, 백오프, 타임아웃, 취소를 직접 쓴 코드(`fetch/src/shared/`)가 들어 있다. B는 같은 일을 `@smithy/core`에 맡긴다.

D에서는 B가 AWS 전제를 걷어내려고 쓴 코드가 모두 필요 없다. `omitSdkHeaders`, `ignoreConfiguredEndpointUrls`, 빈 XML 코덱, 부모 예외 이름 규칙이 그렇다. 요청 한 건의 흐름은 `fetch/src/shared/http.ts` 한 파일에서 위에서 아래로 읽힌다.

D가 B보다 못한 점은 다음과 같다.

1. 미들웨어 스택이 없다. 트레이싱이나 메트릭은 주입한 `fetch`를 감싸서 넣을 수 있다. 직렬화 전후에 끼어들려면 클라이언트 코드를 고쳐야 한다.
2. 연결 풀(keepAlive, 최대 연결 수, 프록시)을 설정할 수 없다. Node 전역 `fetch`의 기본 풀을 쓴다. 설정하려면 `undici` 의존성이 필요하다.
3. 재시도 토큰 버킷, `Retry-After`, 429 재시도가 없다. 긴 장애는 워커가 맡으므로 SDK 재시도는 짧게 두는 편이 맞다.
4. 필드 표, 경로, 민감 필드 목록이 클라이언트마다 상수로 흩어져 있다. B는 스키마 한 곳에서 직렬화, 역직렬화, 로그 마스킹을 모두 뽑는다. D는 이 셋을 사람이 맞춰야 한다.

B는 스키마에 없는 필드를 직렬화할 때 버린다. D도 같게 만들었다. 호출하는 쪽이 DB 문서를 통째로 넘겨도 `_id`나 다른 개인정보가 emon으로 나가지 않는다. hist는 `itemFields`, otp와 substitute-auth는 form 필드 표에 있는 것만 보낸다.

### 미들웨어 비교

trace 서비스가 emon 호출을 이벤트로 받으려면 오퍼레이션 이름, 시도 번호, 예외 종류가 필요하다. 이 셋은 SDK 안에서만 알 수 있다. 같은 이벤트를 내는 `withTraceEvents`를 B와 D에 각각 만들었다. traceId는 앱이 `AsyncLocalStorage`에서 꺼내 넘기고, SDK는 traceId도 trace 서비스도 모른다. traceId는 emon으로 보내지 않는다.

```ts
// B
client.middlewareStack.use(getTraceEventsPlugin({ emit, getTraceId }));

// D
new EmonHistClient({ environment, credentials, middleware: [withTraceEvents({ emit, getTraceId })] });
```

503 뒤에 200이 오면 시도 이벤트 2개와 호출 이벤트 1개가 나간다. 이벤트에는 입력, 출력, 헤더, apiKey를 싣지 않는다. `emit`이 실패해도 emon 호출 결과는 바뀌지 않는다.

| 항목 | B | D |
|---|---|---|
| `withTraceEvents` 코드 | 125줄 | 91줄 |
| 미들웨어 체인 | `@smithy/core`에 있다 | 새로 51줄, 기존 코드 수정 약 40줄 |
| 기능 하나를 붙이는 총비용 | 약 128줄 | 약 186줄 |
| 새 `@internal` 의존 | `getSmithyContext().operationSchema` | 없음 |
| 미들웨어가 보는 것 | 원본 입력, 요청 헤더(apiKey 포함) | 마스킹한 입력, 결과 요약 |
| 미들웨어가 던진 예외 | 호출을 실패시킨다 | 삼키고 경고만 남긴다 |

B에서 만들며 걸린 점은 다음과 같다.

1. 컨텍스트의 `commandName`은 클래스 이름(`PostScoreHistCommand`)이다. 오퍼레이션 이름은 `@internal`인 `operationSchema`에서 꺼내야 한다.
2. smithy는 시도 번호를 `amz-sdk-request` 헤더에 싣는데, `omitSdkHeaders`가 이 헤더를 지운다. 시도 번호를 직접 센다.
3. 재시도 안쪽에 끼우려면 finalizeRequest 단계에 `priority: "low"`로 넣어야 한다. 해석된 예외를 보려면 deserialize가 더 안쪽이라는 순서를 알아야 한다.
4. 어떤 미들웨어든 원본 입력과 apiKey 헤더를 볼 수 있고, 예외를 던지면 emon 호출이 실패한다. `withTraceEvents`는 그러지 않게 만들었을 뿐, 구조가 막아 주지는 않는다.

### 생성기 실험

손코드(B)에서 `commands/`, `schemas/`, `models/`, `Emon*Client.ts` 같은 파일은 원래 Smithy 생성기가 만드는 코드를 손으로 흉내 낸 것이다. hist를 Smithy 모델(`../smithy/model/hist.smithy`)로 정의하고 smithy-typescript 생성기로 클라이언트를 만들어(`../src/hist/`), 손코드의 부품(`EmonJsonProtocol`, 인증 헤더, 환경 가드, 로거)을 꽂아 봤다.

생성기는 Java 플러그인 없이 표준 그대로 쓸 수 있다. 우리 프로토콜과 미들웨어는 생성된 클라이언트에 실행 시점 설정(`protocol`, `middlewareStack`)으로 꽂는다. 손코드의 hist 테스트 9개가 그대로 통과하고, AWS 장치가 새어 들어오지 않는지 확인하는 테스트 4개도 통과한다.

| 항목 | 손코드 (`handwritten/src/hist`) | 생성기 (`../src/hist/`) |
|---|---|---|
| 사람이 쓰는 것 | 생성 코드 모양 전부 | `.smithy` 모델 123줄, 연결 코드 74줄 |
| 생성된 TS | 없음 | 20개 파일, 1,231줄 |
| API 하나 추가 | 파일 5개, 약 75줄 | 모델 몇 줄 |

쓴 도구는 Smithy CLI 1.74.1과 smithy-typescript-codegen 0.56.0이다. 생성 결과가 요구하는 런타임은 `@smithy/core ^3.41.1`이라 고정 버전 3.42.1과 맞는다. 생성기는 Java로 돌지만 Smithy CLI 배포판(약 44MB)에 Java 실행 환경(Java 25)이 들어 있어서 JDK를 따로 설치하지 않아도 된다.

생성된 Command와 스키마는 손코드와 모양이 같다. 다른 점은 다음과 같다.

1. 스키마 문자열이 상수로 압축돼 사람이 읽기 어렵다. 사람은 `.smithy` 모델만 읽는다.
2. 생성된 Client에는 손코드에서 걷어낸 인증 스킴, 서명 미들웨어 틀, 런타임 확장, `AWS_MAX_ATTEMPTS`와 `AWS_RETRY_MODE` 환경변수 읽기가 다시 들어 있다. 연결 코드가 `maxAttempts`, `retryMode`, `ignoreConfiguredEndpointUrls`를 직접 정해서 막는다.
3. import 경로에 확장자가 없다. Node ESM으로 빌드하면 오류가 86개 나고, CommonJS로 빌드하면 오류가 없다. aws-sdk-js-v3도 Node용으로는 CommonJS 빌드를 낸다.

Java 플러그인 없이 쓰는 대가로 연결 코드에 우회가 두 개 있다.

1. 생성기를 통과시키려고 모델에 표준 프로토콜 표시(`@rpcv2Json`)를 달았다. 실제로는 실행 시점에 `EmonJsonProtocol`로 바꿔 끼운다. 모델만 읽으면 emon이 rpcv2Json이라고 오해할 수 있다.
2. 생성 결과에 커스텀 트레이트 `@emonTestPath`의 값이 나오지 않는다. 연결 코드가 생성된 스키마 배열을 불러온 직후 값을 채운다. 생성기 버전이 바뀌면 조용히 깨질 수 있다.

두 우회가 필요한 이유는 다음과 같다.

1. smithy-typescript-codegen 0.56.0에 들어 있는 프로토콜 생성기는 `rpcv2Json`과 `rpcv2Cbor` 둘뿐이다. 우리가 정의한 프로토콜만 달면 생성은 경고만 내고 끝나지만, Command의 직렬화 함수가 `No supported protocol was found`를 던지는 빈 함수로 나온다. 실행 시점에 프로토콜을 꽂을 자리가 없어진다.
2. 스키마에 들어가는 트레이트는 허용 목록(`http`, `jsonName`, `sensitive`, `error`, `httpError` 등)뿐이다. 프로토콜 정의에 커스텀 트레이트를 올리면 키는 들어오지만 값은 `void 0`이다. 값을 내보내는 일은 생성기 확장점(`SchemaTraitExtension`)에 맡겨져 있다.

Java 플러그인으로 두 우회를 없앤다면 아래가 필요하다고 추정한다. 구현해 보지는 않았다.

1. emon 프로토콜 생성기와 런타임 기본 프로토콜을 `EmonJsonProtocol`로 내보내는 `TypeScriptIntegration`: 약 150~300줄
2. 커스텀 트레이트 값을 내보내는 `SchemaTraitExtension`: 약 30~60줄
3. 이를 jar로 빌드해 사내 Maven 저장소에 올리고 `smithy-build.json`의 의존성으로 불러오는 과정

생성 결과에 그대로 남겨 둔 것도 있다. 지금은 해롭지 않다고 봤지만 도입할 때 정해야 한다.

1. 인증 스킴 없는(noAuth) 인증 플러그인 두 개와 런타임 확장
2. 메서드형 클라이언트 `EmonHist.ts`. 손코드에서는 호출 방식을 Command 하나로 통일하려고 뺐다
3. Node 버전 경고(`emitWarningIfUnsupportedVersion`)와 `defaultsMode` 해석
4. 응답 메타데이터를 만들 때 `x-amzn-*` 헤더를 읽는 동작. 손코드에도 있다

sigv4, region, user-agent는 생성 결과에 들어오지 않았다.

이번 실험은 hist 하나만 다뤘다. otp(form 요청, JSON 응답)와 substitute-auth(form 요청, XML 응답)도 같은 방식으로 풀리는지는 확인하지 않았다.

### 선택

생성기(A)로 간다. 손코드(B)의 장점(스키마 하나로 직렬화, 필드 걸러 내기, 로그 마스킹을 정함, 미들웨어 스택, `NodeHttpHandler`, 재시도 토큰 버킷)은 그대로 가져가면서, B의 가장 큰 위험 두 가지를 생성기가 지운다.

1. 스키마 숫자 배열을 사람이 손으로 쓰지 않는다. 사람은 `.smithy` 모델만 고친다.
2. `@internal` API에 기대는 코드는 생성된 코드다. 생성기와 런타임 버전을 맞춰 다시 생성하면 내부 API 변경을 생성기가 따라간다.

생성만 할 때는 JDK가 필요 없다. 우회 두 개를 없애려고 생성기에 Java 플러그인을 붙이면 그 플러그인을 빌드할 때 JDK가 필요한데, 팀이 JDK에 익숙해서 이 비용은 작다. `.smithy` 모델은 그대로 emon API 명세 문서가 된다.

손코드에서 가져가는 것은 생성기 바깥의 부품이다. `protocols/`, `hist/auth`, `hist/environment`, `otp/retry`, `shared/`가 그렇다. 손으로 쓴 생성 코드 모양(`commands/`, `schemas/`, `models/` 등)은 생성 결과로 바뀐다. 이 저장소의 손코드는 생성된 코드를 읽는 참고서로 남긴다.

도입 전에 정할 것은 다음과 같다.

1. 우회 두 개를 Java 플러그인으로 없앨지, 연결 코드로 둘지. 모델을 emon API 명세로 삼으려면 모델이 실제와 다른 프로토콜을 말하면 안 되므로 플러그인 쪽이 맞다
2. otp와 substitute-auth도 생성기로 만들 수 있는지 먼저 확인할지
3. 생성 코드를 저장소에 커밋할지. 커밋하면 일반 CI와 개발 환경에 Smithy CLI가 필요 없고, 생성기를 올릴 때 바뀐 코드를 diff로 리뷰할 수 있다. 대신 모델과 생성 결과가 일치하는지 보는 CI 잡 하나에만 Smithy CLI가 필요하다
4. 패키지를 CommonJS로 낼지
5. 생성기(smithy-typescript-codegen)와 `@smithy/core` 버전을 함께 고정하고 올리는 방법

손코드에서 정한 장치 중 아래는 그대로 둔다.

1. 미들웨어는 관측 전용으로 하고, 예외를 삼키는 감싸개를 거쳐서만 등록한다.
2. 손으로 쓴 부품이 기대는 `@internal` 동작(예: `getSmithyContext().operationSchema`)에는 계약 테스트를 둔다.
3. 팀원 한 명이 "새 emon API 추가하는 법" 문서만 보고 모델에 API 하나를 추가해 본다.

## 미결 사항

실제 SDK로 옮기기 전에 확인해야 한다.

1. IE001, CE001~CE003은 지금 `InvalidOtpException`(`$fault: client`)으로 만들었다. 그런데 기존 연동 코드는 이 코드를 OTP 입력 오류가 아니라 emon 쪽 서버 오류로 다룬다. 서버 오류로 다시 모델링하고 이름도 바꿔야 한다.
2. 기존 연동 코드는 AP009가 아닌 OTP `FAIL` 응답을 예외가 아니라 데이터로 돌려준다. SDK는 모든 `FAIL`을 예외로 던지므로, 옮길 때 호출하는 쪽의 분기를 고쳐야 한다.
3. hist도 HTTP 200 안에 `status: FAIL`이 올 수 있다. 아직 모델링하지 않았다.
4. hist의 401 응답(`EmonHistUnauthorizedException`)은 emon이 실제로 401을 주는지 확인하지 않고 넣었다.
5. `m_retCD`에 들어가는 값이 기존 연동 코드의 호출하는 곳마다 다르다(숫자, 문자열). emon 스펙에서 이 필드의 뜻을 확인해야 한다.
6. 대체인증 결과 전송이 멱등한지 모른다. emon이 `m_trnID`로 중복을 걸러 주지 않으면, 타임아웃 뒤 재시도할 때 기록이 두 번 남을 수 있다.
7. RetVal 102의 `$fault`를 client로 두었지만 근거는 없다. 4xx 응답을 client 예외로 처리한 것도 PoC에서 정한 것이다.
8. 실제 소켓을 타는 `NodeHttpHandler` 경로와 실제 emon 응답은 검증하지 않았다. 테스트는 가짜 핸들러만 쓴다.
9. 스키마와 에러 등록이 모듈을 불러올 때 실행된다. `sideEffects: false`와 번들러의 트리 셰이킹이 부딪칠 수 있는데 확인하지 않았다.
10. 서버별 사용의 그림은 운영 서버가 emon을 직접 호출해도 된다는 전제로 그렸다. emon에 IP 화이트리스트나 호출 쿼터가 있으면 호출을 데이터 처리 서버 한 곳으로 모아야 한다.
11. 전송 대기 기록 테이블을 운영 서버가 쓰고 데이터 처리 서버가 읽는다. 두 서버가 DB로 묶이므로 테이블 소유자를 정해야 한다.
12. `LEASE_MS`는 SDK 요청 타임아웃보다 길어야 한다. 짧으면 응답을 기다리는 사이 다른 인스턴스가 같은 기록을 또 보낸다. 6번의 멱등성이 확인되지 않으면 이 경우 emon에 기록이 두 번 남을 수 있다.
13. emon이 늦게 온 대체인증 기록을 언제까지 받아 주는지 모른다. `MAX_ATTEMPTS`, 백오프 간격, 포기 알림 시점은 이 마감과 emon 일일 점검 시각에 맞춰 정해야 한다.

## 실행

저장소 루트에서 돌린다.

```bash
pnpm labs:typecheck
pnpm labs:test
```

테스트는 가짜 `requestHandler`(fetch는 가짜 `fetch`)만 쓰고 네트워크를 타지 않는다. 손코드는 이제 빌드하지 않는다. `handwritten/smoke-exports.mjs`는 손코드를 패키지로 낼 때 쓰던 확인 스크립트다.
