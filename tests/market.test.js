import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeItem,
  normalizeItem,
  normalizeOrder,
  comparableHistory,
  qualifies,
  buildWhisper,
  variantKey,
  bargainOffers,
} from "../src/core/market.js";
import {
  DEFAULT_SETTINGS as settings,
  validateSettings,
} from "../src/shared/settings.js";

const now = Date.UTC(2026, 10, 27, 12);
const item = normalizeItem({
  id: "test",
  slug: "test_mod",
  maxRank: 10,
  i18n: { en: { name: "Test Mod" } },
});
const user = (n) => ({
  id: `user${n}`,
  ingameName: `Tenno_${n}`,
  status: "ingame",
  platform: "pc",
  crossplay: true,
});
const order = (n, platinum, options = {}) => ({
  id: `order${n}`,
  itemId: "test",
  type: "sell",
  platinum,
  rank: 0,
  quantity: 1,
  visible: true,
  user: user(n),
  ...options,
});
const stats = (rank = 0) => ({
  payload: {
    statistics_closed: {
      "90days": Array.from({ length: 7 }, (_, i) => ({
        datetime: new Date(now - (i + 0.25) * 86400000).toISOString(),
        avg_price: 100 + i,
        median: 100,
        volume: 10 + i,
        mod_rank: rank,
      })),
    },
  },
});

