# warframeCB&S

**Un trading desk desktop per risparmiare platini e preparare scambi manuali su warframe.market.**

App Windows in italiano, indipendente da Digital Extremes e da warframe.market. Legge le API pubbliche del marketplace; non si collega al gioco, non legge o scrive memoria, non simula input e non invia messaggi automaticamente.

Il titolo del progetto è **warframeCB&S**. Il nome tecnico della repository e dell’eseguibile usa **warframeCBandS**, per compatibilità con GitHub e gli strumenti Windows.

![Trading desk in modalità demo: tutti i valori sono simulati](docs/assets/desktop-demo.png)

## Funzioni

- **Opportunità:** individua inserzioni online sotto un riferimento comparabile, con soglie di sconto, risparmio, prezzo e volume.
- **Prezzo e media:** mostra prezzo corrente per unità, media ponderata delle chiusure dichiarate negli ultimi 7 giorni e fonte del riferimento usato per lo sconto.
- **Grafico laterale:** andamento delle medie e dei volumi dichiarati su 7, 30 o 90 giorni. In assenza di storico mostra solo osservazioni effettivamente raccolte dall’app.
- **Liquidità:** classifica le varianti usando compratori online, volumi dichiarati e spread. Il punteggio è una stima, non una previsione certa dei tempi di vendita.
- **Buy:** ricontrolla l’inserzione selezionata e prepara il messaggio di acquisto. Un ulteriore controllo avviene prima della copia negli appunti.
- **Flash sell:** cerca il miglior ordine di acquisto online per la stessa variante e prepara il messaggio di vendita al prezzo effettivamente richiesto dal compratore.
- **Catalogo e watchlist:** ricerca su tutti gli oggetti ordinari esposti dal catalogo v2; priorità di monitoraggio per gli oggetti seguiti.
- **Esportazione CSV:** esporta la vista filtrata, con modalità, mercato, riferimenti, prezzo e data del controllo.
- **Demo esplicita:** permette di provare tutte le funzioni con dati e giocatori fittizi, senza chiamate di rete e senza contaminare la cache live.

## Eseguibile Windows

La compilazione produce:

```text
release/warframeCBandS-0.1.0-win-x64.exe
```

È un eseguibile **portable per Windows x64**: avvialo con doppio clic. Non richiede Node.js sul computer di destinazione. La prima estrazione del runtime può richiedere alcuni secondi.

Il programma apre la modalità live. Se la rete o Cloudflare impediscono l’accesso alle API, mostra il motivo e offre di aprire la demo. Non sostituisce mai automaticamente i dati reali con una simulazione.

Per aprire direttamente la demo da PowerShell:

```powershell
& '.\release\warframeCBandS-0.1.0-win-x64.exe' --demo
```

Il binario locale non è firmato digitalmente. Windows può mostrare la verifica di un autore sconosciuto. Il checksum SHA-256 della build consegnata è in `release/SHA256SUMS.txt`; sorgenti e workflow consentono di ricompilarlo.

## Come usarla

1. Apri **Impostazioni**, scegli piattaforma e preferenze crossplay. Il mercato iniziale è PC, senza crossplay.
2. Inserisci facoltativamente il tuo nome in gioco per escludere le tue inserzioni.
3. Imposta lo sconto minimo, il risparmio per unità, il tetto di spesa per lotto e l’eventuale volume minimo dichiarato.
4. Avvia il monitor. Il contatore di copertura indica quanta parte del catalogo è stata effettivamente controllata nel ciclo corrente.
5. Seleziona un oggetto per leggere variante, grafico, riferimento e ordini online. Usa la stella per seguirlo.
6. Premi **Buy** per un venditore, oppure **Flash sell** per il miglior compratore della variante selezionata.
7. Controlla prezzo, quantità, rango e nome del giocatore nella finestra. Copia il messaggio e invialo manualmente quando vuoi.

Buy e Flash sell **non comprano o vendono da soli** e non pubblicano annunci. Non servono credenziali di warframe.market né credenziali del gioco.

## Quali prezzi vengono confrontati

Ogni confronto mantiene separati **rango, cariche, stelle ambra/ciano, sottotipo e quantità per lotto**. Un mod a rango 0 non viene confrontato con lo stesso mod massimizzato. Il prezzo per unità è `platinum / perTrade`; il messaggio mantiene il prezzo totale del lotto e la quantità esatta.

