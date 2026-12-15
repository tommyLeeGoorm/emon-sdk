#!/usr/bin/env bash
# Smithy 모델(smithy/model)에서 hist 클라이언트 코드를 다시 만들어 src/hist/generated 에 둔다.
# Smithy CLI 가 PATH 에 있어야 한다(brew install smithy-cli). 다른 위치의 CLI 는 SMITHY=<경로> 로 지정한다.
set -euo pipefail

cd "$(dirname "$0")/../smithy"
"${SMITHY:-smithy}" build

out=../src/hist/generated
rm -rf "$out"
cp -r build/source/typescript-codegen/src "$out"
# 브라우저와 React Native 용 설정은 쓰지 않는다.
rm "$out/runtimeConfig.browser.ts" "$out/runtimeConfig.native.ts"
