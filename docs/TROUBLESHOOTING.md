# Risoluzione dei problemi

[English](en/TROUBLESHOOTING.md) · **Italiano**

## HTTP 403 / Cloudflare

L’API può rifiutare traffico proveniente dalla rete del client. Il monitor si sospende e mostra l’errore. Riprova più tardi dalla tua rete oppure usa la demo per verificare l’app. Non è necessario inserire password o token; il programma non include meccanismi per aggirare la protezione. Un browser che apre correttamente il sito non garantisce accesso alle API da un client indipendente.

## Cloudflare WARP sul PC personale dello sviluppatore

**Segnalazione dello sviluppatore, 27 novembre 2026:** sul mio PC personale di sviluppo, con Cloudflare WARP attivo il monitor live non riesce a collegarsi alle API di warframe.market e restituisce HTTP 403. Si tratta di un comportamento locale osservato su questo PC; non è una dichiarazione che WARP sia sempre bloccato.

Nella stessa giornata le verifiche successive hanno ricevuto catalogo, ordini e storico reali. Per una prova sul tuo computer puoi mettere temporaneamente WARP in pausa, aprire l’app in modalità Live e premere **Riprova**. Ripetere il confronto con WARP attivo aiuta a distinguere una differenza di connessione da un errore temporaneo del servizio. L’app non gestisce o disattiva WARP per te.

WARP può cambiare l’IP con cui la connessione raggiunge il sito: [FAQ ufficiali Cloudflare](https://developers.cloudflare.com/warp-client/known-issues-and-faq/). Il nome Cloudflare nella risposta 403 identifica la protezione del sito e da solo non prova quale componente della connessione abbia causato il blocco.

## Ricerca troppo lenta o oggetti di poco valore

Usa **Impostazioni → Modalità di ricerca → Rapida**. La versione 0.3.0 parte da **20 pl di riferimento minimo** e **80 oggetti attivi per ciclo più la watchlist**. Puoi alzare il valore minimo o ridurre il gruppo attivo per concentrare il lavoro; una watchlist molto grande allunga comunque il ciclo.

Il minimo non esclude un affare che costa meno di 20 pl se il suo riferimento è superiore alla soglia. La selezione iniziale dei nuovi oggetti dipende però dagli ordini recenti disponibili: la ricerca rapida copre un sottoinsieme del catalogo. Per oggetti specifici usa ricerca e watchlist; per l’intero catalogo scegli la modalità completa.

## Storico non disponibile

L’endpoint v1 è deprecato. L’app continua a leggere gli ordini v2, usa solo comparabili correnti sufficienti e segnala quando il riferimento deriva da inserzioni. Per vedere osservazioni locali nel grafico, mantieni l’app aperta e segui l’oggetto: i campioni sono distanziati di almeno 15 minuti.

## Nessuna opportunità

Verifica connessione e copertura. Controlla piattaforma, crossplay, filtro “in gioco” e soglie. Un volume minimo maggiore di zero esclude tutti gli oggetti senza storico idoneo. Le varianti richiedono dati comparabili: un singolo prezzo basso non basta se manca un riferimento.

## Flash sell disabilitato

Non esiste un ordine di acquisto online compatibile con rango, cariche, stelle, sottotipo e lotto selezionati. Un compratore per un altro rango non è un compratore per questa variante. Aggiorna il book; l’app non crea o accetta ordini per te.

## Messaggio rifiutato durante la copia

Il prezzo o la disponibilità possono essere cambiati, il giocatore può essere passato offline o la quotazione può essere scaduta. Chiudi la finestra, aggiorna l’oggetto e premi di nuovo Buy o Flash sell. Il programma evita di copiare una vecchia offerta come se fosse ancora verificata.

## Modifiche alle impostazioni

Cambiare mercato invalida analisi e messaggi. Le modifiche in demo sono temporanee; per preferenze persistenti salva dalla modalità live. Il monitor funziona solo con l’app aperta e non effettua avvio automatico con Windows.

## Runtime Electron mancante nello sviluppo

Alcune versioni npm sospendono gli script di installazione delle dipendenze. Esegui:

```powershell
node node_modules/electron/install.js
```

I launcher del progetto evitano gli shim `.cmd` delle dipendenze per funzionare anche con `&` nel percorso.

## Cache danneggiata

Il programma conserva il file originale con suffisso `.corrupt-<timestamp>` e riparte. A programma chiuso puoi rinominare `%APPDATA%\warframeCB&S\market-state.json` per ripartire da una cache nuova, conservandone una copia se vuoi recuperare watchlist e preferenze.

## Build e test

Per segnalare un errore includi versione, mercato selezionato, passo che fallisce e messaggio visibile. Non allegare credenziali. Uno screenshot della modalità demo può essere utile per problemi di layout; specifica sempre se il problema riguarda dati reali o simulati.

## Tema e storico assente

Scegli **Impostazioni → Tema** o il pulsante sole/luna. I prezzi locali si raccolgono solo con app aperta: servono due campioni distanziati di almeno 15 minuti. Lo storico legacy è disattivato inizialmente; abilitalo esplicitamente solo se necessario. Mantieni il volume minimo dichiarato a 0 usando solo v2; un filtro positivo richiede dati legacy comparabili. Per controllare la firma vedi [release e firma](RELEASING.md).
