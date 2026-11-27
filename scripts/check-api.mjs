import { MarketClient } from "../src/core/api.js";
import { DEFAULT_SETTINGS } from "../src/shared/settings.js";

try {
  const client = new MarketClient();
  const items = await client.request("/v2/items", DEFAULT_SETTINGS);
  console.log(`OK catalogo: ${items.length} oggetti.`);
  const recent = await client.request("/v2/orders/recent", DEFAULT_SETTINGS);
  console.log(`OK ordini recenti: ${recent.length}.`);
  const item = items.find((i) => i.slug === "arcane_energize") || items[0];
  const orders = await client.request(
    `/v2/orders/item/${item.slug}`,
    DEFAULT_SETTINGS,
  );
  console.log(`OK ordini ${item.slug}: ${orders.length}.`);
  try {
    const stats = await client.request(
      `/v1/items/${item.slug}/statistics`,
      DEFAULT_SETTINGS,
    );
    console.log(
      `OK storico legacy: ${stats.payload.statistics_closed["90days"]?.length || 0} bucket.`,
    );
  } catch (error) {
    console.warn(`Storico opzionale indisponibile: ${error.message}`);
  }
} catch (error) {
  console.error(`${error.code || "ERROR"}: ${error.message}`);
  process.exitCode = 1;
}
