// 빌드 산출물(dist-cjs)을 package.json exports 서브패스로 불러올 수 있는지 확인한다. (네트워크 호출 없음)
// 사용: pnpm build && pnpm smoke
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const pkg = process.argv[2] ?? "emon-sdk";
const require = createRequire(import.meta.url);

// CommonJS 앱(NestJS 등)은 require 로, ESM 앱은 import 로 부른다. 둘 다 같은 이름을 내보내야 한다.
const fromRequire = require(`${pkg}/hist`);
const fromImport = await import(`${pkg}/hist`);

const names = [
  "EmonHistClient",
  "PostScoreHistCommand",
  "PostUserHistCommand",
  "EmonHistValidationException",
  "EmonHistUnauthorizedException",
  "EmonHistServiceException",
  "EmonHistEnvironmentGuardException",
];
for (const hist of [fromRequire, fromImport]) {
  for (const name of names) assert.equal(typeof hist[name], "function", `hist.${name}`);
}

const client = new fromRequire.EmonHistClient({
  credentials: { apiKey: "test-key", creditUser: "test-user" },
  environment: "test",
});
assert.equal(typeof client.send, "function");
assert.equal(client.config.requestHandler.constructor.name, "NodeHttpHandler");
client.destroy();

// exports 에 없는 경로는 막혀야 한다.
assert.throws(() => require(`${pkg}/dist-cjs/hist/index.js`), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
await assert.rejects(import(`${pkg}`), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });

console.log("OK: hist 서브패스 require, import 및 인스턴스 생성 확인");