test("groups exact ranks; does not flag an unranked mod against max-rank prices", () => {
  const rows = analyzeItem(
    item,
    [
      order(0, 10),
      ...Array.from({ length: 8 }, (_, i) => order(i + 1, 100, { rank: 10 })),
    ],
    null,
    settings,
    now,
  );
  assert.equal(rows.length, 2);
  assert.equal(rows.find((a) => a.variant.rank === 0).reference, null);
  assert.equal(
    qualifies(
      rows.find((a) => a.variant.rank === 0),
      settings,
      now,
    ),
    false,
  );
  assert.equal(rows.find((a) => a.variant.rank === 10).reference, 100);
});
test("uses volume-weighted closed average and a conservative historical reference", () => {
  const rows = analyzeItem(
    item,
    [
      order(0, 50),
      ...Array.from({ length: 6 }, (_, i) => order(i + 1, 80)),
      order(9, 70, { type: "buy" }),
    ],
    stats(),
    settings,
    now,
  );
  assert.equal(rows[0].reference, 80);
  const expected =
    Array.from({ length: 7 }, (_, i) => (100 + i) * (10 + i)).reduce(
      (a, b) => a + b,
    ) / 91;
  assert.equal(rows[0].average, expected);
  assert.equal(rows[0].volume7d, 91);
  assert.equal(rows[0].referenceKind, "closed");
  assert.equal(qualifies(rows[0], settings, now), true);
});
test("one seller with many orders cannot manufacture the asking-price reference", () => {
  const rows = analyzeItem(
    item,
    [
      order(0, 10),
      ...Array.from({ length: 12 }, (_, i) =>
        order(i + 1, 9999, { user: user(1) }),
      ),
    ],
    null,
    settings,
    now,
  );
  assert.equal(rows[0].reference, null);
  assert.equal(rows[0].sellCount, 2);
});
test("current asking reference is explicitly distinct from a closed-sale average", () => {
  const [row] = analyzeItem(
    item,
    [order(0, 20), ...Array.from({ length: 5 }, (_, i) => order(i + 1, 100))],
    null,
    settings,
    now,
  );
  assert.equal(row.referenceKind, "asking");
  assert.equal(row.average, null);
  assert.equal(row.dailyVolume, null);
  assert.equal(row.discount, 80);
  assert.equal(qualifies(row, settings, now), true);
  assert.equal(qualifies(row, { ...settings, minVolume: 1 }, now), false);
  assert.equal(qualifies(row, settings, now + 180001), false);
});
test("filters offline, invisible, own, malformed and wrong-platform orders", () => {
  for (const raw of [
    order(1, 10, { user: { ...user(1), status: "offline" } }),
    order(1, 10, { visible: false }),
    order(1, -1),
    order(1, NaN),
    order(1, 10, { rank: 11 }),
    order(1, 10, { user: { ...user(1), ingameName: "x\n/w victim" } }),
    order(1, 10, { user: { ...user(1), platform: "xbox" } }),
  ])
    assert.equal(normalizeOrder(raw, item, settings), null);
  assert.equal(
    normalizeOrder(order(1, 10), item, { ...settings, ownName: "tenno_1" }),
    null,
  );
  assert.equal(
    normalizeOrder(
      order(1, 10, { user: { ...user(1), status: "online" } }),
      item,
      { ...settings, ingameOnly: true },
    ),
    null,
  );
  assert.ok(
    normalizeOrder(
      order(1, 10, { user: { ...user(1), platform: "xbox" } }),
      item,
      { ...settings, crossplay: true },
    ),
  );
});
test("v1 history excludes mismatched ranks, future data, duplicates and open orders", () => {
  const data = stats();
  const rows = data.payload.statistics_closed["90days"];
  rows.push(
    { ...rows[0] },
    { ...rows[0], mod_rank: 10 },
    { ...rows[0], datetime: new Date(now + 10000).toISOString() },
    { ...rows[0], order_type: "sell", volume: 99999 },
  );
  assert.equal(
    comparableHistory(data, item, { rank: 0 }, settings, now).length,
    7,
  );
  assert.equal(
    comparableHistory(data, item, { rank: 1 }, settings, now).length,
    0,
  );
  assert.equal(
    comparableHistory(
      data,
      item,
      { rank: 0 },
      { ...settings, crossplay: true },
      now,
    ).length,
    0,
  );
});
test("bulk prices are per unit and keep lot sizes separate; legacy history is ignored", () => {
  const bulk = normalizeItem({
    id: "test",
    slug: "test_bulk",
    bulkTradable: true,
  });
  const raw = order(0, 60, { perTrade: 6, quantity: 12 });
  const normalized = normalizeOrder(raw, bulk, settings);
  assert.equal(normalized.unitPrice, 10);
  assert.equal(normalizeOrder({ ...raw, quantity: 7 }, bulk, settings), null);
  assert.equal(
    comparableHistory(stats(), bulk, normalized.variant, settings, now).length,
    0,
  );
  assert.notEqual(variantKey({ perTrade: 1 }), variantKey({ perTrade: 6 }));
  const message = buildWhisper(bulk, normalized, "buy");
  assert.match(message, /6x test bulk for 60 platinum/);
});
test("charges, stars and subtype remain exact, and block inappropriate historical comparison", () => {
  const special = normalizeItem({
    id: "test",
    slug: "test_special",
    maxCharges: 3,
    maxAmberStars: 2,
    maxCyanStars: 4,
    subtypes: ["blueprint", "crafted"],
  });
  const make = (subtype) =>
    order(1, 40, { charges: 3, amberStars: 2, cyanStars: 4, subtype });
  const a = normalizeOrder(make("blueprint"), special, settings),
    b = normalizeOrder(make("crafted"), special, settings);
  assert.notEqual(a.variantKey, b.variantKey);
  assert.equal(normalizeOrder(make("invalid"), special, settings), null);
  assert.equal(
    comparableHistory(stats(), special, a.variant, settings, now).length,
    0,
  );
});
test("whispers retain the marketplace format, exact price, rank and application attribution", () => {
  const sell = normalizeOrder(order(1, 42), item, settings);
  assert.equal(
    buildWhisper(item, sell, "buy"),
    "/w Tenno_1 Hi! I want to buy: Test Mod (rank 0) for 42 platinum. (warframe.market) [warframeCB&S]",
  );
  const buy = normalizeOrder(
    order(2, 35, { type: "buy", rank: 10 }),
    item,
    settings,
  );
  assert.match(
    buildWhisper(item, buy, "sell", true),
    /want to sell: Test Mod \(rank 10\) for 35 platinum.*\[DEMO warframeCB&S\]/,
  );
  assert.throws(() => buildWhisper(item, sell, "sell"));
});
test("settings reject unknown keys, invalid markets, strings and out-of-range values", () => {
  for (const bad of [
    { platform: "unknown" },
    { crossplay: "true" },
    { minDiscount: 99 },
    { maxPrice: NaN },
    { minVolume: "5" },
    { endpoint: "http://attacker" },
    { ownName: "two names" },
    { minValue: -1 },
    { scanLimit: 5 },
    { scanLimit: 20.5 },
    { scanMode: "unlimited" },
  ])
    assert.throws(() => validateSettings(bad));
  assert.equal(validateSettings({ minDiscount: 25 }).minDiscount, 25);
});

test("finds several underpriced sellers and excludes each candidate from its own reference", () => {
  const [a] = analyzeItem(
    item,
    [
      order(0, 10),
      order(1, 50),
      ...Array.from({ length: 5 }, (_, i) => order(i + 2, 100)),
    ],
    null,
    settings,
    now,
  );
  const offers = bargainOffers(a, settings, now);
  assert.deepEqual(
    offers.map((o) => o.order.user.name),
    ["Tenno_0", "Tenno_1"],
  );
  assert.deepEqual(
    offers.map((o) => o.reference),
    [100, 100],
  );
  assert.deepEqual(
    offers.map((o) => o.saving),
    [90, 50],
  );
  assert.equal(bargainOffers(a, { ...settings, maxPrice: 20 }, now).length, 1);
  assert.equal(bargainOffers(a, settings, now + 180001).length, 0);
});

test("minimum item value applies to the reference while a bargain can cost less than that minimum", () => {
  const [a] = analyzeItem(
    item,
    [order(0, 5), ...Array.from({ length: 5 }, (_, i) => order(i + 1, 35))],
    null,
    settings,
    now,
  );
  assert.equal(qualifies(a, { ...settings, minValue: 20 }, now), true);
  assert.equal(qualifies(a, { ...settings, minValue: 40 }, now), false);
});
