# Verifica della versione 0.3.0

[English](en/VALIDATION.md) · **Italiano**

Verifica del **27 novembre 2026**, Windows x64, Node.js 26.13.0, Electron 45.5.0 e dipendenze del lockfile.

## Risultati attuali

La 0.3.0 supera **39 test deterministici** e **10 scenari Electron su sorgenti e app impacchettata**. I nuovi controlli coprono uso iniziale solo v2, storico legacy su scelta esplicita e solo per dettaglio, deduplicazione delle richieste concorrenti, pulizia dei riferimenti disattivati, fallback con endpoint legacy assente, preferenza tema persistente, copertura completa senza ripetere i recenti e tema chiaro/scuro/sistema. Il README mostra entrambi i temi. I risultati 0.2.0 sotto rimangono come contesto datato.

La verifica aggiornata del **27 novembre 2026, 21:16:39–21:16:42 UTC (22:16 CET)** ha eseguito esattamente **cinque GET pubbliche v2**, con storico legacy disattivato. Tutte riuscite: catalogo **3.893**, recenti **306**, book Arcane Energize **1.433**, Revenant Prime Set **1.416**, Primed Continuity **1.263** ordini prima dei filtri. La normalizzazione esatta ha prodotto rispettivamente 4, 1 e 5 varianti online. Il [report JSON](assets/live-validation-2026-11-27.json) contiene versione, orari, mercato, endpoint, durate e conteggi, senza identità dei venditori o dati del gioco. È un risultato puntuale, non una garanzia continua.

`npm run test:live` aggiorna a ogni esecuzione esplicita `artifacts/live-validation.json`, ignorato da Git, anche in caso di errore. Nessuna v1 senza `-- --legacy`. La dashboard mostra separatamente l'età dell'ultima risposta API riuscita. **Non** è stato misurato un intero giro live da 3.893 oggetti: i limiti teorici di 39 minuti/48 secondi derivano dalla distanza HTTP, non da un benchmark completo.

Il binario di sviluppo 0.3.0 consegnato **non è firmato**. Nel profilo Windows corrente non era presente un certificato di firma codice. È verificata la configurazione di build con firma obbligatoria, ma senza certificato non è possibile validare una build firmata attendibile. Vedi [firma e verifica delle release](RELEASING.md). Questo limite rimane aperto: un checksum non autentica l'autore.

## Risultati precedenti 0.2.0

## Motore e ricerca

`npm test`: **30 test superati** su prezzi e varianti esatte, medie ponderate, venditori distinti, riferimenti che escludono il candidato, più offerte per oggetto e acquisto del venditore selezionato. Sono coperti budget, minimo di riferimento, ricerca per venditore, scadenze, filtri di mercato, rate limit condiviso, Retry-After, risposte HTML/403, ordini rimossi e persistenza.

I nuovi controlli verificano che un acquisto a 5 pl possa qualificarsi contro un riferimento di 35 pl con soglia minima 20 pl. Verificano anche il limite del gruppo rapido, l’esclusione preliminare di attività di basso valore/offline, l’inclusione della watchlist e l’assenza di riavvii del ciclo a ogni refresh dei recenti. La rotazione completa rimane verificata separatamente.

## Interfaccia desktop

La suite Electron e la versione impacchettata hanno superato **nove scenari**:

1. Avvio, renderer isolato, demo esplicita e curva del grafico disegnata.
2. Più venditori sotto prezzo, ordine Buy selezionato, budget e ordinamento.
3. Ricerca catalogo, intervalli del grafico e watchlist.
4. Buy, anteprima e copia effettiva negli appunti.
5. Flash sell al miglior compratore e separazione fra ranghi.
6. Liquidità e ricerca nell’intero catalogo.
7. Minimo 20 pl, ciclo rapido da 80 oggetti e selezione della modalità completa.
8. Salvataggio dei filtri e stato vuoto corretto.
9. Pausa/ripresa e layout a 1600 e 1140 pixel.

I test desktop usano dati e giocatori simulati, controllano l’assenza di `window.require` e `window.process` e ripristinano il testo degli appunti iniziale. I report sono in `artifacts/e2e-report.json`. I test non effettuano scambi reali.

## Binario e controlli

La build produce `release/warframeCBandS-0.2.0-win-x64.exe`, portable Windows x64 non firmato. Il checksum è in `release/SHA256SUMS.txt`. Gli E2E completi usano l’app impacchettata in `win-unpacked`; il wrapper portable viene verificato separatamente nell’avvio, perché non inoltra l’output diagnostico richiesto dal launcher E2E.

Formatting, link locali e whitespace vengono controllati prima del commit. Lo stato della CI remota è visibile nei [run GitHub Actions](https://github.com/llllllllIIl/warframeCBandS/actions); un risultato locale non equivale a un run remoto completato.

## Dati live e WARP

I primi controlli hanno osservato **HTTP 403 / Cloudflare**, con monitor sospeso e nessun passaggio automatico alla demo. **Lo sviluppatore segnala che sul proprio PC personale di sviluppo, con WARP attivo, la connessione live non funziona.** Questa è un’osservazione locale; non implica un blocco di WARP su ogni PC.

Le verifiche successive del 27 novembre hanno avuto successo:

| Controllo                | Risultato osservato           |
| ------------------------ | ----------------------------- |
| Catalogo v2              | 3.893 oggetti                 |
| Ordini recenti           | 244                           |
| Book Arcane Energize     | 1.434 ordini prima dei filtri |
| Storico Arcane Energize  | 176 bucket legacy             |
| Revenant Prime Set, PC   | 77 venditori, 7 compratori    |
| Prezzo minimo / media 7g | 50 pl / circa 52,1 pl         |
| Grafico comparabile      | 89 punti storici              |

Una verifica aggiuntiva del motore 0.2.0 in Live ha selezionato **80 oggetti attivi** dal catalogo di 3.893: al primo oggetto controllato ha trovato **10 offerte valide sotto prezzo**.

Sono istantanee datate e non quotazioni correnti. È stata verificata la lettura e l’analisi di dati reali; Buy e Flash sell sono provati in demo e non inviano messaggi automaticamente. I programmi di verifica non modificano WARP. L’accessibilità futura dipende da rete e servizio; lo storico v1 resta opzionale e non supportato ufficialmente.

## Ripetere i controlli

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

`test:live` esegue soltanto letture pubbliche, termina con errore se la rete è bloccata ed è separato dalla CI deterministica.
