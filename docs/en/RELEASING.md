# Windows releases and signing

**English** · [Italiano](../RELEASING.md)

Version 0.3.0 adds a signed build path. The delivered local executable is **unsigned**: no code-signing certificate was available in the developer's current Windows user store. A checksum verifies file integrity; it does not establish publisher identity or replace Authenticode.

## Build choices

`npm run dist` builds the portable and remains usable without a certificate. When `WIN_CSC_LINK` (or `CSC_LINK`) is provided through the build environment, signing is enabled. The corresponding password belongs in `WIN_CSC_KEY_PASSWORD` (or `CSC_KEY_PASSWORD`). Keep credentials out of source, logs and command history. Certificate files are ignored by Git; store private keys outside the checkout.

`npm run dist:signed` requires a configured certificate and enables electron-builder's `forceCodeSigning`: missing credentials or an unsuccessful signature stop the build. It uses SHA-256 and an RFC 3161 timestamp service. Supply a trusted publisher certificate using your certificate provider's supported setup. This project does not create a self-signed publisher, install trust roots or bypass Windows protections.

After building, generate `release/SHA256SUMS.txt` as in the Windows workflow. Verify the result with:

```powershell
pwsh -File scripts/verify-release.ps1 -Path 'release/warframeCBandS-0.3.0-win-x64.exe'
# For a release advertised as signed:
pwsh -File scripts/verify-release.ps1 -Path 'release/warframeCBandS-0.3.0-win-x64.exe' -RequireSigned
```

The second command requires Windows to report a valid signature. Verify both the unpacked application and portable when distributing a signed release. A trusted signature does not guarantee that SmartScreen already recognizes a new publisher or binary.

## Repeatable validation

Run `npm test`, `npm run format:check`, source and packaged `npm run test:e2e`, and portable startup before distribution. `npm run test:live` creates `artifacts/live-validation.json` with UTC start/end times, version, endpoint results, market context and counts, without player names. It performs five public GET requests; append `-- --legacy` only when explicitly checking the deprecated optional history route. A successful snapshot does not guarantee later availability. Live checks remain manual and outside deterministic CI.

References: [electron-builder Windows signing](https://www.electron.build/v26/docs/features/code-signing/code-signing-win/), [Microsoft SignTool](https://learn.microsoft.com/dotnet/framework/tools/signtool-exe).
