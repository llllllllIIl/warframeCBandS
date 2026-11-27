// Read-only, opt-in live smoke check. Not part of deterministic CI.
import { _electron } from "playwright";
import electronBinary from "electron";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";

const userData = await mkdtemp(path.join(os.tmpdir(), "wfm-live-ui-"));
const env = { ...process.env, WFM_TEST_MODE: "1", WFM_DATA_DIR: userData };
delete env.ELECTRON_RUN_AS_NODE;
const application = await _electron.launch({
  executablePath: process.env.WFM_EXE || electronBinary,
  args: process.env.WFM_EXE ? [] : ["."],
  env,
  timeout: 30000,
});
try {
  const page = await application.firstWindow();
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1600, 1180),
  );
  await page.evaluate(() => window.market.control("resume"));
  let state;
  for (let i = 0; i < 120; i++) {
    state = await page.evaluate(() => window.market.state());
    if (!state.loading && (state.error || state.catalogCount > 0)) break;
    await delay(500);
  }
  if (!state.error && !state.catalogCount)
    throw new Error("No completed live API response within 60 seconds.");
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/live-state.json",
    JSON.stringify(
      {
        mode: state.mode,
        enabled: state.enabled,
        error: state.error,
        catalogCount: state.catalogCount,
      },
      null,
      2,
    ),
  );
  if (state.mode !== "live")
    throw new Error("The live check must not switch to demo.");
  if (state.error)
    await page.locator(".error-banner").waitFor({ state: "attached" });
  if (state.error) {
    if (state.error.code === "BLOCKED" && state.enabled)
      throw new Error("A blocked monitor must stop.");
    console.log(
      `LIVE UNAVAILABLE (${state.error.code}): ${state.error.message}`,
    );
    console.log(
      "Verified: visible error, no demo substitution, no fabricated market data.",
    );
  } else
    console.log(
      `LIVE CATALOG OK: ${state.catalogCount} items. Orders/history need separate verification.`,
    );
} finally {
  await application.close();
  const target = path.resolve(userData);
  if (
    path.dirname(target) === path.resolve(os.tmpdir()) &&
    path.basename(target).startsWith("wfm-live-ui-")
  )
    await rm(target, { recursive: true, force: true });
}
