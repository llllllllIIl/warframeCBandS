import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_SETTINGS,
  validateSettings,
  contextKey,
  FRESH_MS,
  VERSION,
} from "../shared/settings.js";
import {
  normalizeItem,
  normalizeOrder,
  analyzeItem,
  qualifies,
  bargainOffers,
  buildWhisper,
  withoutLegacyHistory,
} from "./market.js";
import { createDemo } from "./demo.js";

const HISTORY_TTL = 6 * 3600_000;
const stripDetail = (a) => {
  const { history, observations, sells, buys, offers, order, ...summary } = a;
  return summary;
};

export class MarketEngine extends EventEmitter {
  constructor(
    client,
    store,
    { demo = false, notify = () => {}, now = Date.now } = {},
  ) {
    super();
    this.client = client;
    this.store = store;
    this.mode = demo ? "demo" : "live";
    this.notify = notify;
    this.now = now;
    this.settings = { ...DEFAULT_SETTINGS };
    this.catalog = [];
    this.items = new Map();
    this.analyses = new Map();
    this.watchlist = new Set();
    this.historyCache = new Map();
    this.books = new Map();
    this.inflight = new Map();
    this.generation = 0;
    this.enabled = false;
    this.loading = false;
    this.timer = null;
    this.error = null;
    this.warning = null;
    this.cursor = 0;
    this.cycle = 1;
    this.coverage = new Set();
    this.scanCount = 0;
    this.recentQueue = [];
    this.lastRecentAt = 0;
    this.lastCatalogAt = 0;
    this.lastSaveAt = 0;
    this.turn = 0;
    this.lastWatchAt = new Map();
    this.prepared = new Map();
    this.notified = new Set();
    this.lastNotificationAt = 0;
    this.lastEmitAt = 0;
    this.closed = false;
    this.recentActivity = new Map();
    this.focusPool = [];
    this.scanDurationMs = 600;
    this.historyRevision = 0;
  }
  async initialize() {
    this.liveState = await this.store.load();
    try {
      this.settings = validateSettings(this.liveState?.settings || {});
    } catch {
      this.warning =
        "Impostazioni locali non valide: ripristinati i valori iniziali.";
    }
    this.watchlist = new Set(
      (this.liveState?.watchlist || []).filter(
        (x) => typeof x === "string" && /^[a-z0-9_]+$/.test(x),
      ),
    );
    if (this.store.warning) this.warning = this.store.warning;
    if (this.mode === "demo") this.loadDemo();
    else this.restoreLive();
    this.refreshFocusPool();
    return this.snapshot();
  }
  restoreLive() {
    const saved = this.liveState;
    this.catalog = (saved?.catalog || []).filter(
      (i) => i?.id && /^[a-z0-9_]+$/.test(i.slug),
    );
    this.items = new Map(this.catalog.map((i) => [i.slug, i]));
    if (saved?.context === contextKey(this.settings)) {
      for (const a of saved.analyses || []) {
        if (
          a?.id &&
          a.item?.slug &&
          this.items.has(a.item.slug) &&
          a.updatedAt > this.now() - 7 * 86400000
        )
          this.analyses.set(
            a.id,
            this.settings.legacyHistory ? a : withoutLegacyHistory(a),
          );
      }
      this.cursor = Number.isInteger(saved.cursor)
        ? saved.cursor % Math.max(1, this.catalog.length)
        : 0;
      this.cycle = Number.isInteger(saved.cycle) ? saved.cycle : 1;
      this.coverage = new Set(
        (saved.coverage || []).filter((id) => this.items.has(id)),
      );
    }
    this.lastCatalogAt = saved?.lastCatalogAt || 0;
  }
  loadDemo() {
    this.demo = createDemo(this.now());
    this.catalog = this.demo.catalog.map(normalizeItem);
    this.items = new Map(this.catalog.map((i) => [i.slug, i]));
    // Fixtures work under any selected platform without making real network requests.
    for (const book of this.demo.books.values())
      for (const o of book) o.user.platform = this.settings.platform;
    for (const item of this.catalog)
      this.acceptAnalysis(
        item,
        this.demo.books.get(item.slug),
        this.demo.statistics.get(item.slug),
      );
    this.coverage = new Set(this.catalog.map((i) => i.slug));
  }
  snapshot() {
    const now = this.now(),
      all = [...this.analyses.values()];
    const fresh = all.filter((a) => now - a.updatedAt <= FRESH_MS);
    const deals = fresh.flatMap((a) => bargainOffers(a, this.settings, now));
    return {
      mode: this.mode,
      enabled: this.enabled,
      loading: this.loading,
      error: this.error,
      warning: this.warning,
      settings: this.settings,
      watchlist: [...this.watchlist],
      catalogCount: this.catalog.length,
      scanPoolCount:
        this.mode === "demo" || this.settings.scanMode === "all"
          ? this.catalog.length
          : this.focusPool.length,
      coverage: this.coverage.size,
      estimatedRemainingMs: Math.ceil(
        Math.max(
          0,
          (this.settings.scanMode === "all"
            ? this.catalog.length
            : this.focusPool.length) - this.coverage.size,
        ) *
          Math.max(this.client.interval || 600, this.scanDurationMs) *
          (this.settings.scanMode === "all" ? 1.25 : 1),
      ),
      lastSuccessfulRequestAt: this.client.lastSuccessAt || null,
      cycle: this.cycle,
      analyzedCount: all.length,
      freshCount: fresh.length,
      dealsCount: deals.length,
      bestDiscount: deals.length
        ? Math.max(...deals.map((a) => a.discount))
        : null,
      demandCount: fresh.reduce((n, a) => n + a.buyCount, 0),
      requestCount: this.client.requestCount,
      lastRecentAt: this.lastRecentAt,
      lastItem: this.lastItem || null,
      generatedAt: now,
      version: VERSION,
    };
  }
  publish(force = false) {
    if (!force && this.now() - this.lastEmitAt < 800) return;
    this.lastEmitAt = this.now();
    this.emit("state", this.snapshot());
  }
  rows({
    view = "deals",
    query = "",
    category = "all",
    page = 0,
    sort = "discount",
  } = {}) {
    if (
      !["deals", "liquidity", "watchlist"].includes(view) ||
      typeof query !== "string" ||
      query.length > 120 ||
      !Number.isInteger(page) ||
      page < 0 ||
      page > 10000 ||
      !["discount", "price", "saving"].includes(sort)
    )
      throw new Error("Filtri non validi.");
    const now = this.now();
    let rows = [...this.analyses.values()]
      .flatMap((a) =>
        view === "deals"
          ? bargainOffers(a, this.settings, now).map((offer) => ({
              ...a,
              ...offer,
              bestSell: offer.order,
              analysisId: a.id,
              id: `${a.id}:${offer.order.id}`,
            }))
          : [a],
      )
      .filter(
        (a) =>
          (view !== "deals" || qualifies(a, this.settings, now)) &&
          (view !== "watchlist" || this.watchlist.has(a.item.slug)) &&
          (a.item.name.toLowerCase().includes(query.toLowerCase()) ||
            (view === "deals" &&
              a.bestSell?.user.name
                .toLowerCase()
                .includes(query.toLowerCase()))) &&
          (category === "all" ||
            (category === "prime"
              ? a.item.slug.includes("_prime_")
              : a.item.tags.includes(category))),
      );
    rows.sort(
      view === "deals"
        ? sort === "price"
          ? (a, b) => a.bestSell.unitPrice - b.bestSell.unitPrice
          : sort === "saving"
            ? (a, b) =>
                b.saving * b.variant.perTrade - a.saving * a.variant.perTrade
            : (a, b) => b.discount - a.discount || b.saving - a.saving
        : (a, b) => b.liquidity - a.liquidity || b.updatedAt - a.updatedAt,
    );
    return {
      total: rows.length,
      page,
      rows: rows.slice(page * 30, (page + 1) * 30).map((a) => ({
        ...stripDetail(a),
        isDeal: qualifies(a, this.settings, now),
        stale: now - a.updatedAt > FRESH_MS,
      })),
    };
  }
  search(query = "") {
    if (typeof query !== "string" || query.length > 120)
      throw new Error("Ricerca non valida.");
    const term = query.toLowerCase().trim();
    return this.catalog
      .filter(
        (i) => i.name.toLowerCase().includes(term) || i.slug.includes(term),
      )
      .slice(0, 60)
      .map((i) => ({
        id: i.id,
        slug: i.slug,
        name: i.name,
        tags: i.tags,
        watched: this.watchlist.has(i.slug),
        analyzed: [...this.analyses.values()].some(
          (a) => a.item.slug === i.slug,
        ),
      }));
  }
  refreshFocusPool() {
    const now = this.now(),
      candidates = new Map();
    for (const [slug, activity] of this.recentActivity) {
      if (activity.price >= this.settings.minValue)
        candidates.set(slug, activity.count * 5);
    }
    for (const analysis of this.analyses.values()) {
      if (
        now - analysis.updatedAt > 24 * 3600000 ||
        analysis.reference < this.settings.minValue ||
        !analysis.reference
      )
        continue;
      const slug = analysis.item.slug;
      candidates.set(
        slug,
        Math.max(
          candidates.get(slug) || 0,
          analysis.liquidity * 2 +
            (this.recentActivity.get(slug)?.count || 0) * 5,
        ),
      );
    }
    const watched = [...this.watchlist].filter((slug) => this.items.has(slug));
    const selected = [...candidates]
      .filter(([slug]) => this.items.has(slug) && !this.watchlist.has(slug))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, this.settings.scanLimit)
      .map(([slug]) => slug);
    this.focusPool = [...watched, ...selected];
    if (this.settings.scanMode === "focused" && this.mode === "live")
      this.coverage = new Set(
        [...this.coverage].filter((slug) => this.focusPool.includes(slug)),
      );
  }
  async start() {
    if (this.closed || this.loading || this.enabled) return this.snapshot();
    this.enabled = true;
    this.loading = true;
    this.error = null;
    this.publish(true);
    const generation = this.generation;
    try {
      if (
        this.mode === "live" &&
        (!this.catalog.length ||
          this.now() - this.lastCatalogAt > 24 * 3600_000)
      ) {
        const raw = await this.client.request("/v2/items", this.settings, 1);
        if (generation !== this.generation) return this.snapshot();
        const items = raw.map(normalizeItem).filter(Boolean);
        if (!items.length)
          throw new Error("Catalogo API vuoto o incompatibile.");
        this.catalog = items;
        this.items = new Map(items.map((i) => [i.slug, i]));
        this.lastCatalogAt = this.now();
        this.cursor %= items.length;
      }
      if (generation === this.generation && this.enabled) this.schedule(10);
    } catch (error) {
      if (generation === this.generation) this.handleError(error);
    } finally {
      if (generation === this.generation) {
        this.loading = false;
        this.publish(true);
      }
    }
    return this.snapshot();
  }
  pause() {
    this.enabled = false;
    clearTimeout(this.timer);
    this.publish(true);
    return this.snapshot();
  }
  schedule(ms = 500) {
    clearTimeout(this.timer);
    if (this.enabled && !this.closed)
      this.timer = setTimeout(() => void this.tick(), ms);
  }
  async tick() {
    if (!this.enabled || this.closed) return;
    const generation = this.generation;
    let nextDelay = this.mode === "demo" ? 500 : 0;
    try {
      if (this.mode === "demo") {
        for (const analysis of this.analyses.values())
          analysis.updatedAt = this.now();
        this.publish();
        this.schedule(5000);
        return;
      }
      if (this.now() - this.lastRecentAt >= 60000) {
        const recent = await this.client.request(
          "/v2/orders/recent",
          this.settings,
        );
        if (generation !== this.generation) return;
        const idMap = new Map(this.catalog.map((i) => [i.id, i.slug]));
        this.recentQueue = [
          ...new Set(
            recent
              .filter((o) => o.type === "sell")
              .map((o) => idMap.get(o.itemId))
              .filter(Boolean),
          ),
        ];
        this.recentActivity.clear();
        const byId = new Map(this.catalog.map((item) => [item.id, item]));
        for (const raw of recent) {
          const item = byId.get(raw.itemId);
          if (!item) continue;
          const order = normalizeOrder(raw, item, this.settings);
          if (!order) continue;
          const activity = this.recentActivity.get(item.slug) || {
            count: 0,
            price: 0,
          };
          activity.count++;
          activity.price = Math.max(activity.price, order.unitPrice);
          this.recentActivity.set(item.slug, activity);
        }
        this.refreshFocusPool();
        this.lastRecentAt = this.now();
      }
      if (!this.enabled) return;
      let slug;
      this.turn++;
      const watched = [...this.watchlist].filter(
        (s) =>
          this.items.has(s) &&
          this.now() - (this.lastWatchAt.get(s) || 0) >= 60000,
      );
      // Visit each item once per cycle. Only one turn in five may refresh a
      // watched item already covered; recent orders never restart the cursor.
      if (this.settings.scanMode === "focused") {
        let remaining = this.focusPool.filter((id) => !this.coverage.has(id));
        if (!remaining.length && this.focusPool.length) {
          const wait = Math.min(
            ...this.focusPool.map((id) =>
              Math.max(
                0,
                60000 - (this.now() - (this.lastWatchAt.get(id) || 0)),
              ),
            ),
          );
          if (wait > 0) {
            nextDelay = wait;
            return;
          }
          this.coverage.clear();
          this.cycle++;
          remaining = this.focusPool;
        }
        slug = remaining[0];
      } else {
        if (this.coverage.size >= this.catalog.length) {
          this.cursor = 0;
          this.cycle++;
          this.coverage.clear();
        }
        if (this.turn % 5 === 0 && watched.length) slug = watched[0];
        while (!slug && this.recentQueue.length) {
          const recent = this.recentQueue.shift();
          if (this.items.has(recent) && !this.coverage.has(recent))
            slug = recent;
        }
        while (!slug && this.cursor < this.catalog.length) {
          const candidate = this.catalog[this.cursor++]?.slug;
          if (!this.coverage.has(candidate)) slug = candidate;
        }
        if (!slug)
          slug = this.catalog.find(
            (item) => !this.coverage.has(item.slug),
          )?.slug;
      }
      if (slug) {
        const startedAt = this.now();
        await this.scan(this.items.get(slug));
        if (generation !== this.generation) return;
        const elapsed = this.now() - startedAt;
        if (elapsed > 0)
          this.scanDurationMs = this.scanDurationMs * 0.8 + elapsed * 0.2;
        this.lastWatchAt.set(slug, this.now());
        if (this.settings.scanMode === "all" || this.focusPool.includes(slug))
          this.coverage.add(slug);
        this.scanCount++;
        this.lastItem = this.items.get(slug)?.name;
      } else nextDelay = 1000;
      this.error = null;
      this.publish();
      if (this.now() - this.lastSaveAt > 15000) {
        await this.persist();
        this.lastSaveAt = this.now();
      }
    } catch (error) {
      if (generation === this.generation) this.handleError(error);
    } finally {
      if (generation === this.generation)
        this.schedule(this.error ? 30000 : nextDelay);
    }
  }
  handleError(error) {
    this.error = {
      message: error.message || "Errore imprevisto.",
      code: error.code || "UNKNOWN",
      at: this.now(),
    };
    if (error.code === "BLOCKED" || !this.catalog.length) this.enabled = false;
    this.publish(true);
  }
  async scan(item, priority = 0) {
    if (!item) throw new Error("Oggetto non trovato nel catalogo.");
    const cacheKey = `${this.generation}:${item.slug}`;
    if (this.inflight.has(cacheKey)) return this.inflight.get(cacheKey);
    const generation = this.generation;
    const promise = (async () => {
      let orders,
        stats = null;
      if (this.mode === "demo") {
        orders = this.demo.books.get(item.slug);
        stats = this.demo.statistics.get(item.slug);
      } else {
        const recentBook = this.books.get(item.slug);
        if (priority <= 0 && recentBook && this.now() - recentBook.at < 60000)
          return;
        orders = await this.client.request(
          `/v2/orders/item/${item.slug}`,
          this.settings,
          priority,
        );
        if (generation !== this.generation) return;
        const cached = this.historyCache.get(item.slug);
        if (
          this.settings.legacyHistory &&
          cached &&
          this.now() - cached.at < HISTORY_TTL
        )
          stats = cached.data;
      }
      if (generation !== this.generation) return;
      this.books.set(item.slug, { at: this.now(), orders });
      if (this.books.size > 100)
        this.books.delete(this.books.keys().next().value);
      this.acceptAnalysis(item, orders, stats);
      this.publish();
    })().finally(() => this.inflight.delete(cacheKey));
    this.inflight.set(cacheKey, promise);
    return promise;
  }
  acceptAnalysis(item, orders, stats) {
    const now = this.now(),
      results = analyzeItem(item, orders || [], stats, this.settings, now);
    const ids = new Set(results.map((a) => a.id));
    // Remove vanished variants immediately; do not leave an old opportunity actionable.
    for (const [id, old] of this.analyses)
      if (old.item.slug === item.slug && !ids.has(id)) this.analyses.delete(id);
    for (const a of results) {
      const old = this.analyses.get(a.id);
      a.observations = [...(old?.observations || [])].filter(
        (p) => p.timestamp > now - 2 * 86400000,
      );
      if (
        a.bestSell &&
        (!a.observations.length ||
          now - a.observations.at(-1).timestamp >= 15 * 60000)
      ) {
        a.observations.push({
          timestamp: now,
          date: new Date(now).toISOString(),
          price: a.bestSell.unitPrice,
          volume: null,
        });
      }
      a.observations = a.observations.slice(-192);
      this.analyses.set(a.id, a);
      if (
        this.mode === "live" &&
        this.enabled &&
        this.settings.notifications &&
        qualifies(a, this.settings, now) &&
        !this.notified.has(a.bestSell.id) &&
        now - this.lastNotificationAt >= 60000
      ) {
        this.notified.add(a.bestSell.id);
        this.lastNotificationAt = now;
        this.notify(a);
        if (this.notified.size > 2000)
          this.notified.delete(this.notified.values().next().value);
      }
    }
  }
  async detail({ slug, variantKey = null, refresh = false }) {
    const item = this.items.get(slug);
    if (!item) throw new Error("Oggetto non trovato.");
    let rows = [...this.analyses.values()].filter((a) => a.item.slug === slug);
    if (refresh || !rows.length) await this.scan(item, 2);
    if (
      this.mode === "live" &&
      this.settings.legacyHistory &&
      !this.settings.crossplay &&
      !item.bulkTradable &&
      item.maxCharges == null &&
      item.maxAmberStars == null &&
      item.maxCyanStars == null &&
      !item.subtypes.length
    ) {
      const cached = this.historyCache.get(slug);
      if (!cached || this.now() - cached.at >= HISTORY_TTL) {
        const generation = this.generation;
        const revision = this.historyRevision;
        const key = `${generation}:${revision}:history:${slug}`;
        if (!this.inflight.has(key))
          this.inflight.set(
            key,
            (async () => {
              let data = null;
              let failed = false;
              try {
                data = await this.client.request(
                  `/v1/items/${slug}/statistics`,
                  this.settings,
                  -1,
                );
              } catch {
                failed = true;
              }
              if (
                generation !== this.generation ||
                revision !== this.historyRevision ||
                !this.settings.legacyHistory
              )
                return;
              if (failed)
                this.warning =
                  "Storico legacy opzionale non disponibile. Restano attivi prezzi v2 e osservazioni locali.";
              this.historyCache.set(slug, { at: this.now(), data });
              if (this.historyCache.size > 256)
                this.historyCache.delete(this.historyCache.keys().next().value);
              if (!this.books.has(slug)) await this.scan(item, 2);
              const book = this.books.get(slug);
              if (
                generation === this.generation &&
                revision === this.historyRevision &&
                this.settings.legacyHistory &&
                book
              )
                this.acceptAnalysis(item, book.orders, data);
              this.publish(true);
            })().finally(() => this.inflight.delete(key)),
          );
        await this.inflight.get(key);
      }
    }
    rows = [...this.analyses.values()].filter((a) => a.item.slug === slug);
    const row = variantKey
      ? rows.find((a) => a.variantKey === variantKey) || null
      : rows.sort((a, b) => (a.variant.rank ?? 0) - (b.variant.rank ?? 0))[0] ||
        null;
    return {
      item,
      analysis: row,
      variants: rows.map((a) => ({ key: a.variantKey, label: a.variantLabel })),
    };
  }
  async setSettings(patch) {
    const next = validateSettings(patch, this.settings),
      changed = contextKey(next) !== contextKey(this.settings),
      planChanged =
        next.scanMode !== this.settings.scanMode ||
        next.minValue !== this.settings.minValue ||
        next.scanLimit !== this.settings.scanLimit,
      historyChanged = next.legacyHistory !== this.settings.legacyHistory,
      resume = this.enabled;
    this.settings = next;
    if (historyChanged) {
      this.historyRevision++;
      this.historyCache.clear();
      if (!next.legacyHistory) {
        if (this.mode === "live")
          for (const [id, a] of this.analyses)
            this.analyses.set(id, withoutLegacyHistory(a));
        this.warning = null;
      }
    }
    if (changed) {
      this.pause();
      this.generation++;
      this.loading = false;
      this.error = null;
      this.analyses.clear();
      this.historyCache.clear();
      this.books.clear();
      this.prepared.clear();
      this.coverage.clear();
      this.cursor = 0;
      this.cycle = 1;
      this.lastRecentAt = 0;
      this.recentQueue = [];
      this.lastWatchAt.clear();
      this.recentActivity.clear();
      this.focusPool = [];
      if (this.mode === "demo") this.loadDemo();
    }
    if (planChanged) {
      this.coverage.clear();
      this.cursor = 0;
      this.cycle = 1;
    }
    if (changed || planChanged) this.refreshFocusPool();
    await this.persist();
    this.publish(true);
    if (changed && resume) await this.start();
    return this.snapshot();
  }
  async setMode(mode) {
    if (!["live", "demo"].includes(mode))
      throw new Error("Modalità non valida.");
    if (mode === this.mode) return this.snapshot();
    this.pause();
    if (this.mode === "live") await this.persist();
    this.generation++;
    this.mode = mode;
    this.loading = false;
    this.error = null;
    this.warning = null;
    this.analyses.clear();
    this.historyCache.clear();
    this.books.clear();
    this.prepared.clear();
    this.coverage.clear();
    this.cursor = 0;
    this.cycle = 1;
    this.lastRecentAt = 0;
    this.recentQueue = [];
    this.lastWatchAt.clear();
    this.recentActivity.clear();
    this.focusPool = [];
    if (mode === "demo") this.loadDemo();
    else this.restoreLive();
    this.refreshFocusPool();
    this.publish(true);
    return mode === "live" ? this.start() : this.snapshot();
  }
  async toggleWatch(slug) {
    if (!this.items.has(slug)) throw new Error("Oggetto non valido.");
    if (this.watchlist.has(slug)) this.watchlist.delete(slug);
    else this.watchlist.add(slug);
    this.refreshFocusPool();
    await this.persist();
    this.publish(true);
    return [...this.watchlist];
  }
  async freshOrders(slug) {
    if (this.mode === "demo") return this.demo.books.get(slug) || [];
    return this.client.request(`/v2/orders/item/${slug}`, this.settings, 10);
  }
  async prepareTrade({ slug, variantKey, intent, orderId = null }) {
    if (!["buy", "sell"].includes(intent))
      throw new Error("Azione non valida.");
    const item = this.items.get(slug),
      generation = this.generation;
    if (!item || typeof variantKey !== "string" || variantKey.length > 300)
      throw new Error("Oggetto o variante non validi.");
    const raw = await this.freshOrders(slug);
    if (generation !== this.generation)
      throw new Error(
        "Il mercato selezionato è cambiato. Riapri il messaggio.",
      );
    const type = intent === "buy" ? "sell" : "buy";
    const orders = raw
      .map((o) => normalizeOrder(o, item, this.settings))
      .filter((o) => o && o.variantKey === variantKey && o.type === type);
    orders.sort((a, b) =>
      intent === "buy" ? a.unitPrice - b.unitPrice : b.unitPrice - a.unitPrice,
    );
    const order = orderId ? orders.find((o) => o.id === orderId) : orders[0];
    if (!order)
      throw new Error(
        "Ordine rimosso, modificato o giocatore non più online. Aggiorna l’oggetto e riprova.",
      );
    const token = randomUUID();
    const quote = {
      token,
      slug,
      intent,
      variantKey,
      order,
      itemName: item.name,
      createdAt: this.now(),
      expiresAt: this.now() + 60000,
      demo: this.mode === "demo",
      generation,
      message: buildWhisper(item, order, intent, this.mode === "demo"),
    };
    for (const [id, prepared] of this.prepared)
      if (prepared.expiresAt < this.now()) this.prepared.delete(id);
    this.prepared.set(token, quote);
    return quote;
  }
  async validateCopy(token) {
    if (typeof token !== "string") throw new Error("Messaggio non valido.");
    const quote = this.prepared.get(token);
    if (
      !quote ||
      quote.expiresAt < this.now() ||
      quote.generation !== this.generation
    )
      throw new Error(
        "Messaggio scaduto: chiudilo e premi di nuovo Buy o Flash sell.",
      );
    const item = this.items.get(quote.slug),
      generation = this.generation;
    const raw = await this.freshOrders(quote.slug);
    if (generation !== this.generation || quote.expiresAt < this.now())
      throw new Error(
        "La quotazione è scaduta o il mercato selezionato è cambiato.",
      );
    const current = raw
      .map((o) => normalizeOrder(o, item, this.settings))
      .find(
        (o) =>
          o?.id === quote.order.id &&
          o.variantKey === quote.variantKey &&
          o.type === quote.order.type,
      );
    if (
      !current ||
      current.platinum !== quote.order.platinum ||
      current.user.id !== quote.order.user.id ||
      current.user.name !== quote.order.user.name
    ) {
      this.prepared.delete(token);
      throw new Error(
        "Disponibilità o prezzo cambiati. Chiudi il messaggio e ricontrolla l’ordine.",
      );
    }
    return buildWhisper(item, current, quote.intent, quote.demo);
  }
  async persist() {
    if (this.mode === "demo") return;
    const data = {
      settings: this.settings,
      watchlist: [...this.watchlist],
      context: contextKey(this.settings),
      catalog: this.catalog,
      analyses: [...this.analyses.values()].filter(
        (a) => this.now() - a.updatedAt < 7 * 86400000,
      ),
      cursor: this.cursor,
      cycle: this.cycle,
      coverage: [...this.coverage],
      lastCatalogAt: this.lastCatalogAt,
    };
    await this.store.save(data);
    this.liveState = data;
  }
  async close() {
    this.closed = true;
    this.generation++;
    this.pause();
    await this.persist();
  }
}
