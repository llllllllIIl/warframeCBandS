# Risoluzione dei problemi

## HTTP 403 / Cloudflare

L’API può rifiutare traffico proveniente dalla rete del client. Il monitor si sospende e mostra l’errore. Riprova più tardi dalla tua rete oppure usa la demo per verificare l’app. Non è necessario inserire password o token; il programma non include meccanismi per aggirare la protezione. Un browser che apre correttamente il sito non garantisce accesso alle API da un client indipendente.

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
