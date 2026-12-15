#!/usr/bin/env bash
# Smithy 모델(smithy/model)에서 hist 클라이언트 코드를 다시 만들어 src/hist/generated 에 둔다.
# Smithy CLI 가 PATH 에 있어야 한다(brew install smithy-cli). 다른 위치의 CLI 는 SMITHY=<경로> 로 지정한다.
set -euo pipefail

cd "$(dirname "$0")/../smithy"
smithy="${SMITHY:-smithy}"

# CLI 버전이 다르면 모델이 같아도 생성 코드가 달라질 수 있다. 팀이 같은 버전으로 생성하도록 막는다.
required="$(tr -d '[:space:]' < smithy-cli-version)"
actual="$("$smithy" --version)"
if [ "$actual" != "$required" ]; then
  echo "Smithy CLI $required 이 필요한데 지금은 $actual 입니다." >&2
  echo "팀이 CLI 를 올리기로 했다면 smithy/smithy-cli-version 을 바꾸고 다시 생성한 뒤 diff 를 확인하세요." >&2
  exit 1
fi

"$smithy" build

out=../src/hist/generated
rm -rf "$out"
cp -r build/source/typescript-codegen/src "$out"
# 브라우저와 React Native 용 설정은 쓰지 않는다.
rm "$out/runtimeConfig.browser.ts" "$out/runtimeConfig.native.ts"
