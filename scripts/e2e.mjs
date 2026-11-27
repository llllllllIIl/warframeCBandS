import { _electron } from "playwright";
import { expect } from "@playwright/test";
import electronBinary from "electron";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const userData = await mkdtemp(path.join(os.tmpdir(), "wfm-e2e-"));
const output = path.join(root, "artifacts");
await mkdir(output, { recursive: true });
const env = { ...process.env, WFM_TEST_MODE: "1", WFM_DATA_DIR: userData };
delete env.ELECTRON_RUN_AS_NODE;
const application = await _electron.launch({
  executablePath: process.env.WFM_EXE || electronBinary,
  args: process.env.WFM_EXE ? ["--demo"] : [".", "--demo"],
  cwd: root,
  env,
  timeout: 30000,
});
const errors = [],
  checks = [];
let previousClipboard = null;
const addCheck = (message) => {
  checks.push(message);
  console.log("PASS:", message);
};
try {
  const page = await application.firstWindow();
  page.setDefaultTimeout(10000);
  await page.evaluate(() => window.market.settings({ theme: "light" }));
  previousClipboard = await application.evaluate(({ clipboard }) =>
    clipboard.readText(),
  );
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1600, 1180),
  );
  await expect(
    page.getByText("Stai esplorando la modalità demo."),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).not.toHaveCount(0);
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  expect(
    await page.locator(".recharts-area-curve").first().getAttribute("d"),
  ).toMatch(/^M/);
  expect(
    await page.evaluate(() => ({
      require: typeof window.require,
      process: typeof window.process,
    })),
  ).toEqual({ require: "undefined", process: "undefined" });
  addCheck("Avvio desktop, isolamento del renderer, demo e grafico");

  await page.getByLabel("Filtra oggetti").fill("Arcane Energize");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator(".seller-name")).toHaveCount(2);
  await page.getByLabel("Ordina offerte").selectOption("price");
  await expect(
    page.locator("tbody tr").first().locator(".price"),
  ).toContainText("72");
  await page
    .locator("tbody tr")
    .filter({ hasText: "Demo_Seller_0_1" })
    .getByRole("button", { name: "Buy", exact: true })
    .click();
  await expect(page.locator(".whisper")).toContainText("/w Demo_Seller_0_1");
  await expect(page.locator(".whisper")).toContainText("for 80 platinum");
  await page.getByLabel("Chiudi messaggio", { exact: true }).click();
  await page.getByLabel("Budget massimo offerte").fill("75");
  await page.getByRole("button", { name: "Applica", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator(".seller-name")).toContainText("Demo_Seller_0_0");
  await page.getByLabel("Budget massimo offerte").fill("10000");
  await page.getByRole("button", { name: "Applica", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByLabel("Ordina offerte").selectOption("discount");
  await page.getByLabel("Filtra oggetti").fill("");
  addCheck(
    "Più venditori sotto prezzo, acquisto del venditore selezionato, budget e ordinamento",
  );

  await page.getByLabel("Cerca nel catalogo").fill("Arcane Energize");
  await page
    .locator(".search-results")
    .getByRole("button", { name: /Arcane Energize/ })
    .click();
  await expect(page.locator(".detail-item h2")).toHaveText("Arcane Energize");
  await page.getByRole("button", { name: "7g", exact: true }).click();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await page.getByRole("button", { name: "30g", exact: true }).click();
  await page.getByLabel("Segui oggetto selezionato", { exact: true }).click();
  await page.getByRole("button", { name: /^Watchlist/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  addCheck(
    "Ricerca catalogo, selezione oggetto, intervalli del grafico e watchlist",
  );

  await page
    .locator("tbody tr")
    .filter({ hasText: "Arcane Energize" })
    .filter({ hasText: "Rango 0" })
    .getByRole("button", { name: "Buy" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const buyMessage = await page.locator(".whisper").innerText();
  expect(buyMessage).toContain("want to buy: Arcane Energize (rank 0)");
  expect(buyMessage).toContain("[DEMO warframeCB&S]");
  await page
    .getByRole("button", { name: "Copia messaggio", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /Copiato/ })).toBeVisible();
  expect(
    await application.evaluate(({ clipboard }) => clipboard.readText()),
  ).toBe(buyMessage);
  await page.getByLabel("Chiudi messaggio", { exact: true }).click();
  addCheck("Buy, anteprima esplicita demo e copia effettiva negli appunti");

  await page.getByLabel("Flash sell", { exact: true }).click();
  await expect(page.locator(".whisper")).toContainText(
    "want to sell: Arcane Energize (rank 0) for 69 platinum",
  );
  await page
    .getByRole("button", { name: "Copia messaggio", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /Copiato/ })).toBeVisible();
  expect(
    await application.evaluate(({ clipboard }) => clipboard.readText()),
  ).toContain("want to sell:");
  await page.getByLabel("Chiudi messaggio", { exact: true }).click();
  await page.getByLabel("Variante oggetto").selectOption({ label: "Rango 5" });
  await expect(page.getByLabel("Flash sell", { exact: true })).toBeDisabled();
  await page.getByLabel("Variante oggetto").selectOption({ label: "Rango 0" });
  addCheck("Flash sell al miglior compratore e isolamento tra ranghi");

  await page.getByRole("button", { name: "Liquidità", exact: true }).click();
  await expect(page.locator("tbody tr")).not.toHaveCount(0);
  await expect(
    page.locator("tbody tr").first().locator(".liquidity"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Catalogo", exact: true }).click();
  await expect(page.locator(".catalog-row")).toHaveCount(12);
  await page.getByLabel("Filtra oggetti").fill("revenant");
  await expect(page.locator(".catalog-row")).toHaveCount(1);
  addCheck("Classifica liquidità e filtro dell’intero catalogo");

  await page.getByRole("button", { name: "Impostazioni", exact: true }).click();
  await expect(page.getByLabel("Valore minimo di riferimento")).toHaveValue(
    "20",
  );
  await expect(page.getByLabel("Oggetti attivi per ciclo")).toHaveValue("80");
  await expect(page.getByLabel("Modalità di ricerca")).toHaveValue("focused");
  await page.getByLabel("Modalità di ricerca").selectOption("all");
  await page.getByLabel("Oggetti attivi per ciclo").fill("40");
  await page.getByRole("button", { name: "Salva impostazioni" }).click();
  await expect
    .poll(() =>
      page
        .evaluate(() => window.market.state())
        .then((s) => s.settings.scanMode),
    )
    .toBe("all");
  await expect(
    page.getByRole("button", { name: "Salva impostazioni" }),
  ).toBeEnabled();
  await expect(page.getByLabel("Modalità di ricerca")).toHaveValue("all");
  await page.getByLabel("Modalità di ricerca").selectOption("focused");
  await page.getByLabel("Oggetti attivi per ciclo").fill("80");
  await page.getByRole("button", { name: "Salva impostazioni" }).click();
  await expect
    .poll(() =>
      page
        .evaluate(() => window.market.state())
        .then((s) => s.settings.scanMode),
    )
    .toBe("focused");
  await expect(
    page.getByRole("button", { name: "Salva impostazioni" }),
  ).toBeEnabled();
  addCheck(
    "Soglia predefinita 20 pl e scelta tra ciclo rapido da 80 oggetti e catalogo completo",
  );
  await page.getByLabel("Sconto minimo", { exact: false }).fill("95");
  await page.getByRole("button", { name: "Salva impostazioni" }).click();
  await expect(page.getByText("Impostazioni aggiornate.")).toBeVisible();
  await page.getByRole("button", { name: /^Opportunità/ }).click();
  await expect(
    page.getByText("Nessuna offerta con questi filtri."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Impostazioni", exact: true }).click();
  await page.getByLabel("Sconto minimo", { exact: false }).fill("20");
  await page.getByRole("button", { name: "Salva impostazioni" }).click();
  await expect(page.getByText("Impostazioni aggiornate.")).toBeVisible();
  await page.getByRole("button", { name: /^Opportunità/ }).click();
  await expect(page.locator("tbody tr")).not.toHaveCount(0);
  addCheck("Modifica dei filtri e stato vuoto corretto");

  await page.getByRole("button", { name: "Pausa", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Avvia monitor", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Avvia monitor", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pausa", exact: true }),
  ).toBeVisible();
  const desktop = await page.evaluate(() => ({
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(desktop.scrollWidth).toBeLessThanOrEqual(desktop.viewport);
  await page
    .getByRole("button", { name: "Chiudi notifica" })
    .click()
    .catch(() => {});
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: path.join(output, "desktop-demo.png"),
    fullPage: true,
  });
  await mkdir(path.join(root, "docs", "assets"), { recursive: true });
  await page.screenshot({
    path: path.join(root, "docs", "assets", "desktop-demo.png"),
    fullPage: true,
  });
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1140, 850),
  );
  const compact = await page.evaluate(() => ({
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(compact.scrollWidth).toBeLessThanOrEqual(compact.viewport);
  await page.screenshot({
    path: path.join(output, "desktop-compact.png"),
    fullPage: true,
  });
  addCheck("Pausa/ripresa e layout a 1600 e 1140 pixel");
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1600, 1180),
  );
  await page.evaluate(() => window.market.settings({ theme: "light" }));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Attiva tema scuro", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const palette = await page.evaluate(() => {
    const main = getComputedStyle(document.querySelector(".main-shell"));
    const panel = getComputedStyle(document.querySelector(".panel"));
    const heading = getComputedStyle(document.querySelector("h1"));
    return {
      canvas: main.backgroundColor,
      surface: panel.backgroundColor,
      text: heading.color,
    };
  });
  expect(palette).toEqual({
    canvas: "rgb(17, 27, 38)",
    surface: "rgb(25, 38, 52)",
    text: "rgb(228, 237, 244)",
  });
  await page.screenshot({
    path: path.join(output, "desktop-demo-dark.png"),
    fullPage: true,
  });
  await page.screenshot({
    path: path.join(root, "docs", "assets", "desktop-demo-dark.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Impostazioni", exact: true }).click();
  await expect(page.getByLabel("Tema", { exact: true })).toHaveValue("dark");
  await expect(
    page.getByLabel("Abilita storico legacy v1 (opzionale)", { exact: true }),
  ).not.toBeChecked();
  await page.getByLabel("Tema", { exact: true }).selectOption("system");
  await page
    .getByRole("button", { name: "Salva impostazioni", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Salva impostazioni", exact: true }),
  ).toBeEnabled();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  addCheck(
    "Tema scuro completo, preferenza chiaro/scuro/sistema e storico legacy disattivato inizialmente",
  );
  expect(errors).toEqual([]);
  await writeFile(
    path.join(output, "e2e-report.json"),
    JSON.stringify(
      { passed: true, packaged: Boolean(process.env.WFM_EXE), checks, errors },
      null,
      2,
    ),
  );
  console.log(
    `PASS: ${checks.length} scenari desktop. Screenshot in artifacts/.`,
  );
  for (const check of checks) console.log(`  ✓ ${check}`);
} catch (error) {
  const page = await application.firstWindow().catch(() => null);
  await page
    ?.screenshot({ path: path.join(output, "e2e-failure.png"), fullPage: true })
    .catch(() => {});
  console.error(error);
  if (errors.length) console.error("Renderer:", errors);
  process.exitCode = 1;
} finally {
  if (previousClipboard != null)
    await application
      .evaluate(
        ({ clipboard }, text) => clipboard.writeText(text),
        previousClipboard,
      )
      .catch(() => {});
  await application.close();
  // Only remove the newly created test directory, after validating its resolved boundary.
  const resolved = path.resolve(userData);
  if (
    path.dirname(resolved) === path.resolve(os.tmpdir()) &&
    path.basename(resolved).startsWith("wfm-e2e-")
  )
    await rm(resolved, { recursive: true, force: true });
}
