import test from "node:test";
import assert from "node:assert/strict";
import { MarketEngine } from "../src/core/engine.js";
import { MarketClient } from "../src/core/api.js";
import { JsonStore } from "../src/core/store.js";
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
      .rows.some((a) => a.id === detail.analysis.id),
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
