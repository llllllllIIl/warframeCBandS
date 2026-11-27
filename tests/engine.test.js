import test from "node:test";
import assert from "node:assert/strict";
import { MarketEngine } from "../src/core/engine.js";
import { MarketClient } from "../src/core/api.js";
import { JsonStore } from "../src/core/store.js";
import { normalizeItem } from "../src/core/market.js";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

function memoryStore() {
  return {
    writes: [],
    load: async () => null,
    async save(data) {
      this.writes.push(structuredClone(data));
    },
  };
}
async function demoEngine() {
  const store = memoryStore(),
    engine = new MarketEngine(
      {
        requestCount: 0,
        request: () => {
          throw new Error("Unexpected network request");
        },
      },
      store,
      { demo: true },
    );
  await engine.initialize();
  return { engine, store };
}
test("demo is fully functional, explicitly identified and never pollutes live persistence", async () => {
  const { engine, store } = await demoEngine();
  assert.equal(engine.snapshot().mode, "demo");
  assert.equal(engine.snapshot().catalogCount, 12);
  assert.ok(engine.rows().total >= 4);
  assert.ok(engine.search("prime").length > 0);
  await engine.toggleWatch("arcane_energize");
  assert.ok(engine.snapshot().watchlist.includes("arcane_energize"));
  await engine.persist();
  assert.equal(store.writes.length, 0);
  await engine.close();
});
test("Flash sell selects the highest current matching buy order and generates WTS", async () => {
  const { engine } = await demoEngine();
  const detail = await engine.detail({ slug: "arcane_energize" });
  const quote = await engine.prepareTrade({
    slug: detail.item.slug,
    variantKey: detail.analysis.variantKey,
    intent: "sell",
  });
  assert.equal(quote.order.platinum, 69);
  assert.equal(quote.order.variant.rank, 0);
  assert.match(quote.message, /want to sell:/);
  assert.equal(quote.demo, true);
  assert.equal(await engine.validateCopy(quote.token), quote.message);
  await engine.close();
});
test("a vanished, repriced or offline order is never copied", async () => {
  for (const change of [
    (o) => {
      o.platinum++;
    },
    (o) => {
      o.user.status = "offline";
    },
    (o) => {
      o.rank = 5;
    },
  ]) {
    const { engine } = await demoEngine(),
      detail = await engine.detail({ slug: "arcane_energize" });
    const quote = await engine.prepareTrade({
      slug: detail.item.slug,
      variantKey: detail.analysis.variantKey,
      intent: "buy",
      orderId: detail.analysis.bestSell.id,
    });
    change(
      engine.demo.books
        .get(detail.item.slug)
        .find((o) => o.id === quote.order.id),
    );
    await assert.rejects(engine.validateCopy(quote.token), /cambiati/);
    await engine.close();
  }
});
test("expired quotes and quotes from another market context are rejected", async () => {
  const { engine } = await demoEngine(),
    detail = await engine.detail({ slug: "arcane_energize" });
  const quote = await engine.prepareTrade({
    slug: detail.item.slug,
    variantKey: detail.analysis.variantKey,
    intent: "buy",
  });
  engine.prepared.get(quote.token).expiresAt = 0;
  await assert.rejects(engine.validateCopy(quote.token), /scaduto/);
  const second = await engine.prepareTrade({
    slug: detail.item.slug,
    variantKey: detail.analysis.variantKey,
    intent: "buy",
  });
  await engine.setSettings({ platform: "xbox" });
  await assert.rejects(engine.validateCopy(second.token));
  assert.equal(engine.snapshot().settings.platform, "xbox");
  await engine.close();
});
test("removing a variant removes its opportunity and does not silently select a different rank", async () => {
  const { engine } = await demoEngine(),
    detail = await engine.detail({ slug: "arcane_energize" });
  engine.demo.books.set(
    detail.item.slug,
    engine.demo.books.get(detail.item.slug).filter((o) => o.rank !== 0),
  );
  const refreshed = await engine.detail({
    slug: detail.item.slug,
    variantKey: detail.analysis.variantKey,
    refresh: true,
  });
  assert.equal(refreshed.analysis, null);
  assert.ok(
    !engine
      .rows({ view: "deals" })
      .rows.some((a) => a.analysisId === detail.analysis.id),
  );
  await engine.close();
});
test("Cloudflare stops monitoring and leaves live data empty instead of silently starting demo", async () => {
  const client = new MarketClient({
    fetcher: async () =>
      new Response("<html>challenge</html>", { status: 403 }),
  });
  const engine = new MarketEngine(client, memoryStore());
  await engine.initialize();
  await engine.start();
  assert.equal(engine.snapshot().enabled, false);
  assert.equal(engine.snapshot().mode, "live");
  assert.equal(engine.snapshot().error.code, "BLOCKED");
  assert.equal(engine.rows().total, 0);
  await engine.close();
});
test("full-catalog rotation retains its reserved turns despite a busy recent-order queue", async () => {
  const { engine } = await demoEngine();
  engine.mode = "live";
  engine.settings.scanMode = "all";
  engine.enabled = true;
  engine.lastRecentAt = Date.now();
  engine.coverage.clear();
  const scanned = [];
  engine.scan = async (item) => {
    scanned.push(item.slug);
  };
  engine.schedule = () => {};
  engine.persist = async () => {};
  engine.recentQueue = Array(10).fill("adaptation");
  for (let i = 0; i < 6; i++) await engine.tick();
  assert.equal(scanned[2], engine.catalog[0].slug);
  assert.equal(scanned[5], engine.catalog[1].slug);
  engine.pause();
});

