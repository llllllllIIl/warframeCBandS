# Changelog

[English](CHANGELOG.en.md) · **Italiano**

## 0.3.0 — 2026-11-27

- Tema chiaro/scuro/sistema completo, pulsante rapido e preferenza salvata anche per la finestra Windows.
- Eliminata la dipendenza iniziale da v1 deprecata: monitor automatico solo v2; storico legacy su scelta esplicita, soltanto per il dettaglio, con deduplicazione e cache. Disattivandolo vengono rimossi i riferimenti storici già salvati.
- Copertura completa più rapida senza richieste duplicate ai recenti; refresh watchlist limitati, riuso book 60 secondi, pausa Live superflua rimossa, stima tempi e ultima risposta riuscita visibili.
- Report live ripetibile con orari: cinque GET v2 riuscite il 27 novembre 2026 alle 22:16 CET.
- Build con firma obbligatoria, esclusione certificati da Git e verifica checksum/Authenticode. Binario di sviluppo ancora non firmato, in assenza di certificato configurato.
- 39 test deterministici e 10 scenari desktop, inclusi tema e preferenza del sistema.

## 0.2.0 — 2026-11-27

- Offerte per singolo venditore, fino ai dieci distinti più economici per variante, con nome, stato, risparmio e Buy dedicato.
- Filtri rapidi per budget, sconto e valore minimo; ricerca per venditore e ordinamento per prezzo o risparmio.
- Ricerca rapida iniziale: minimo 20 pl di riferimento e fino a 80 oggetti attivi per ciclo più la watchlist; catalogo completo facoltativo.
- Documentazione in italiano e inglese, con segnalazione WARP sul PC personale dello sviluppatore.
- Verifica live aggiornata: catalogo, ordini e medie comparabili ricevuti dopo il blocco iniziale.
- Test aggiuntivi per venditori multipli, ordine selezionato, soglia di riferimento e copertura del ciclo rapido.

## 0.1.0 — 2026-11-27

- Prima app desktop Windows in italiano, con portable x64.
- Lettura API v2, scansione progressiva del catalogo e priorità per attività recente e watchlist.
- Opportunità con confronti fra varianti esatte e riferimenti espliciti.
- Grafici storico/volume e classifica di liquidità.
- Buy e Flash sell manuali con doppia verifica dell’ordine prima della copia.
- Filtri di mercato, crossplay, giocatori in gioco, sconto, risparmio, prezzo e volume.
- Cache locale, CSV e modalità demo separata.
- Test del motore, test desktop Electron e workflow Windows.
- Gestione del blocco Cloudflare iniziale; le successive verifiche live riuscite sono documentate nell’aggiornamento 0.2.0.
