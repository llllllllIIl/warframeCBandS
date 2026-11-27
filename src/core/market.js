import { FRESH_MS } from "../shared/settings.js";

const DAY = 86_400_000;
const ATTRS = [
  "rank",
  "charges",
  "amberStars",
  "cyanStars",
  "subtype",
  "perTrade",
];
export const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b),
    middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};
const text = (value) =>
  String(value ?? "")
    .replace(/[\r\n\t]/g, " ")
    .trim()
    .slice(0, 160);
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function normalizeItem(raw) {
  if (
    !raw ||
    typeof raw.id !== "string" ||
    !/^[a-z0-9_]+$/.test(raw.slug ?? "")
  )
    return null;
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t) => typeof t === "string")
    : [];
  if (tags.includes("arcane_enhancement") || raw.slug.startsWith("arcane_")) {
    if (!tags.includes("arcane")) tags.push("arcane");
  } else if (raw.maxRank != null && !tags.includes("mod")) tags.push("mod");
  return {
    id: raw.id,
    slug: raw.slug,
    name: text(raw.i18n?.en?.name || raw.slug.replaceAll("_", " ")),
    icon: raw.i18n?.en?.thumb || raw.i18n?.en?.icon || null,
    tags,
    maxRank: raw.maxRank ?? null,
    maxCharges: raw.maxCharges ?? null,
    maxAmberStars: raw.maxAmberStars ?? null,
    maxCyanStars: raw.maxCyanStars ?? null,
    subtypes: Array.isArray(raw.subtypes) ? raw.subtypes : [],
    bulkTradable: Boolean(raw.bulkTradable),
  };
}

export function variantKey(variant) {
  return JSON.stringify(
    ATTRS.map((k) => variant[k] ?? (k === "perTrade" ? 1 : null)),
  );
}

export function variantLabel(v) {
  const parts = [];
  if (v.rank != null) parts.push(`Rango ${v.rank}`);
  if (v.charges != null) parts.push(`${v.charges} cariche`);
  if (v.amberStars != null) parts.push(`${v.amberStars} stelle ambra`);
  if (v.cyanStars != null) parts.push(`${v.cyanStars} stelle ciano`);
  if (v.subtype) parts.push(v.subtype);
  if (v.perTrade > 1) parts.push(`Lotto di ${v.perTrade}`);
  return parts.join(" · ") || "Standard";
}

