import test from "node:test";
import assert from "node:assert/strict";
import { signingConfiguration } from "../scripts/signing.mjs";

test("signed releases fail before packaging when no certificate is configured", () => {
  assert.throws(() => signingConfiguration(true, {}), /WIN_CSC_LINK/);
  assert.equal(signingConfiguration(false, {}).win.signExecutable, false);
});
test("a configured certificate enables SHA-256 signing; signed builds require successful signing", () => {
  const config = signingConfiguration(true, {
    WIN_CSC_LINK: "configured-outside-repository",
  });
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.win.signExecutable, true);
  assert.deepEqual(config.win.signtoolOptions.signingHashAlgorithms, [
    "sha256",
  ]);
  assert.ok(config.win.signtoolOptions.rfc3161TimeStampServer);
});
