# Contributing to warframeCB&S

**English** · [Italiano](CONTRIBUTING.md)

Use Node.js 24 or 26. Run `npm ci`, then `node node_modules/electron/install.js`. For offline development, build and run `npm run demo`; for Vite development use `npm run dev -- --demo`.

## Changes and verification

Describe the concrete problem and resulting behavior. Preserve the distinction between live data, cache, demo, asking prices and reported closures. Keep ranks, lot sizes and attributes separate. All requests must use the shared identified and rate-limited client.

For calculation, scan scheduling or bridge changes, add meaningful behavior tests. Run `npm test`, `npm run build`, `npm run test:e2e` and `npm run format:check` for code changes. For documentation-only changes, check formatting, links and factual consistency. Keep English and Italian versions aligned.

Do not add game-memory access, injection, hooks, automated input, automatic whispers or automated trading. Trading features must prepare user-reviewed, validated copyable messages. Keep passwords and tokens out of code, fixtures and issues. Demo values must never become live history. Render remote text without injecting HTML.

Public API features must follow the [marketplace rules](https://docs.warframe.market/docs/rules/overview/) and [terms](https://warframe.market/tos), including staff contact before public distribution where required. Network bug reports should distinguish the developer's local WARP observation from results on other devices.

Keep the lockfile current. Checksums identify individual build artifacts; builds from different machines or dates are not guaranteed byte-for-byte identical. Record source commit, version, checks and limits of live verification for releases.
