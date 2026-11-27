# Verifica della versione 0.1.0

Verifica eseguita il **27 novembre 2026** su Windows x64, con Node.js 26.13.0, Electron 45.5.0 e dipendenze del lockfile.

## Motore e integrazione

`npm test`: **25 test superati**, senza accesso al gioco. Copertura di confronti fra ranghi e attributi esatti, medie ponderate, riferimenti senza duplicazioni per venditore, lotti, filtri di mercato, limiti HTTP condivisi, Retry-After, risposte HTML/403, ordini rimossi, variazioni di prezzo, scadenza dei messaggi, persistenza e separazione della demo.

`npm run format:check`: sorgenti e documentazione conformi al formatter. `git diff --check`: nessun errore di whitespace. `npm audit`, incluso lo sviluppo: **zero vulnerabilità note** al momento del controllo.

## Interfaccia desktop

Test su Electron reale e sulla versione impacchettata in `release/win-unpacked/`: **sette scenari superati**, nessun errore del renderer:

1. Avvio, sandbox del renderer, demo visibile e grafico con curva effettivamente disegnata.
2. Ricerca del catalogo, intervalli del grafico e watchlist.
3. Buy, anteprima con prezzo/rango e copia verificata negli appunti.
4. Flash sell al miglior compratore e indisponibilità per un altro rango senza compratori.
5. Classifica di liquidità e ricerca nell’intero catalogo.
6. Modifica e salvataggio dei filtri, con stato vuoto quando nessuna offerta li soddisfa.
7. Pausa/ripresa e layout senza overflow orizzontale a 1600 e 1140 pixel.

Gli E2E usano dati simulati e nomi fittizi, verificano che `window.require` e `window.process` siano assenti e ripristinano il testo degli appunti presente all’inizio del test. Gli screenshot dimostrativi sono stati ispezionati visivamente.

## Binario

`npm run dist`: portable Windows x64 generato correttamente, con metadati `warframeCB&S` e versione `0.1.0.0`. L’eseguibile non è firmato. Il checksum esatto è consegnato nel file `release/SHA256SUMS.txt`, insieme al binario locale; gli artifact compilati sono esclusi da Git.

È stato avviato anche il file portable finale, verificando estrazione del runtime, caricamento della pagina applicativa, disponibilità del bridge IPC e catalogo demo di 12 oggetti. Il wrapper portable non inoltra l’output diagnostico richiesto dal launcher E2E: i sette scenari completi sono quindi eseguiti sull’app impacchettata in `win-unpacked`, mentre il portable riceve un controllo separato di avvio.

## Accesso al servizio live

Il client diretto e il controllo d’avvio dell’app impacchettata hanno osservato **HTTP 403 / Cloudflare** dalla rete di sviluppo. Il controllo ha verificato modalità live, monitor sospeso, errore presente nell’interfaccia, catalogo vuoto e nessuna sostituzione automatica con dati demo.

**Non è stato verificato un flusso di prezzi live riuscito.** La compatibilità con il contratto v2 deriva dalla documentazione ufficiale e dai test con fixture; il funzionamento dalla rete dell’utilizzatore dipende dall’accessibilità del servizio. Lo storico v1 è opzionale e non supportato ufficialmente.

## Controlli ripetibili

```powershell
npm ci
node node_modules/electron/install.js
npm test
npm run build
npm run test:e2e
npm run dist
$env:WFM_EXE = (Resolve-Path -LiteralPath 'release/win-unpacked/warframeCB&S.exe').Path
npm run test:e2e
node scripts/check-live-ui.mjs
Remove-Item Env:WFM_EXE
npm run test:live
```

L’ultimo comando termina con errore se il servizio live è bloccato; non viene eseguito nella CI deterministica. La build GitHub Actions è definita separatamente e il suo stato deve essere controllato nel relativo run: questa verifica locale non equivale a un run CI remoto completato.