export function normalizeOrder(raw, item, settings) {
  if (
    !raw ||
    !["buy", "sell"].includes(raw.type) ||
    typeof raw.id !== "string" ||
    raw.visible === false
  )
    return null;
  if (raw.itemId && raw.itemId !== item.id) return null;
  const user = raw.user;
  if (!user || !["online", "ingame"].includes(user.status) || user.banned)
    return null;
  if (settings.ingameOnly && user.status !== "ingame") return null;
  if (
    settings.ownName &&
    text(user.ingameName).toLowerCase() === settings.ownName.toLowerCase()
  )
    return null;
  if (
    user.platform !== settings.platform &&
    !(settings.crossplay && user.crossplay === true)
  )
    return null;
  if (
    typeof user.id !== "string" ||
    !/^[a-zA-Z0-9_.#-]{1,64}$/.test(user.ingameName ?? "")
  )
    return null;
  const perTrade = item.bulkTradable ? raw.perTrade : 1;
  if (
    !integer(raw.platinum, 1, 900000) ||
    !integer(raw.quantity, 1, 9999) ||
    !integer(perTrade, 1, 6) ||
    raw.quantity < perTrade ||
    raw.quantity % perTrade !== 0
  )
    return null;
  const variant = { perTrade };
  for (const [key, maxKey] of [
    ["rank", "maxRank"],
    ["charges", "maxCharges"],
    ["amberStars", "maxAmberStars"],
    ["cyanStars", "maxCyanStars"],
  ]) {
    if (item[maxKey] != null) {
      if (!integer(raw[key], 0, item[maxKey])) return null;
      variant[key] = raw[key];
    } else variant[key] = null;
  }
  if (item.subtypes.length) {
    if (!item.subtypes.includes(raw.subtype)) return null;
    variant.subtype = raw.subtype;
  } else variant.subtype = null;
  return {
    id: raw.id,
    type: raw.type,
    platinum: raw.platinum,
    unitPrice: raw.platinum / perTrade,
    quantity: raw.quantity,
    variant,
    variantKey: variantKey(variant),
    user: {
      id: user.id,
      name: user.ingameName,
      status: user.status,
      reputation: Number(user.reputation) || 0,
      platform: user.platform,
    },
    createdAt: raw.createdAt || null,
  };
}

// v1 daily buckets are reported closed orders, not independently observed in-game sales.
export function comparableHistory(
  payload,
  item,
  variant,
  settings,
  now = Date.now(),
) {
  if (
    settings.crossplay ||
    item.bulkTradable ||
    item.maxCharges != null ||
    item.maxAmberStars != null ||
    item.maxCyanStars != null ||
    item.subtypes.length
  )
    return [];
  const rows = payload?.payload?.statistics_closed?.["90days"];
  if (!Array.isArray(rows)) return [];
  const byDay = new Map();
  for (const row of rows) {
    // Some legacy responses include open buy/sell series. Never treat these as completed sales.
    if (row.order_type && row.order_type !== "closed") continue;
    const timestamp = Date.parse(row.datetime);
    if (
      !Number.isFinite(timestamp) ||
      timestamp > now ||
      timestamp < now - 90 * DAY
    )
      continue;
    if (item.maxRank != null && row.mod_rank !== variant.rank) continue;
    if (item.maxRank == null && row.mod_rank != null && row.mod_rank !== 0)
      continue;
    const price = Number(row.avg_price),
      volume = Number(row.volume),
      med = Number(row.median);
    if (
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(volume) ||
      volume <= 0 ||
      !Number.isFinite(med) ||
      med <= 0
    )
      continue;
    const day = new Date(timestamp).toISOString().slice(0, 10);
    // Daily buckets should be unique; reject duplication rather than inflate volume.
    if (!byDay.has(day))
      byDay.set(day, { date: day, timestamp, price, median: med, volume });
  }
  return [...byDay.values()].sort((a, b) => a.timestamp - b.timestamp);
}

function uniqueOrders(orders, ascending) {
  const used = new Set();
  return [...orders]
    .sort((a, b) =>
      ascending ? a.unitPrice - b.unitPrice : b.unitPrice - a.unitPrice,
    )
    .filter((o) => {
      if (used.has(o.user.id)) return false;
      used.add(o.user.id);
      return true;
    });
}

export function analyzeItem(
  item,
  rawOrders,
  stats,
  settings,
  now = Date.now(),
) {
  const groups = new Map(),
    seen = new Set();
  for (const raw of rawOrders) {
    const order = normalizeOrder(raw, item, settings);
    if (!order || seen.has(order.id)) continue;
    seen.add(order.id);
    if (!groups.has(order.variantKey)) groups.set(order.variantKey, []);
    groups.get(order.variantKey).push(order);
  }
  return [...groups.entries()].map(([key, orders]) => {
    const sells = uniqueOrders(
      orders.filter((o) => o.type === "sell"),
      true,
    );
    const buys = uniqueOrders(
      orders.filter((o) => o.type === "buy"),
      false,
    );
    const bestSell = sells[0] || null,
      bestBuy = buys[0] || null,
      variant = orders[0].variant;
    const history = comparableHistory(stats, item, variant, settings, now);
    const last7 = history.filter((r) => r.timestamp >= now - 7 * DAY);
    const volume7d = last7.reduce((s, r) => s + r.volume, 0);
    const average = volume7d
      ? last7.reduce((s, r) => s + r.price * r.volume, 0) / volume7d
      : null;
    const historicalMedian = volume7d
      ? last7.reduce((s, r) => s + r.median * r.volume, 0) / volume7d
      : null;
    const hasRecentHistory =
      last7.length >= 3 &&
      volume7d >= 10 &&
      last7.at(-1).timestamp >= now - 2 * DAY;
    // Each candidate is compared with other distinct sellers in the full book.
    // Keep at most ten candidates per variant to bound cache and IPC sizes.
    const offers = sells.slice(0, 10).map((order) => {
      const others = sells.filter((o) => o.user.id !== order.user.id);
      const askingMedian =
        others.length >= 5 ? median(others.map((o) => o.unitPrice)) : null;
      const reference = hasRecentHistory
        ? askingMedian == null
          ? historicalMedian
          : Math.min(historicalMedian, askingMedian)
        : askingMedian;
      const referenceKind = hasRecentHistory
        ? "closed"
        : askingMedian != null
          ? "asking"
          : "none";
      const saving = reference ? reference - order.unitPrice : null;
      return {
        order,
        askingMedian,
        reference,
        referenceKind,
        saving,
        discount: saving != null ? (saving / reference) * 100 : null,
      };
    });
    const {
      askingMedian = null,
      reference = null,
      referenceKind = "none",
      saving = null,
      discount = null,
    } = offers[0] || {};
    const spread =
      bestSell && bestBuy
        ? Math.max(
            0,
            ((bestSell.unitPrice - bestBuy.unitPrice) / bestSell.unitPrice) *
              100,
          )
        : null;
    const dailyVolume = history.length ? volume7d / 7 : null;
    const demandScore = Math.min(35, buys.length * 3.5);
    const volumeScore = hasRecentHistory
      ? Math.min(45, (Math.log10(1 + dailyVolume) / Math.log10(501)) * 45)
      : 0;
    const spreadScore = spread == null ? 0 : Math.max(0, 20 - spread / 2.5);
    const liquidity = Math.round(demandScore + volumeScore + spreadScore);
    return {
      id: `${item.slug}:${key}`,
      item,
      variant,
      variantKey: key,
      variantLabel: variantLabel(variant),
      bestSell,
      bestBuy,
      sells: sells.slice(0, 5),
      buys: buys.slice(0, 5),
      offers,
      sellCount: sells.length,
      buyCount: buys.length,
      average,
      askingMedian,
      reference,
      referenceKind,
      saving,
      discount,
      spread,
      dailyVolume,
      volume7d,
      history,
      liquidity,
      liquidityConfidence: hasRecentHistory
        ? "storico + domanda"
        : "solo domanda attuale",
      updatedAt: now,
      observations: [],
    };
  });
}

export function qualifies(a, settings, now = Date.now()) {
  return Boolean(
    a.bestSell &&
    a.reference &&
    a.reference >= (settings.minValue ?? 0) &&
    now - a.updatedAt <= FRESH_MS &&
    a.discount >= settings.minDiscount &&
    a.saving >= settings.minSaving &&
    a.bestSell.platinum <= settings.maxPrice &&
    (settings.minVolume === 0 ||
      (a.liquidityConfidence === "storico + domanda" &&
        a.dailyVolume >= settings.minVolume)),
  );
}

export function bargainOffers(analysis, settings, now = Date.now()) {
  if (now - analysis.updatedAt > FRESH_MS) return [];
  const offers =
    analysis.offers ||
    (analysis.bestSell
      ? [
          {
            order: analysis.bestSell,
            reference: analysis.reference,
            referenceKind: analysis.referenceKind,
            askingMedian: analysis.askingMedian,
            saving: analysis.saving,
            discount: analysis.discount,
          },
        ]
      : []);
  return offers.filter((offer) =>
    qualifies({ ...analysis, ...offer, bestSell: offer.order }, settings, now),
  );
}

// Cached v0.1/v0.2 rows may contain legacy references. Turning v1 off must
// remove those references immediately, including for individual seller rows.
export function withoutLegacyHistory(analysis) {
  const offers = (analysis.offers || []).map((offer) => {
    const reference = offer.askingMedian ?? null;
    const saving = reference ? reference - offer.order.unitPrice : null;
    return {
      ...offer,
      reference,
      referenceKind: reference ? "asking" : "none",
      saving,
      discount: saving == null ? null : (saving / reference) * 100,
    };
  });
  const first = offers[0];
  return {
    ...analysis,
    offers,
    history: [],
    average: null,
    dailyVolume: null,
    volume7d: 0,
    reference: first?.reference ?? null,
    referenceKind: first?.referenceKind ?? "none",
    saving: first?.saving ?? null,
    discount: first?.discount ?? null,
    liquidity: Math.round(
      Math.min(35, analysis.buyCount * 3.5) +
        (analysis.spread == null ? 0 : Math.max(0, 20 - analysis.spread / 2.5)),
    ),
    liquidityConfidence: "solo domanda attuale",
  };
}

export function buildWhisper(item, order, intent, demo = false) {
  if (!["buy", "sell"].includes(intent)) throw new Error("Azione non valida.");
  const expected = intent === "buy" ? "sell" : "buy";
  if (order.type !== expected) throw new Error("Tipo di ordine incompatibile.");
  if (!/^[a-zA-Z0-9_.#-]{1,64}$/.test(order.user.name))
    throw new Error("Nome giocatore non valido.");
  const v = order.variant,
    attributes = [];
  if (v.rank != null) attributes.push(`rank ${v.rank}`);
  if (v.charges != null) attributes.push(`${v.charges} charges`);
  if (v.amberStars != null) attributes.push(`${v.amberStars} amber stars`);
  if (v.cyanStars != null) attributes.push(`${v.cyanStars} cyan stars`);
  if (v.subtype) attributes.push(text(v.subtype));
  const suffix = attributes.length ? ` (${attributes.join(", ")})` : "";
  const amount = v.perTrade > 1 ? `${v.perTrade}x ` : "";
  return `/w ${order.user.name} Hi! I want to ${intent}: ${amount}${text(item.name)}${suffix} for ${order.platinum} platinum. (warframe.market) [${demo ? "DEMO " : ""}warframeCB&S]`;
}
