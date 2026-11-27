# Security

**English** · [Italiano](SECURITY.md)

The application reads public catalog/orders, optional history, a local cache and user-requested CSV/clipboard output. It does not require marketplace or game credentials.

The renderer uses sandbox, context isolation, disabled Node.js, CSP, restricted IPC and origin/frame validation. The local protocol checks served paths. HTTP redirects are refused and arbitrary API hosts cannot be configured. The app does not read Warframe processes, memory, files or logs, install hooks or simulate input.

Demo mode performs no network requests and does not save into the live cache. Remote values are rendered as React text. Trade messages are generated and revalidated in the main process before clipboard writes. The cache contains public order/player information encountered during scanning and should be treated as the user's local data.

## Reporting and dependencies

For a private repository, report issues privately to the owner. Enable GitHub private vulnerability reporting before any future public distribution. Do not publish credentials, personal files or exploitable details in public issues. Include version, minimal synthetic reproduction and impact; access to the game or another person's account is unnecessary.

The lockfile fixes the dependency graph. The `minimatch` override addresses GHSA-g3hv-75wg-m249 in build dependencies and is included in verified Windows packaging. Run `npm audit` when updating dependencies; audit findings reflect advisories known at that time.

The portable is unsigned. Compare the specific artifact's checksum with `SHA256SUMS.txt`. No updates are installed automatically. The app does not change WARP, network or Windows security settings; a reported WARP-dependent 403 is a connectivity observation rather than a guarantee about all networks.