La **media 7g** è `somma(prezzo medio giornaliero × volume) / somma(volume)` su bucket legacy delle chiusure dichiarate, compatibili con rango e mercato. Non viene ricavata dalle semplici richieste di vendita.

Per lo sconto:

1. Con almeno tre bucket recenti, dieci unità dichiarate e un bucket negli ultimi due giorni, si usa la media ponderata delle mediane giornaliere degli ultimi 7 giorni. Se disponibile, la mediana delle altre inserzioni online limita il riferimento storico verso il basso.
2. Se manca uno storico idoneo, servono almeno **cinque altri venditori distinti** della stessa variante. Si usa la mediana dei loro prezzi richiesti e l’interfaccia indica **“su inserzioni”**. Questa non è una media di transazioni concluse.
3. Se i dati non bastano, il riferimento rimane assente e l’oggetto non diventa un’opportunità.

Un singolo venditore con molte inserzioni non può aumentare artificialmente il numero dei comparabili. Gli ordini del venditore candidato sono esclusi dal riferimento delle altre inserzioni. Il filtro del prezzo massimo vale per il **lotto totale**, il risparmio minimo per **singola unità**.

Lo storico legacy non viene usato per crossplay, lotti, cariche, stelle e sottotipi non rappresentati in modo sufficientemente preciso. Le opportunità scadono dopo tre minuti dall’ultimo controllo; prima di copiare si ricontrolla comunque l’ordine online. Una quotazione preparata scade dopo 60 secondi.

Il volume riflette chiusure dichiarate dagli utenti del marketplace: non è un registro completo o verificato degli scambi nel gioco. Un ordine scomparso non viene contato come vendita. **Vendite frequenti e liquidità non garantiscono uno scambio né un profitto.**

La formula completa e i casi limite sono in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Monitoraggio e copertura

- Una sola coda di rete condivisa da monitor, ricerche e preparazione dei messaggi.
- Almeno **600 ms tra gli inizi delle richieste**, una sola richiesta HTTP attiva: al massimo due inizi di richiesta in una finestra di un secondo.
- Identità HTTP dedicata `warframeCBandS/0.1.0`, richieste pubbliche esclusivamente `GET`.
- Ordini recenti aggiornati al massimo una volta ogni 60 secondi; l’endpoint v2 restituisce fino a 500 ordini delle ultime quattro ore, non tutto il mercato in tempo reale.
- Catalogo completo a rotazione, con un turno ogni tre riservato al catalogo quando c’è coda prioritaria; negli altri turni si aggiornano watchlist e attività recente.
- Storico in cache per sei ore, catalogo per 24 ore; osservazioni locali ogni 15 minuti, fino a 96 punti per variante nelle ultime 48 ore.
- I limiti di frequenza e le attese `Retry-After` valgono anche per le richieste avviate dai pulsanti. Sono previsti timeout e tentativi limitati per rete/429/509/5xx.

Il primo giro sull’intero catalogo richiede tempo, anche ore, a seconda di quantità di oggetti, code prioritarie e latenza. La copertura a schermo è effettiva: l’app non promette di controllare ogni inserzione istantaneamente. I contratti personalizzati Riven/Lich/Sister non sono parte del catalogo di ordini ordinari supportato.

## API e stato della verifica live

Endpoint utilizzati:

| Scopo                       | Endpoint                                                     |
| --------------------------- | ------------------------------------------------------------ |
| Catalogo                    | `GET https://api.warframe.market/v2/items`                   |
| Attività recente            | `GET https://api.warframe.market/v2/orders/recent`           |
| Ordini completi per oggetto | `GET https://api.warframe.market/v2/orders/item/{slug}`      |
| Storico opzionale           | `GET https://api.warframe.market/v1/items/{slug}/statistics` |

