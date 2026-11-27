// Explicit, read-only smoke check. Never scheduled or run by deterministic CI.
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { MarketClient } from "../src/core/api.js";
import { normalizeItem, analyzeItem } from "../src/core/market.js";
import { DEFAULT_SETTINGS, VERSION } from "../src/shared/settings.js";

const settings = {
  ...DEFAULT_SETTINGS,
  legacyHistory: process.argv.includes("--legacy"),
};
const report = {
  version: VERSION,
  startedAt: new Date().toISOString(),
  context: {
    platform: settings.platform,
    crossplay: settings.crossplay,
    legacyHistory: settings.legacyHistory,
  },
  passed: false,
  endpoints: [],
  items: [],
};
const client = new MarketClient();
async function probe(route) {
  const started = performance.now();
  try {
    const data = await client.request(route, settings);
    report.endpoints.push({
      route,
      ok: true,
      durationMs: Math.round(performance.now() - started),
      count: Array.isArray(data) ? data.length : undefined,
    });
    return data;
  } catch (error) {
    report.endpoints.push({
      route,
      ok: false,
      code: error.code,
      status: error.status,
      durationMs: Math.round(performance.now() - started),
    });
    throw error;
  }
}
try {
  const items = await probe("/v2/items");
  if (!items.length) throw new Error("Empty live catalog");
  const recent = await probe("/v2/orders/recent");
  report.catalogCount = items.length;
  report.recentCount = recent.length;
  for (const slug of [
    "arcane_energize",
    "revenant_prime_set",
    "primed_continuity",
  ]) {
    const rawItem = items.find((i) => i.slug === slug);
    if (!rawItem) throw new Error(`Missing item: ${slug}`);
    const item = normalizeItem(rawItem);
    const orders = await probe(`/v2/orders/item/${slug}`);
    const analyses = analyzeItem(item, orders, null, settings);
    report.items.push({
      slug,
      rawOrders: orders.length,
      variants: analyses.length,
      onlineSellers: analyses.reduce((sum, a) => sum + a.sellCount, 0),
      onlineBuyers: analyses.reduce((sum, a) => sum + a.buyCount, 0),
      referenceSources: [...new Set(analyses.map((a) => a.referenceKind))],
    });
  }
  if (settings.legacyHistory) {
    try {
      const stats = await probe("/v1/items/arcane_energize/statistics");
      report.legacyBuckets =
        stats.payload.statistics_closed["90days"]?.length || 0;
    } catch (error) {
      report.optionalLegacyError = error.code || "UNKNOWN";
    }
  }
  report.passed = true;
} catch (error) {
  report.error = { code: error.code || "UNKNOWN", message: error.message };
  process.exitCode = 1;
} finally {
  report.completedAt = new Date().toISOString();
  report.requests = client.requestCount;
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/live-validation.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
}
