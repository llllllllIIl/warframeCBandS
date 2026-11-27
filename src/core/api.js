import { setTimeout as delay } from "node:timers/promises";
import { VERSION } from "../shared/settings.js";

export class ApiError extends Error {
  constructor(message, code, status = 0) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export function retryAfterMs(value, now = Date.now()) {
  const seconds = Number(value);
  if (value && Number.isFinite(seconds))
    return Math.max(0, Math.min(120000, seconds * 1000));
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.min(120000, date - now)) : 0;
}

export class MarketClient {
  constructor({
    fetcher = globalThis.fetch,
    interval = 600,
    sleep = delay,
    now = Date.now,
  } = {}) {
    this.fetcher = fetcher;
    this.interval = interval;
    this.sleep = sleep;
    this.now = now;
    this.queue = [];
    this.running = false;
    this.lastStart = -Infinity;
    this.cooldownUntil = 0;
    this.requestCount = 0;
  }
  request(path, settings, priority = 0) {
    if (
      !/^\/v2\/(items|orders\/recent|orders\/item\/[a-z0-9_]+)$/.test(path) &&
      !/^\/v1\/items\/[a-z0-9_]+\/statistics$/.test(path)
    ) {
      return Promise.reject(
        new ApiError("Endpoint non consentito.", "INVALID_PATH"),
      );
    }
    if (path.startsWith("/v1/") && !settings.legacyHistory)
      return Promise.reject(
        new ApiError(
          "Storico legacy disattivato nelle impostazioni.",
          "LEGACY_DISABLED",
        ),
      );
    return new Promise((resolve, reject) => {
      this.queue.push({
        path,
        settings: { ...settings },
        priority,
        resolve,
        reject,
      });
      this.queue.sort((a, b) => b.priority - a.priority);
      void this.drain();
    });
  }
  async drain() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length) {
        const task = this.queue.shift();
        try {
          task.resolve(await this.perform(task));
        } catch (error) {
          task.reject(error);
        }
      }
    } finally {
      this.running = false;
    }
  }
  async perform({ path, settings }) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait =
        Math.max(this.lastStart + this.interval, this.cooldownUntil) -
        this.now();
      if (wait > 0) await this.sleep(wait);
      this.lastStart = this.now();
      this.requestCount++;
      let response;
      try {
        response = await this.fetcher(`https://api.warframe.market${path}`, {
          method: "GET",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          headers: {
            Accept: "application/json",
            "User-Agent": `warframeCBandS/${VERSION} (+https://github.com/llllllllIIl/warframeCBandS)`,
            Platform: settings.platform,
            Language: "en",
            ...(path.startsWith("/v2/")
              ? { Crossplay: String(settings.crossplay) }
              : {}),
          },
        });
      } catch (error) {
        if (attempt < 2) {
          this.cooldownUntil = this.now() + 1500 * 2 ** attempt;
          continue;
        }
        throw new ApiError(
          `Connessione non disponibile: ${error.name === "TimeoutError" ? "tempo scaduto" : "controlla la rete"}.`,
          "NETWORK",
        );
      }
      if (response.status === 403)
        throw new ApiError(
          "Accesso API bloccato (HTTP 403 / Cloudflare). Riprova più tardi dalla tua rete. Nessun dato live ricevuto.",
          "BLOCKED",
          403,
        );
      if (
        response.status === 429 ||
        response.status === 509 ||
        response.status >= 500
      ) {
        const pause = Math.max(
          2000 * 2 ** attempt,
          retryAfterMs(response.headers.get("retry-after"), this.now()),
        );
        this.cooldownUntil = this.now() + pause;
        if (attempt < 2) continue;
        throw new ApiError(
          `Servizio occupato (HTTP ${response.status}). Attesa automatica prima di riprovare.`,
          "RETRY",
          response.status,
        );
      }
      if (!response.ok)
        throw new ApiError(
          `API non disponibile (HTTP ${response.status}).`,
          "HTTP",
          response.status,
        );
      const raw = await response.text();
      if (raw.length > 20_000_000)
        throw new ApiError("Risposta API troppo grande.", "SCHEMA");
      let json;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new ApiError(
          "Le API hanno restituito una pagina HTML o una risposta non JSON.",
          "SCHEMA",
        );
      }
      if (!json || typeof json !== "object" || json.error)
        throw new ApiError(
          "Le API hanno restituito un errore applicativo.",
          "API",
        );
      if (path.startsWith("/v1/")) {
        if (
          !json.payload?.statistics_closed ||
          typeof json.payload.statistics_closed !== "object"
        )
          throw new ApiError(
            "Formato storico legacy non riconosciuto.",
            "SCHEMA",
          );
        this.lastSuccessAt = this.now();
        return json;
      }
      if (!Array.isArray(json.data))
        throw new ApiError(
          "Formato API v2 non riconosciuto: atteso un elenco.",
          "SCHEMA",
        );
      this.lastSuccessAt = this.now();
      return json.data;
    }
  }
}
