# Version 0.3.0 validation

**English** · [Italiano](../VALIDATION.md)

Validation date: **27 November 2026**, Windows x64, Node.js 26.13.0, Electron 45.5.0 and lockfile dependencies.

## Current results

Version 0.3.0 passes **39 deterministic tests** and **10 source/packaged Electron scenarios**. New coverage checks v2-only defaults, detail-only opt-in legacy history, concurrent request deduplication, disabled-history cleanup, fallback after a missing legacy route, persisted theme preferences, complete catalog coverage without repeated recent scans, and light/dark/system appearance. Screenshots of both themes are included in the README. Historical 0.2.0 results below remain dated context.

The fresh **27 November 2026, 21:16:39–21:16:42 UTC (22:16 CET)** smoke check issued exactly **five public v2 GETs**, with legacy history disabled. All succeeded: catalog **3,893**; recent orders **306**; Arcane Energize book **1,433**, Revenant Prime Set **1,416**, Primed Continuity **1,263** raw orders. Exact normalization produced 4, 1 and 5 online variants respectively. The [machine-readable report](../assets/live-validation-2026-11-27.json) includes version, start/end times, context, route outcomes, durations and counts. No seller identities or game data are recorded. This is a point-in-time result, not a continuing availability guarantee.

`npm run test:live` overwrites an ignored report in `artifacts/live-validation.json` on each explicit run, including failures. It makes no v1 request unless `-- --legacy` is supplied. The dashboard separately shows the age of the most recent successful API response. A complete 3,893-item Live pass was **not** benchmarked; documented 39-minute/48-second spacing floors are calculations, not measured end-to-end durations.

The delivered 0.3.0 development binary is **not signed**. No code-signing certificate was present in the current Windows user store. Required-signing configuration is tested, but a trusted signed build cannot be validated without a certificate. See [release signing and verification](RELEASING.md). This limitation remains open; checksums do not replace publisher authentication.

## Previous 0.2.0 results

## Engine and scan behavior

The engine suite passed **30 tests** covering exact variants, weighted averages, distinct-seller references, candidate-owner exclusion, multiple offers per item and buying the selected seller's order. It also covers budgets, minimum reference value, seller search, expiry, market filters, shared HTTP limits, Retry-After, HTML/403 errors, removed orders and persistence.

New cases confirm that a 5 pl ask can qualify against a 35 pl reference with a 20 pl minimum. Scan tests cover the bounded fast pool, preliminary low-value/offline exclusions, watchlist inclusion and preserved cycle coverage when recent activity refreshes. Full-catalog rotation remains tested separately.

## Desktop and executable

The Electron suite and packaged application passed **nine scenarios**: startup/isolation/chart, individual bargain sellers and budget/sort controls, catalog/chart/watchlist, Buy/clipboard, Flash sell/rank separation, liquidity/catalog filtering, 20 pl/80-item scan preferences, saved filters/empty state, and pause/resume/layout at 1600 and 1140 pixels.

Desktop tests use synthetic users and prices, verify that `window.require` and `window.process` are absent and restore initial clipboard text. Reports are written to `artifacts/e2e-report.json`. They do not perform real trades.

The build generates the unsigned Windows x64 portable `release/warframeCBandS-0.2.0-win-x64.exe`, with checksums in `release/SHA256SUMS.txt`. Full E2E scenarios use `win-unpacked`; portable extraction/startup is checked separately because its wrapper does not forward the diagnostic output needed by the E2E launcher.

Formatting, local documentation links and whitespace are checked before committing. Remote CI state is available in [GitHub Actions](https://github.com/llllllllIIl/warframeCBandS/actions); local checks do not imply that a remote run has completed.

## Live access and the developer's WARP report

Initial checks returned **HTTP 403 / Cloudflare**, with monitoring stopped and no automatic switch to demo. **The developer reports that live access fails with WARP enabled on their personal development PC.** This is a local observation rather than a universal WARP compatibility claim.

Subsequent checks on the same date successfully retrieved **3,893 catalog items**, **244 recent orders**, **1,434 Arcane Energize book orders before filtering**, and **176 legacy history buckets**. A PC Revenant Prime Set analysis produced 77 sellers, 7 buyers, a 50 pl minimum ask, a seven-day average around 52.1 pl and 89 historical chart points.

An additional live check of the 0.2.0 engine selected an **80-item active pool** from the 3,893-item catalog and found **10 qualifying underpriced offers** after inspecting its first item.

These are dated snapshots, not current quotes. Reading and analyzing real data was verified; Buy and Flash sell are tested in demo and remain manual. Validation scripts do not change WARP settings. Later availability depends on network and service access. Legacy v1 history remains optional and officially unsupported.

## Repeat the checks

```powershell
npm ci
node node_modules/electron/install.js
npm test
npm run format:check
npm run build
npm run test:e2e
npm run dist
$env:WFM_EXE = (Resolve-Path -LiteralPath 'release/win-unpacked/warframeCB&S.exe').Path
npm run test:e2e
Remove-Item Env:WFM_EXE
npm run test:live
```

The live command is read-only, reports blocked connections as failures and is excluded from deterministic CI.
