import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  net,
  nativeTheme,
  Notification,
  protocol,
  session,
  shell,
} from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { writeFile } from "node:fs/promises";
import { MarketClient } from "../src/core/api.js";
import { MarketEngine } from "../src/core/engine.js";
import { JsonStore } from "../src/core/store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dev = !app.isPackaged && process.argv.includes("--dev");
const testMode = process.env.WFM_TEST_MODE === "1";
if (testMode && process.env.WFM_DATA_DIR)
  app.setPath("userData", process.env.WFM_DATA_DIR);
app.setName("warframeCB&S");
app.setAppUserModelId("io.warframecbands.desktop");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

let window,
  engine,
  quitting = false;
const ownsLock = app.requestSingleInstanceLock();
if (!ownsLock) app.quit();
else {
  app.on("second-instance", () => {
    if (window) {
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
    }
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", (event) => {
    if (!engine || quitting) return;
    event.preventDefault();
    quitting = true;
    engine
      .close()
      .catch(() => {})
      .finally(() => app.quit());
  });
  await app.whenReady();
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    if (url.hostname !== "ui" || request.method !== "GET")
      return new Response("Forbidden", { status: 403 });
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response("Bad path", { status: 400 });
    }
    const target = path.resolve(root, "dist", `.${pathname}`);
    const relative = path.relative(path.join(root, "dist"), target);
    if (relative.startsWith("..") || path.isAbsolute(relative))
      return new Response("Forbidden", { status: 403 });
    return net.fetch(pathToFileURL(target).href);
  });
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  engine = new MarketEngine(
    new MarketClient(),
    new JsonStore(app.getPath("userData")),
    {
      demo: process.argv.includes("--demo"),
      notify: (analysis) => {
        if (Notification.isSupported())
          new Notification({
            title: `Opportunità · ${analysis.item.name}`,
            body: `${analysis.bestSell.platinum} pl · ${Math.round(analysis.discount)}% sotto il riferimento`,
          }).show();
      },
    },
  );
  await engine.initialize();
  nativeTheme.themeSource = engine.settings.theme;
  window = new BrowserWindow({
    title: "warframeCB&S",
    width: 1520,
    height: 1000,
    minWidth: 1140,
    minHeight: 760,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#111b26" : "#f5f7f9",
    show: false,
    autoHideMenuBar: true,
    icon: path.join(root, "electron", "icon.png"),
    webPreferences: {
      preload: path.join(root, "electron", "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  engine.on("state", (state) => {
    if (window && !window.isDestroyed()) {
      if (nativeTheme.themeSource !== state.settings.theme)
        nativeTheme.themeSource = state.settings.theme;
      window.setBackgroundColor(
        nativeTheme.shouldUseDarkColors ? "#111b26" : "#f5f7f9",
      );
      window.webContents.send("market:changed", state);
    }
  });
  function handle(channel, fn) {
    ipcMain.handle(channel, async (event, payload) => {
      try {
        if (
          !window ||
          event.sender !== window.webContents ||
          event.senderFrame !== window.webContents.mainFrame
        )
          throw new Error("Richiesta non autorizzata.");
        const sender = new URL(event.senderFrame.url);
        if (
          !(sender.protocol === "app:" && sender.hostname === "ui") &&
          !(dev && sender.origin === "http://127.0.0.1:5173")
        )
          throw new Error("Origine non autorizzata.");
        return { ok: true, value: await fn(payload) };
      } catch (error) {
        return {
          ok: false,
          error: error.message || "Operazione non riuscita.",
        };
      }
    });
  }
  handle("market:state", () => engine.snapshot());
  handle("market:rows", (filters) => engine.rows(filters));
  handle("market:search", (query) => engine.search(query));
  handle("market:detail", (request) => engine.detail(request));
  handle("market:settings", (patch) => engine.setSettings(patch));
  handle("market:control", (action) => {
    if (action === "pause") return engine.pause();
    if (action === "resume") return engine.start();
    throw new Error("Azione non valida.");
  });
  handle("market:mode", (mode) => engine.setMode(mode));
  handle("market:watch", (slug) => engine.toggleWatch(slug));
  handle("market:prepare", (request) => engine.prepareTrade(request));
  handle("market:copy", async (token) => {
    const message = await engine.validateCopy(token);
    clipboard.writeText(message);
    return true;
  });
  handle("market:open", async (slug) => {
    if (!engine.items.has(slug) || !/^[a-z0-9_]+$/.test(slug))
      throw new Error("Oggetto non valido.");
    await shell.openExternal(`https://warframe.market/items/${slug}`);
    return true;
  });
  handle("market:export", async (filters) => {
    const csvCell = (value) => {
      let text = String(value ?? "");
      if (/^[=+@-]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    let page = 0,
      all = [],
      batch;
    do {
      batch = engine.rows({ ...filters, page });
      all.push(...batch.rows);
      page++;
    } while (all.length < batch.total && page < 10000);
    const rows = [
      [
        "Modalità",
        "Oggetto",
        "Variante",
        "Piattaforma",
        "Crossplay",
        "Venditore",
        "Risparmio pl/lotto",
        "Prezzo lotto pl",
        "Unità per lotto",
        "Media chiusure 7g pl/unità",
        "Riferimento pl/unità",
        "Fonte riferimento",
        "Sconto %",
        "Volume medio/giorno dichiarato",
        "Liquidità",
        "Ultimo controllo UTC",
      ],
      ...all.map((a) => [
        engine.mode,
        a.item.name,
        a.variantLabel,
        engine.settings.platform,
        engine.settings.crossplay,
        a.bestSell?.user.name,
        a.saving == null ? null : a.saving * a.variant.perTrade,
        a.bestSell?.platinum,
        a.variant.perTrade,
        a.average,
        a.reference,
        a.referenceKind,
        a.discount,
        a.dailyVolume,
        a.liquidity,
        new Date(a.updatedAt).toISOString(),
      ]),
    ];
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: "Esporta il mercato osservato",
      defaultPath: `warframeCBandS-${engine.mode}-${new Date().toISOString().slice(0, 10)}.csv`,
      filters: [{ name: "CSV UTF-8", extensions: ["csv"] }],
    });
    if (!canceled && filePath)
      await writeFile(
        filePath,
        "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n"),
        "utf8",
      );
    return !canceled;
  });
  window.once("ready-to-show", () => {
    if (!testMode) window.show();
  });
  if (dev) await window.loadURL("http://127.0.0.1:5173");
  else await window.loadURL("app://ui/index.html");
  if (engine.settings.autoStart) void engine.start();
}
