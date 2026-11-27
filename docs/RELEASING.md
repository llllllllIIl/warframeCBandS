# Release Windows e firma

[English](en/RELEASING.md) · **Italiano**

La versione 0.3.0 aggiunge una build con firma obbligatoria. L'eseguibile locale consegnato resta **non firmato**: nel profilo Windows dello sviluppatore non era disponibile un certificato di firma codice. Il checksum controlla l'integrità del file; non certifica l'identità dell'autore e non sostituisce Authenticode.

## Scegliere la build

`npm run dist` crea il portable anche senza certificato. La firma viene attivata quando l'ambiente di build fornisce `WIN_CSC_LINK` (o `CSC_LINK`). La password va in `WIN_CSC_KEY_PASSWORD` (o `CSC_KEY_PASSWORD`). Non inserire credenziali in sorgenti, log o cronologia dei comandi. Git ignora i file dei certificati; conserva le chiavi private fuori dalla cartella del progetto.

`npm run dist:signed` richiede un certificato configurato e attiva `forceCodeSigning` di electron-builder: credenziali mancanti o firma non riuscita fermano la build. Usa SHA-256 e un servizio timestamp RFC 3161. Serve un certificato attendibile dell'autore, configurato secondo le istruzioni del fornitore. Il progetto non crea un autore autofirmato, non installa certificati radice e non aggira le protezioni Windows.

Dopo la build genera `release/SHA256SUMS.txt` come nel workflow Windows, poi verifica:

```powershell
pwsh -File scripts/verify-release.ps1 -Path 'release/warframeCBandS-0.3.0-win-x64.exe'
# Per una release dichiarata firmata:
pwsh -File scripts/verify-release.ps1 -Path 'release/warframeCBandS-0.3.0-win-x64.exe' -RequireSigned
```

Il secondo comando richiede una firma valida secondo Windows. Verifica sia l'app nella cartella unpacked sia il portable prima di distribuire una release firmata. Una firma attendibile non garantisce il riconoscimento immediato da parte di SmartScreen.

## Verifica ripetibile

Prima della distribuzione esegui `npm test`, `npm run format:check`, `npm run test:e2e` su sorgenti e app impacchettata e controlla l'avvio del portable. `npm run test:live` produce `artifacts/live-validation.json` con orari UTC iniziale/finale, versione, endpoint, mercato e conteggi, senza nomi dei giocatori. Esegue cinque GET pubbliche; aggiungi `-- --legacy` solo per controllare esplicitamente lo storico deprecato opzionale. Una verifica riuscita non garantisce disponibilità futura. Le verifiche live restano manuali e separate dalla CI deterministica.

Riferimenti: [firma Windows electron-builder](https://www.electron.build/v26/docs/features/code-signing/code-signing-win/), [Microsoft SignTool](https://learn.microsoft.com/dotnet/framework/tools/signtool-exe).