Riferimenti primari: [introduzione](https://docs.warframe.market/docs/intro/), [header e limiti](https://docs.warframe.market/docs/api/overview/), [catalogo](https://docs.warframe.market/docs/api/manifests/), [ordini](https://docs.warframe.market/docs/api/orders/), [modelli](https://docs.warframe.market/docs/data-models/), [regole API](https://docs.warframe.market/docs/rules/overview/), [termini del servizio](https://warframe.market/tos).

**Verifica del 27 novembre 2026:** dalla rete dell’ambiente di sviluppo, gli endpoint live hanno risposto HTTP 403 con pagina Cloudflare. I percorsi v2 sono implementati secondo la documentazione ufficiale, con validazione del contratto e test deterministici. La ricezione di prezzi reali non è stata verificata in questo ambiente. Il programma segnala il blocco e non tenta di aggirarlo.

La documentazione ufficiale dichiara v1 deprecata e non supportata. Lo storico è quindi opzionale: se smette di funzionare, il resto dell’app continua a usare v2 e indica i riferimenti basati su inserzioni. Dopo la rimozione di v1 lo storico locale continuerà a crescere soltanto mentre l’app è aperta.

Le regole del marketplace possono cambiare. Prima di rendere pubblica un’app che usa queste API, i [termini del servizio, sezione 11](https://warframe.market/tos) chiedono di contattare lo staff di warframe.market. La repository iniziale è destinata a uso personale/privato; non implica l’approvazione dello staff.

## Sviluppo locale

Richiede Windows x64, Git e Node.js 24 o 26 con npm. Versioni dirette e lockfile sono inclusi. Il progetto non dipende da un backend da installare o da servizi a pagamento.

```powershell
npm ci
node node_modules/electron/install.js
npm run dev
```

Il secondo comando assicura che il runtime Electron sia scaricato anche se npm ha sospeso gli script delle dipendenze. Per avviare il codice già compilato:

```powershell
npm run build
npm start
# Oppure:
npm run demo
```

Per creare il portable Windows:

```powershell
npm run dist
```

`npm run dist:dir` genera invece la cartella `release/win-unpacked/`. I launcher invocano i file JavaScript direttamente per funzionare anche da cartelle Windows contenenti `&`, come la cartella originale di questo progetto.

## Verifiche

```powershell
npm test
npm run build
npm run test:e2e
npm run test:live
npm audit
```

- I test del motore verificano calcoli, filtri, varianti, coda HTTP, retry, messaggi, disponibilità e persistenza.
- Gli E2E avviano **Electron reale in modalità demo**: grafico, ricerca, watchlist, Buy, Flash sell, appunti, ranghi, impostazioni e layout. Non fanno trading e non dipendono dall’accesso live alle API.
- `test:live` legge tre endpoint pubblici e prova lo storico; termina con errore esplicito se la rete è bloccata. Non è parte dei test deterministici di CI.
- Screenshot e report dei test sono scritti in `artifacts/`, esclusa da Git. Lo screenshot demo della documentazione è in `docs/assets/`.

Per verificare anche il programma impacchettato:

```powershell
$env:WFM_EXE = (Resolve-Path '.\release\win-unpacked\warframeCB&S.exe').Path
npm run test:e2e
Remove-Item Env:WFM_EXE
```

Il workflow [build.yml](.github/workflows/build.yml) esegue i test su Windows e carica il portable e i checksum come artifact del run. Non pubblica automaticamente release pubbliche.

## Struttura

```text
electron/         bootstrap, finestra desktop, bridge IPC e icona
src/core/         client API, analisi, monitor, cache e fixture demo
src/shared/       impostazioni e costanti condivise
src/ui/           dashboard React e stili locali
scripts/          sviluppo, compilazione, test desktop e controllo API
tests/            test deterministici senza accesso al gioco
docs/             architettura, metodologia, utilizzo e verifica
.github/          CI, template issue e pull request
```

Stack: Electron, React, Vite, Recharts e Lucide. Nessun font, script o componente remoto è necessario per visualizzare l’interfaccia. La sicurezza del processo renderer segue le [indicazioni Electron](https://www.electronjs.org/docs/latest/tutorial/security): sandbox, context isolation, Node disabilitato, protocollo applicativo locale e IPC limitato.

## Dati locali e privacy

Preferenze, watchlist, catalogo e analisi sono in `%APPDATA%\warframeCB&S\market-state.json`. I file della demo non vengono salvati nella cache live. In caso di cache danneggiata viene conservata una copia `.corrupt-<timestamp>` e l’app riparte con dati nuovi.

Nessuna telemetria applicativa, nessuna password, nessun accesso ai file di Warframe, nessun servizio in background a finestra chiusa. Le richieste espongono al marketplace il normale indirizzo IP di rete. Gli appunti cambiano solo quando premi **Copia messaggio**. L’apertura della pagina di un oggetto avviene nel browser predefinito su tua richiesta.

Per segnalazioni e contributi leggi [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) e [CHANGELOG.md](CHANGELOG.md). Codice distribuito con [licenza MIT](LICENSE). Nomi, marchi e contenuti relativi a Warframe appartengono ai rispettivi titolari.
