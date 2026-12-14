// 빌드 산출물(dist-es)을 package.json exports 서브패스로 불러올 수 있는지 확인한다. (네트워크 호출 없음)
// 사용: pnpm build && node scripts/smoke-exports.mjs
import assert from "node:assert/strict";

const pkg = process.argv[2] ?? "emon-sdk";

const hist = await import(`${pkg}/hist`);
const otp = await import(`${pkg}/otp`);
const sub = await import(`${pkg}/substitute-auth`);

for (const name of ["EmonHistClient", "PostScoreHistCommand", "PostUserHistCommand", "EmonHistValidationException", "EmonHistServiceException"]) {
  assert.equal(typeof hist[name], "function", `hist.${name}`);
}
for (const name of ["EmonOtpClient", "VerifyOtpCommand", "OtpAttemptLimitExceededException", "InvalidOtpException"]) {
  assert.equal(typeof otp[name], "function", `otp.${name}`);
}

for (const name of ["EmonSubstituteAuthClient", "PostSubstituteAuthCommand", "SubstituteAuthRejectedException", "EmonSubstituteAuthServiceException"]) {
  assert.equal(typeof sub[name], "function", `substitute-auth.${name}`);
}

const histClient = new hist.EmonHistClient({
  credentials: { apiKey: "test-key", creditUser: "test-user" },
  environment: "test",
});
assert.equal(typeof histClient.send, "function");
assert.equal(histClient.config.requestHandler.constructor.name, "NodeHttpHandler");
const otpClient = new otp.EmonOtpClient({ environment: "production" });
const subClient = new sub.EmonSubstituteAuthClient({ environment: "production" });
for (const c of [histClient, otpClient, subClient]) c.destroy();

// exports 에 없는 경로는 막혀야 한다.
await assert.rejects(import(`${pkg}/dist-es/hist/index.js`), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
await assert.rejects(import(`${pkg}`), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });

console.log("OK: hist/otp/substitute-auth 서브패스 import 및 인스턴스 생성 확인");
