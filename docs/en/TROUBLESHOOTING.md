# Troubleshooting

**English** · [Italiano](../TROUBLESHOOTING.md)

## HTTP 403 / Cloudflare

API access may be rejected for the client's network. Monitoring stops and displays the error. Retry later or explore the separate demo. Credentials are not required. A browser loading the website does not guarantee that an independent API client can connect.

## Cloudflare WARP on the developer's personal PC

**Developer report, 27 November 2026:** on my personal development PC, with Cloudflare WARP enabled, live warframe.market API access does not work and returns HTTP 403. This records a local observation on that PC, not a universal claim about WARP or other users' computers.

Subsequent checks on the same date successfully retrieved real catalog, orders and history data. To compare connectivity on your computer, temporarily pause WARP, open Live mode and press **Riprova**. From demo mode, use **Passa a Live**. Repeating the comparison with WARP enabled helps distinguish connection-dependent behavior from a temporary service error. The application does not manage or disable WARP for you.

WARP can change the IP used to reach a website: [official Cloudflare FAQ](https://developers.cloudflare.com/warp-client/known-issues-and-faq/). A Cloudflare 403 identifies the website's protection and alone does not establish which network component caused it. The application does not bypass challenges or change security settings.

## Slow scans or low-value items

Use **Impostazioni → Modalità di ricerca → Rapida**. Version 0.3.0 defaults to a **20 pl minimum reference value** and **80 active items per cycle plus the watchlist**. Increase the minimum or reduce the pool to focus scanning. A large watchlist still lengthens cycles.

The threshold does not exclude a sub-20 pl ask for an item with a qualifying higher reference. However, initial selection of unseen items depends on recent activity, so fast mode covers a subset. Search for a specific item and follow it, or select full-catalog mode for wider coverage.

## No average or chart history

The v1 history endpoint is deprecated and unsupported. The app continues using v2 books, identifies asking-price references and avoids combining incompatible ranks or attributes. Local observations are sampled at least 15 minutes apart; leave the app open and follow an item to collect points. A missing average is not silently replaced with a completed-sale claim.

## No opportunities

Check connection, active-pool coverage, platform, crossplay, in-game status and thresholds. A positive minimum volume excludes items without eligible comparable history. A cheap ask needs a supported reference before it qualifies. The default minimum reference is 20 pl, while minimum savings is 5 pl per unit.

## Flash sell is disabled

No online buy order matches the selected rank, charges, stars, subtype and lot. A buyer for another rank does not establish demand for this variant. Refresh the book; the app does not place or accept orders for you.

## Copying is rejected

The quote may have expired, the player may be offline, or price/availability may have changed. Close the preview, refresh and prepare a new Buy or Flash sell message. The selected seller's order is rechecked before copying.

## Settings and upgrades

Changing markets invalidates quotes. Demo settings are temporary; save from Live mode for persistence. Close an older running version before opening 0.3.0. The monitor runs only while the app is open and does not start with Windows automatically.

If a development install lacks Electron, run `node node_modules/electron/install.js`. Launch scripts support Windows folder names containing `&`. A corrupt cache is preserved automatically; with the app closed, you can rename `%APPDATA%\warframeCB&S\market-state.json` to start fresh while retaining a backup.

For bug reports, include version, platform, exact variant, filters, Live/Demo mode, WARP state and the visible error. Do not include credentials. Clearly distinguish simulated values from live data.

## Theme and missing history

Choose **Impostazioni → Tema** or the sun/moon button. Local prices accumulate only while the app runs and need two samples at least 15 minutes apart. Legacy history is off by default; enable it explicitly only if needed. Keep minimum declared volume at 0 when using v2 alone; a positive volume filter requires comparable legacy data. See [release signing](RELEASING.md) for signature verification.
