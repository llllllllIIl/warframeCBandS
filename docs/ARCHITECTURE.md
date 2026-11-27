# Architettura

## Processi e confini

```mermaid
flowchart LR
  U[Dashboard React] --> P[Preload con API limitate]
  P --> M[Processo principale Electron]
  M --> E[Motore di analisi e monitor]
  E --> Q[Coda HTTP condivisa]
  Q --> W[API pubbliche warframe.market]
  E --> D[Cache JSON locale]
  M --> C[Appunti: solo su richiesta]
```

Non esiste un collegamento a Warframe. Nessuna parte dell’app enumera il processo del gioco, ne apre la memoria, legge log o file del gioco, installa driver, usa hook o invia input.

## Renderer

`src/ui/main.jsx` gestisce navigazione, ricerca, grafico, filtri, finestre dei messaggi e notifiche di errore. Il renderer non dispone di Node.js, filesystem, credenziali o URL API configurabili. Gli elementi grafici sono SVG locali; i dati ricevuti dalle API vengono resi come testo React. La CSP esclude script remoti ed esecuzione dinamica.

## Bridge e processo principale

`electron/preload.cjs` espone singole operazioni, senza esporre `ipcRenderer` o eventi Electron grezzi. `electron/main.js` verifica finestra, frame principale e origine per ciascun messaggio. Le nuove finestre e la navigazione vengono bloccate; i permessi del renderer sono negati. L’unico URL esterno apribile è la pagina di un oggetto già presente nel catalogo, con slug validato.

Il protocollo `app://ui/` serve solo file dalla directory `dist/`, con controllo dei percorsi risolti. La finestra usa sandbox, context isolation e web security. Il bootstrap CommonJS importa il modulo principale in modo asincrono per essere compatibile con gli strumenti di test Electron.

Il processo principale gestisce gli appunti solo dopo la rivalidazione della quotazione; l’esportazione usa un dialogo di salvataggio nativo. Le celle CSV che iniziano con operatori di formula sono neutralizzate.

## Client HTTP

`src/core/api.js` accetta soltanto una lista di percorsi di lettura su `https://api.warframe.market`. Blocca redirect, imposta un User-Agent dedicato, timeout di 12 secondi e validazione delle risposte. La coda serializza tutte le operazioni con 600 ms di distanza tra gli inizi. I controlli del messaggio hanno priorità sulle analisi in attesa.

Rete, 429, 509 e 5xx prevedono fino a tre tentativi totali e un cooldown globale, rispettando `Retry-After` in secondi o data HTTP fino a due minuti. Un 403 su v2 sospende il monitor e richiede un successivo tentativo esplicito; non si tenta di risolvere challenge o mascherare il client come browser. Lo storico v1 può degradare separatamente.

## Monitor

`src/core/engine.js` carica il catalogo completo, elabora gli ordini recenti e ruota tutti gli oggetti. Un turno ogni tre è riservato alla rotazione; la watchlist e gli ordini recenti occupano gli altri quando disponibili. La copertura tiene conto degli oggetti controllati nel ciclo. Cambiare piattaforma, crossplay, nome da escludere o filtro “in gioco” invalida analisi, book e messaggi preparati; risposte tardive di un altro contesto vengono ignorate.

Le tabelle sono paginate nel processo principale, 30 varianti per pagina. Il catalogo può essere cercato integralmente e restituisce fino a 60 corrispondenze per ricerca. I dettagli contengono solo lo storico dell’oggetto selezionato, riducendo il traffico IPC.

## Persistenza

`src/core/store.js` usa un file JSON versionato. Le scritture vengono serializzate: prima un file temporaneo, poi un rename. Una cache non valida viene conservata con suffisso `.corrupt-<timestamp>`. Le analisi persistite vengono conservate fino a sette giorni; prezzi vecchi restano indicati come da aggiornare e non generano opportunità.

La demo usa fixture in memoria e non salva analisi o preferenze nella cache live. Non vengono conservati token di accesso o password, perché le API usate sono pubbliche.
