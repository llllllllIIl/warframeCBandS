# warframeCB&S

**English** · [Italiano](README.it.md)

**A Windows trading desk for finding underpriced sellers, comparing prices and preparing manual trades on warframe.market.**

Version **0.3.0**. The application interface is currently Italian; documentation is available in English and Italian. This project is independent of Digital Extremes and warframe.market. It reads public marketplace APIs, with no access to Warframe's process, memory, logs or files and no automated game input or messaging.

The project title is **warframeCB&S**. The repository and executable use the technical name **warframeCBandS** for tool compatibility.

> **Developer note — Cloudflare WARP:** on my personal development PC, live API access does not work while WARP is enabled and returns HTTP 403. This documents behavior observed on that PC, not a claim that WARP fails on every computer. [Connection troubleshooting](docs/en/TROUBLESHOOTING.md#cloudflare-warp-on-the-developers-personal-pc).

![Trading desk in demo mode; all displayed values are simulated](docs/assets/desktop-demo.png)

**Appearance:** choose Light, Dark or Follow Windows in **Impostazioni → Tema**, or use the sun/moon button in the top bar. The saved choice also controls the native window theme. Demo preferences stay temporary.

**Version 0.3.0:** monitoring and default details use **v2 only**. The reference is the median of at least five other distinct sellers, not an average of completed sales. Local charts retain up to 192 actual asking-price observations over 48 hours, sampled at least 15 minutes apart. Legacy v1 history is **off by default** and requested only for an opened, compatible detail after explicitly enabling **Impostazioni → Abilita storico legacy v1**. Its availability and declared volumes remain unsupported upstream. Disabling it removes cached historical references immediately.

![Dark theme with simulated values](docs/assets/desktop-demo-dark.png)

## Where it helps

- Compare asking prices with a clearly identified reference before spending platinum.
- Find online sellers offering the same exact variant below that reference.
- Find online buyers for a manual Flash sell and inspect available demand.

A discount alone does not establish resale demand. Check the variant, reference, order freshness and available buyers. Liquidity is an estimate; the app does not guarantee a sale, completion time or profit.

## Features

- **Underpriced sellers:** up to the ten cheapest distinct sellers per variant, with seller name, status, price, reference, discount, estimated savings and a Buy button for that exact order.
- **Quick filters:** maximum total lot price, minimum discount and minimum item reference value. Search by item or seller; sort by discount, lowest unit price or total savings per lot.
- **Price and reference:** current unit price and the median of other comparable asks by default. The optional legacy provider can add a clearly labeled seven-day average of reported closed orders.
- **Side chart:** actual v2 asking-price observations collected locally over up to 48 hours. Optional legacy history adds 7/30/90-day reported averages and volume, when comparable.
- **Liquidity:** a descriptive score based on online buyers, reported volume and spread.
- **Buy and Flash sell:** retrieve current orders, prepare an exact-variant whisper and check the order again before copying it. Sending remains manual.
- **Watchlist and full catalog search:** follow specific items or inspect any ordinary catalog item on demand.
- **CSV export:** exports filtered rows with seller, savings, reference source and observation time.
- **Explicit demo mode:** synthetic prices and players, no network calls and no writes to the live cache.

## Fast search and minimum platinum value

Defaults are **20 pl minimum reference value**, **80 active items per cycle plus the watchlist**, **20% minimum discount** and **5 pl minimum savings per unit**. All are configurable. The initial maximum total lot price is 10,000 pl; reduce the budget filter to your actual spending limit.

The 20 pl threshold applies to the **item's reference value per unit**, not the seller's asking price. A 35 pl reference with a 5 pl asking price can still qualify. New-item selection initially uses prices in recent orders; previously analyzed items can use comparable references cached within 24 hours. Watchlisted items are included in the scan regardless of value, while opportunity filters still apply.

Fast mode selects candidates from recent activity and known references, using observed demand and liquidity when available. It scans a subset of the catalog to keep the cycle manageable. The active limit can be set from 10 to 300 items, plus the watchlist; network latency, queued requests and a large watchlist can still lengthen a cycle. There is no fixed cycle-time guarantee.

Choose **Impostazioni → Modalità di ricerca → Catalogo completo** for the slower full-catalog rotation. Manual catalog search remains available in either mode. Fast mode cannot guarantee detection of every market offer or an unseen item's bargain when no qualifying recent activity or known reference is available.

Full-catalog mode now advances through unvisited items on every ordinary turn, reuses recent-item coverage and permits at most one turn in five to refresh an already covered watchlist item. Background books are reused for 60 seconds. The redundant 500 ms post-request pause is removed in Live; the global **600 ms request-start spacing** is unchanged. A completed fast cycle waits before refreshing fresh books. The dashboard shows a remaining-time estimate and the last successful API response. With 3,893 items the HTTP-spacing floor alone is about **39 minutes** for a full pass (80 items: about **48 seconds**), before latency, watchlist refreshes, retries and interactive requests. These are theoretical floors, not measured full-pass times or guarantees.

## Windows executable

```text
release/warframeCBandS-0.3.0-win-x64.exe
```

Double-click the **Windows x64 portable** executable. Node.js is not required on the destination computer. Initial runtime extraction can take a few seconds. Close an already running older version before opening the new executable, because the app uses a single-instance lock.

Live mode starts with fast search. If API access is blocked, the app displays the error and offers an explicit switch to demo mode. Demo data never silently replaces live data.

To launch demo mode directly in PowerShell:

```powershell
& '.\release\warframeCBandS-0.3.0-win-x64.exe' --demo
```

The local binary is unsigned. Its SHA-256 checksum is delivered in `release/SHA256SUMS.txt`. The repository contains source and a Windows build workflow. Successful GitHub Actions runs upload the portable and its checksum as run artifacts; they do not automatically publish public releases.

For certificate setup and the fail-closed `npm run dist:signed` build, read [Windows release signing](docs/en/RELEASING.md). The delivered binary remains unsigned until a trusted certificate is supplied.

## Usage

1. Open **Impostazioni** and choose your platform and crossplay preferences. The default market is PC without crossplay.
2. Optionally enter your in-game name to exclude your own orders.
3. Set your budget, minimum reference value, discount and savings. Keep fast mode for a smaller active scan.
4. Open **Opportunità**, then inspect **Venditori sotto prezzo**. Rows identify individual sellers. Search by item or seller and choose a sort order.
5. Select an item for its exact variant, chart, reference and order book. Use the star to follow it.
6. Press **Buy** for a seller or **Flash sell** for the best matching online buyer.
7. Review the fresh price, lot quantity, rank and player name. Copy the whisper and send it manually when you choose.

These actions do not purchase, sell, publish listings or contact players automatically. No game or marketplace credentials are required.

## Price methodology

Comparisons keep **rank, charges, amber/cyan stars, subtype and lot size** separate. Unit price is `platinum / perTrade`; the whisper retains the total lot price and exact quantity.

The seven-day average is `sum(daily average × daily volume) / sum(volume)` from comparable legacy reported-closed-order buckets. It is not calculated from asking prices.

Each candidate's discount uses:

1. A weighted average of daily medians over seven days, if at least three recent buckets, ten reported units and a bucket within two days exist. When available, the median of other live asks caps that historical reference downward.
2. Otherwise, the median asks of at least **five other distinct sellers** of the same variant, explicitly labeled as asking prices.
3. No reference and no opportunity if comparable data is insufficient.

The candidate's own seller is excluded from its asking-price reference. One user cannot create extra comparables through repeated orders. The first ten cheapest distinct sellers are evaluated separately against the full comparable book. The maximum budget applies to the **total lot price**; minimum savings applies **per unit**.

Legacy history is not used for crossplay or bulk-tradable, charge, star and subtype combinations that cannot be compared precisely. Opportunities expire three minutes after their last check. Prepared quotes expire after 60 seconds; copying performs another availability and price check.

Reported closed volume is not a complete, independently verified record of in-game trades. Removed listings are not counted as sales. Read the full [methodology](docs/en/METHODOLOGY.md).

## API access and live verification

| Purpose              | Endpoint                                                     |
| -------------------- | ------------------------------------------------------------ |
| Catalog              | `GET https://api.warframe.market/v2/items`                   |
| Recent activity      | `GET https://api.warframe.market/v2/orders/recent`           |
| Full item order book | `GET https://api.warframe.market/v2/orders/item/{slug}`      |
| Optional history     | `GET https://api.warframe.market/v1/items/{slug}/statistics` |

**Latest live check: 27 November 2026, 22:16 CET (21:16 UTC), version 0.3.0.** All five public v2 GETs succeeded: **3,893 catalog items**, **306 recent orders**, and full books with **1,433 Arcane Energize**, **1,416 Revenant Prime Set**, and **1,263 Primed Continuity orders** before filtering. No v1 request was made. See the [timestamped JSON report](docs/assets/live-validation-2026-11-27.json) and [validation details](docs/en/VALIDATION.md). Counts are a dated snapshot, not current quotes.

The developer reports that **WARP-enabled access fails on their personal development PC**. The app does not change WARP settings or bypass challenges. If you experience the same error, compare connectivity with WARP temporarily paused, then press **Riprova**, or **Passa a Live** from demo mode. See the [validation report](docs/en/VALIDATION.md).

The official docs describe v1 as deprecated and unsupported. History is optional: v2 order monitoring continues when history is unavailable, using sufficiently supported asking-price references or actual local observations.

All network operations share one queue, with at least **600 ms between starts** and one active HTTP request. Recent orders are requested at most once every 60 seconds; the endpoint returns up to 500 online-user orders from four hours. Catalog cache lifetime is 24 hours; history cache lifetime is six hours. Local observations are sampled every 15 minutes, retaining up to 192 points per variant for 48 hours. Timeouts, bounded retries and global `Retry-After` waits also apply to button requests.

Official references: [API introduction](https://docs.warframe.market/docs/intro/), [headers and limits](https://docs.warframe.market/docs/api/overview/), [catalog](https://docs.warframe.market/docs/api/manifests/), [orders](https://docs.warframe.market/docs/api/orders/), [models](https://docs.warframe.market/docs/data-models/), [API rules](https://docs.warframe.market/docs/rules/overview/) and [terms](https://warframe.market/tos). The terms ask developers to contact marketplace staff before making API applications public. This repository is initially private for personal development; its existence does not imply staff approval.

## Local development and builds

Use Windows x64 and Node.js 24 or 26 with npm. Direct dependencies and the dependency graph are pinned in the lockfile.

```powershell
npm ci
node node_modules/electron/install.js
npm run dev
# Or, using the production bundle:
npm run build
npm start
npm run demo
# Build the portable:
npm run dist
```

The explicit Electron installation command also works when npm has paused dependency lifecycle scripts. `npm run dist:dir` generates `release/win-unpacked/`. Launchers invoke JavaScript files directly to support Windows paths containing `&`.

```powershell
npm test
npm run format:check
npm run build
npm run test:e2e
npm run test:live
npm audit
```

Engine tests use deterministic fixtures. Desktop E2E tests launch real Electron in demo mode and verify seller selection, budget filters, minimum value, scan settings, charts, Buy, Flash sell and clipboard behavior. `test:live` performs read-only public API checks and reports connection failures; it is separate from deterministic CI. Reports and screenshots are saved under ignored `artifacts/`.

To test the packaged app:

```powershell
$env:WFM_EXE = (Resolve-Path -LiteralPath 'release/win-unpacked/warframeCB&S.exe').Path
npm run test:e2e
Remove-Item Env:WFM_EXE
```

## Documentation and privacy

Read [architecture](docs/en/ARCHITECTURE.md), [methodology](docs/en/METHODOLOGY.md), [troubleshooting](docs/en/TROUBLESHOOTING.md), [validation](docs/en/VALIDATION.md), [contributing](CONTRIBUTING.en.md), [security](SECURITY.en.md) and the [changelog](CHANGELOG.en.md). Each translated document links to its Italian counterpart.

The stack is Electron, React, Vite, Recharts and Lucide. The renderer follows [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security): sandbox, context isolation, Node disabled, a local application protocol and a restricted IPC bridge.

Preferences, watchlist, catalog and analyses are stored in `%APPDATA%\warframeCB&S\market-state.json`. Corrupt caches are preserved with a `.corrupt-<timestamp>` suffix. Demo analyses and preferences do not enter the live cache. The app has no application telemetry, stored passwords, access to Warframe files or background service after its windows are closed. The marketplace sees the IP used by your connection, including a WARP/VPN egress IP when applicable. Clipboard changes only follow a user copy action; item pages open in the default browser on request.

Source is licensed under [MIT](LICENSE). Warframe names, trademarks and related content belong to their respective owners.
