# Price and liquidity methodology

**English** · [Italiano](../METHODOLOGY.md)

**Version 0.3.0:** monitoring and default details use **v2 only**. The reference is the median of at least five other distinct sellers, not an average of completed sales. Local charts retain up to 192 actual asking-price observations over 48 hours, sampled at least 15 minutes apart. Legacy v1 history is **off by default** and requested only for an opened, compatible detail after explicitly enabling **Impostazioni → Abilita storico legacy v1**. Its availability and declared volumes remain unsupported upstream. Disabling it removes cached historical references immediately.

Full-catalog mode now advances through unvisited items on every ordinary turn, reuses recent-item coverage and permits at most one turn in five to refresh an already covered watchlist item. Background books are reused for 60 seconds. The redundant 500 ms post-request pause is removed in Live; the global **600 ms request-start spacing** is unchanged. A completed fast cycle waits before refreshing fresh books. The dashboard shows a remaining-time estimate and the last successful API response. With 3,893 items the HTTP-spacing floor alone is about **39 minutes** for a full pass (80 items: about **48 seconds**), before latency, watchlist refreshes, retries and interactive requests. These are theoretical floors, not measured full-pass times or guarantees.

## Accepted data and exact variants

The catalog comes from the v2 `data` array. Orders require an ID, positive integer price, valid quantity, identified owner, usable whisper name and `online` or `ingame` status. Hidden orders, banned/offline users, your configured name, incompatible platforms and missing/out-of-range attributes are excluded. Bulk quantity must be a multiple of `perTrade`. Order IDs are deduplicated.

Variant keys contain rank, charges, amber stars, cyan stars, subtype and lot size. Different lot sizes remain separate. Tables compare unit prices; whispers retain total lot prices and quantities.

## References and individual sellers

History accepts positive averages, medians and volumes from non-future buckets within 90 days. Ranks must match exactly. Open-order series and duplicate day/rank buckets do not inflate volume.

With `V7` equal to reported volume over seven days:

```text
average7 = Σ(dailyAverage × dailyVolume) / V7
weightedDailyMedians7 = Σ(dailyMedian × dailyVolume) / V7
averageDailyVolume = V7 / 7
```

The second value is a weighted average of daily medians, not the median of individual trades, which are unavailable. Eligible history requires at least three seven-day buckets, `V7 >= 10` and a bucket within two days.

Keep the cheapest sell order per distinct seller and the highest buy order per distinct buyer. Evaluate up to the ten cheapest distinct sellers per variant, using the full comparable book for each candidate. Exclude that candidate's seller from its own asking-price reference.

```text
if history is eligible:
    reference = min(weightedDailyMedians7, medianOtherAsks if available)
else if at least five other distinct sellers exist:
    reference = medianOtherAsks
else:
    reference = unavailable

savingsPerUnit = reference - askingPricePerUnit
discountPercent = 100 × savingsPerUnit / reference
```

Each opportunity must pass budget, discount, savings, volume and freshness filters. The default minimum reference value is **20 pl per unit**. A lower asking price can qualify: for example, a 5 pl ask against a 35 pl reference. Maximum spending applies to the whole lot; minimum savings applies per unit. A positive minimum volume requires eligible comparable history. Asking-price medians limit individual outliers but can still be affected by several users; they do not guarantee resale value.

## Fast scan selection

The default scope is up to **80 active items plus the watchlist**. New items enter through compatible recent buy/sell prices reaching the minimum value. Previously analyzed items can enter through a comparable reference observed within 24 hours. Recent activity and available liquidity determine priority. Watchlist items are always included in scanning, while opportunity filters still apply.

Admission is a preliminary item selection step. It can use an order from any supported rank to decide to inspect the item; discount calculations always compare the exact rank and attributes. An unseen item with only a very cheap recent ask can be missed until other qualifying activity, manual inspection or watchlist inclusion supplies context. Fast mode does not cover every market offer.

Coverage is measured against the active pool. Recent-activity refreshes retain visited items for the current cycle. Users can select the slower full-catalog mode, which visits unvisited items and bounds repeated watchlist refreshes. Network delays, retries and a larger watchlist can lengthen cycles.

## Liquidity score

The descriptive 0–100 score is:

```text
demand = min(35, distinctOnlineBuyers × 3.5)
volume = min(45, log10(1 + averageDailyVolume) / log10(501) × 45)
spreadPercent = max(0, 100 × (bestAsk - bestBid) / bestAsk)
spread = max(0, 20 - spreadPercent / 2.5)
liquidity = round(demand + volume + spread)
```

Volume contributes zero without eligible history. Spread contributes zero if either side is unavailable. Confidence identifies history plus demand or current demand only. Buyers are deduplicated within a variant; one user can appear in several variants. This score does not measure actual trade completion time.

## Missing history and trade messages

The legacy v1 route is optional and unsupported upstream. It is not used where bulk-tradable items, charges, stars, subtypes or crossplay cannot be compared precisely. Local charts instead record actual observed asking prices every 15 minutes and label them as asks, never completed sales.

Buy refreshes the selected seller's order. Flash sell finds the highest online bid for the selected exact variant. A prepared quote has a main-process token, a 60-second lifetime and a market-context generation. Copying reads the book again and rejects changed price, owner, name, variant or availability. One message covers one available lot. Conditions can still change between copying and manual sending; the app cannot reserve an order.
