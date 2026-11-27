// Synthetic fixtures only. Values are not fetched market prices.
export function createDemo(now = Date.now()) {
  const entries = [
    ["arcane_energize", "Arcane Energize", ["arcane"], 5, 72, 112, 69, 178],
    [
      "glaive_prime_set",
      "Glaive Prime Set",
      ["prime", "set"],
      null,
      195,
      270,
      185,
      96,
    ],
    [
      "revenant_prime_set",
      "Revenant Prime Set",
      ["prime", "set"],
      null,
      38,
      58,
      36,
      318,
    ],
    ["primed_continuity", "Primed Continuity", ["mod"], 10, 44, 67, 41, 226],
    [
      "wisp_prime_set",
      "Wisp Prime Set",
      ["prime", "set"],
      null,
      65,
      92,
      62,
      284,
    ],
    ["galvanized_chamber", "Galvanized Chamber", ["mod"], 10, 12, 19, 11, 384],
    ["arcane_avenger", "Arcane Avenger", ["arcane"], 5, 19, 24, 18, 142],
    [
      "saryn_prime_set",
      "Saryn Prime Set",
      ["prime", "set"],
      null,
      110,
      128,
      98,
      113,
    ],
    ["rolling_guard", "Rolling Guard", ["mod"], 10, 12, 14, 10, 405],
    [
      "nekros_prime_set",
      "Nekros Prime Set",
      ["prime", "set"],
      null,
      90,
      101,
      84,
      135,
    ],
    ["arcane_grace", "Arcane Grace", ["arcane"], 5, 25, 31, 23, 118],
    ["adaptation", "Adaptation", ["mod"], 10, 11, 12, 10, 492],
  ];
  const catalog = [],
    books = new Map(),
    statistics = new Map();
  for (const [
    index,
    [slug, name, tags, maxRank, ask, avg, bid, dailyVolume],
  ] of entries.entries()) {
    const item = {
      id: `demo-item-${index}`,
      slug,
      tags,
      ...(maxRank != null ? { maxRank } : {}),
      i18n: { en: { name } },
    };
    catalog.push(item);
    const makeOrder = (
      type,
      n,
      price,
      rank = maxRank == null ? undefined : 0,
    ) => ({
      id: `${slug}-${type}-${n}-${rank ?? "std"}`,
      itemId: item.id,
      type,
      platinum: price,
      quantity: 1 + (n % 3),
      visible: true,
      ...(rank != null ? { rank } : {}),
      createdAt: new Date(now - n * 80000).toISOString(),
      user: {
        id: `demo-${slug}-${type}-${n}`,
        ingameName: `Demo_${type === "sell" ? "Seller" : "Buyer"}_${index}_${n}`,
        status: n % 3 === 0 ? "online" : "ingame",
        platform: "pc",
        crossplay: true,
        reputation: 12 + n * 17,
      },
    });
    const orders = [makeOrder("sell", 0, ask)];
    for (let n = 1; n <= 9; n++)
      orders.push(makeOrder("sell", n, Math.round(avg * (0.96 + n * 0.015))));
    if (slug === "arcane_energize") orders[1].platinum = 80;
    for (let n = 0; n < 7; n++)
      orders.push(makeOrder("buy", n, Math.max(1, bid - n * 2)));
    if (maxRank != null)
      orders.push(makeOrder("sell", 15, avg * (maxRank + 1), maxRank));
    books.set(slug, orders);
    const rows = [];
    for (let day = 89; day >= 0; day--) {
      const datetime = new Date(now - (day + 0.25) * 86400000).toISOString();
      const trend = 1 + Math.sin(day * 0.23 + index) * 0.075 + day * 0.0005;
      rows.push({
        datetime,
        avg_price: Math.round(avg * trend * 100) / 100,
        median: Math.round(avg * trend),
        volume: Math.round(dailyVolume * (0.8 + Math.cos(day) * 0.12)),
        ...(maxRank != null ? { mod_rank: 0 } : {}),
      });
    }
    statistics.set(slug, {
      payload: { statistics_closed: { "90days": rows } },
    });
  }
  return { catalog, books, statistics };
}
