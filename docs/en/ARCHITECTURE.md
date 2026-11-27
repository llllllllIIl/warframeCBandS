# Architecture

**English** · [Italiano](../ARCHITECTURE.md)

**Version 0.3.0:** monitoring and default details use **v2 only**. The reference is the median of at least five other distinct sellers, not an average of completed sales. Local charts retain up to 192 actual asking-price observations over 48 hours, sampled at least 15 minutes apart. Legacy v1 history is **off by default** and requested only for an opened, compatible detail after explicitly enabling **Impostazioni → Abilita storico legacy v1**. Its availability and declared volumes remain unsupported upstream. Disabling it removes cached historical references immediately.

Full-catalog mode now advances through unvisited items on every ordinary turn, reuses recent-item coverage and permits at most one turn in five to refresh an already covered watchlist item. Background books are reused for 60 seconds. The redundant 500 ms post-request pause is removed in Live; the global **600 ms request-start spacing** is unchanged. A completed fast cycle waits before refreshing fresh books. The dashboard shows a remaining-time estimate and the last successful API response. With 3,893 items the HTTP-spacing floor alone is about **39 minutes** for a full pass (80 items: about **48 seconds**), before latency, watchlist refreshes, retries and interactive requests. These are theoretical floors, not measured full-pass times or guarantees.

```mermaid
flowchart LR
  U[React dashboard] --> P[Restricted preload API]
  P --> M[Electron main process]
  M --> E[Analysis and scan engine]
  E --> Q[Shared HTTP queue]
  Q --> W[Public warframe.market APIs]
  E --> D[Local JSON cache]
  M --> C[Clipboard on request]
```

## Process boundaries

There is no connection to Warframe. The application does not enumerate the game process, open its memory, read game files/logs, install drivers, use hooks or send input.

`src/ui/main.jsx` implements navigation, seller rows, quick filters, charts, settings and message previews. The renderer has no Node.js, filesystem, credentials or configurable API hosts. Graphics are local SVGs; API text is rendered through React. The Content Security Policy excludes remote scripts and dynamic execution.

`electron/preload.cjs` exposes individual operations without exposing raw `ipcRenderer` methods or events. `electron/main.js` validates window, main frame and origin for every request. Navigation, new windows and renderer permission requests are blocked. The only externally openable URL is a validated catalog item's warframe.market page.

`app://ui/` serves files inside `dist/`, checking resolved path boundaries. The window enables sandbox, context isolation and web security. A CommonJS bootstrap asynchronously imports the ESM main module for Electron tooling compatibility. Clipboard writes follow quote validation; CSV exports use a native save dialog and neutralize formula-leading cells.

## Network and scan engine

`src/core/api.js` accepts only allowlisted read routes on `https://api.warframe.market`. It refuses redirects, sends a descriptive User-Agent, imposes 12-second timeouts and validates response shapes. One queue serializes requests with at least 600 ms between starts; trade revalidation has priority over queued analysis.

Network failures, 429, 509 and 5xx have at most three total attempts and a global cooldown. `Retry-After` supports seconds and HTTP dates, bounded at two minutes. A v2 403 stops monitoring and reports the failure. The app does not solve challenges or impersonate a browser. Optional v1 history can fail separately.

`src/core/engine.js` loads the full catalog for search. The default fast scope selects up to 80 items from recent compatible order prices and references observed within 24 hours, plus all watchlisted items. The minimum reference-value default is 20 pl. Recent activity and known liquidity influence selection. Watchlist items appear first; existing cycle coverage survives recent-order refreshes. The full-catalog option prioritizes unvisited coverage with bounded repeated watchlist refreshes.

Underpriced seller rows expand up to ten distinct candidates per variant; each reference excludes that candidate's seller and uses the complete comparable book. Other views remain aggregated by variant. Tables are paginated in the main process, 30 rows per page. Catalog searches return up to 60 matches from the full catalog. Full history is requested only for the selected detail panel, reducing IPC volume.

Changing platform, crossplay, excluded name or the in-game-only filter invalidates analyses, books and prepared quotes; late responses from old contexts are ignored. Changing minimum value or scan scope rebuilds the active pool and resets cycle coverage.

## Persistence and migration

`src/core/store.js` stores versioned JSON using serialized temporary-file writes followed by rename. An invalid cache is preserved with a `.corrupt-<timestamp>` suffix. Persisted analyses are retained up to seven days; expired observations cannot produce fresh opportunities. Candidate lists are bounded to ten sellers per variant. Old 0.1 caches without individual candidate lists can expose their existing best offer until refreshed.

New settings receive defaults when reading older preferences. Demo fixtures stay in memory and never save demo analyses or settings to the live cache. No authentication tokens or passwords are stored.