test("bargain rows identify individual sellers, support seller search and prepare the selected seller's order", async () => {
  const { engine } = await demoEngine();
  const rows = engine.rows({ query: "Arcane Energize", sort: "price" }).rows;
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((a) => a.bestSell.platinum),
    [72, 80],
  );
  assert.equal(new Set(rows.map((a) => a.id)).size, 2);
  const second = rows[1];
  assert.equal(engine.rows({ query: second.bestSell.user.name }).total, 1);
  const quote = await engine.prepareTrade({
    slug: second.item.slug,
    variantKey: second.variantKey,
    intent: "buy",
    orderId: second.bestSell.id,
  });
  assert.equal(quote.order.platinum, 80);
  assert.equal(quote.order.user.name, second.bestSell.user.name);
  assert.match(await engine.validateCopy(quote.token), /for 80 platinum/);
  await engine.setSettings({ maxPrice: 75 });
  assert.equal(engine.rows({ query: "Arcane Energize" }).total, 1);
  assert.equal(engine.rows().total, engine.snapshot().dealsCount);
  await engine.close();
});

test("focused mode bounds the active scan, skips low-value recent items and retains the watchlist", async () => {
  const { engine } = await demoEngine();
  engine.mode = "live";
  engine.enabled = true;
  engine.analyses.clear();
  engine.coverage.clear();
  engine.settings.scanMode = "focused";
  engine.settings.scanLimit = 10;
  engine.settings.minValue = 20;
  engine.catalog = Array.from({ length: 22 }, (_, i) =>
    normalizeItem({ id: `i${i}`, slug: `focus_item_${i}` }),
  );
  engine.items = new Map(engine.catalog.map((i) => [i.slug, i]));
  engine.watchlist = new Set(["focus_item_0"]);
  const recent = engine.catalog.map((item, i) => ({
    id: `o${i}`,
    itemId: item.id,
    type: "sell",
    platinum: i < 2 ? 2 : 50,
    quantity: 1,
    visible: true,
    user: {
      id: `u${i}`,
      ingameName: `Tenno_${i}`,
      status: i === 2 ? "offline" : "ingame",
      platform: "pc",
      crossplay: false,
    },
  }));
  const requests = [];
  engine.client = {
    requestCount: 0,
    request: async (route) => {
      requests.push(route);
      return recent;
    },
  };
  const scanned = [];
  engine.scan = async (item) => scanned.push(item.slug);
  engine.schedule = () => {};
  engine.persist = async () => {};
  for (let i = 0; i < 11; i++) {
    await engine.tick();
    if (i === 4) engine.refreshFocusPool();
  }
  assert.equal(engine.focusPool.length, 11);
  assert.equal(engine.snapshot().scanPoolCount, 11);
  assert.ok(engine.focusPool.includes("focus_item_0"));
  assert.ok(!engine.focusPool.includes("focus_item_1"));
  assert.ok(!engine.focusPool.includes("focus_item_2"));
  assert.equal(new Set(scanned).size, 11);
  assert.deepEqual(requests, ["/v2/orders/recent"]);
  await engine.tick();
  assert.equal(engine.cycle, 2);
  engine.pause();
});

test("changing search scope invalidates cycle coverage and validates price and limit settings", async () => {
  const { engine } = await demoEngine();
  await engine.setSettings({ scanMode: "all", minValue: 50, scanLimit: 40 });
  assert.equal(engine.snapshot().coverage, 0);
  assert.equal(engine.snapshot().settings.minValue, 50);
  assert.equal(engine.snapshot().settings.scanMode, "all");
  await assert.rejects(engine.setSettings({ scanLimit: 2 }));
  await engine.close();
});
test("JSON persistence survives restarts and backs up a corrupt file", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "wfm-store-"));
  try {
    const store = new JsonStore(temp),
      data = {
        settings: { platform: "pc" },
        catalog: [],
        analyses: [],
        watchlist: ["test"],
      };
    await store.save(data);
    assert.deepEqual((await store.load()).watchlist, ["test"]);
    assert.equal(JSON.parse(await readFile(store.file, "utf8")).version, 1);
    await writeFile(store.file, "{bad json");
    assert.equal(await store.load(), null);
    assert.ok(store.warning);
  } finally {
    if (
      path.dirname(path.resolve(temp)) === path.resolve(os.tmpdir()) &&
      path.basename(temp).startsWith("wfm-store-")
    )
      await rm(temp, { recursive: true, force: true });
  }
});
