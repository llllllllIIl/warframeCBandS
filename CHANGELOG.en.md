# Changelog

**English** · [Italiano](CHANGELOG.md)

## 0.3.0 — 2026-11-27

- Added complete light/dark/system appearance, a top-bar toggle and saved native-window preference.
- Removed the default dependency on deprecated v1: automatic scanning uses v2 only; legacy enrichment is opt-in, detail-only, deduplicated and cached. Cached historical references are removed when disabled.
- Faster full-catalog coverage without repeated recent-item scans; bounded watchlist refreshes, 60-second book reuse, no extra Live post-request pause, visible time estimate and successful-response age.
- Timestamped repeatable live validation report; five v2 requests verified on 27 November 2026 at 21:16 UTC.
- Added required-signing build, certificate-file exclusions and checksum/Authenticode verification. Delivered development binary remains unsigned because no certificate is configured.
- Expanded deterministic coverage to 39 tests and desktop coverage to 10 scenarios, including appearance and system preference.

## 0.2.0 — 2026-11-27

- Individual underpriced seller rows, up to ten distinct cheapest sellers per exact variant, with seller/status, reference, discount, savings and seller-specific Buy.
- Quick budget, minimum discount and reference-value filters; seller-name search and sorting by discount, price or total lot savings.
- Fast scan default: 20 pl minimum reference value and up to 80 active items per cycle plus the watchlist. Full-catalog scanning remains optional.
- English and Italian documentation, including the developer's WARP issue on their personal development PC.
- Updated live verification: real catalog, books and comparable historical averages successfully retrieved after the initial 403.
- Additional tests for multiple sellers, selected-order buying, minimum reference value, bounded scan scope and cycle fairness.

## 0.1.0 — 2026-11-27

- Initial Italian Windows desktop and x64 portable, v2 monitoring, optional history, liquidity, charts, watchlist, CSV and isolated demo mode.
- Manual Buy/Flash sell whispers with revalidation and no access to game memory or automated game input.
- Engine/desktop tests and a Windows build workflow.
- Explicit handling of the HTTP 403 first observed during development; later live checks are documented above.
