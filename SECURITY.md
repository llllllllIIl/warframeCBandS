# Sicurezza

[English](SECURITY.en.md) · **Italiano**

## Superficie supportata

La prima versione supporta lettura di catalogo e ordini pubblici, storico opzionale, cache locale, esportazione CSV e preparazione di messaggi. Non richiede login e non tratta password o token del marketplace.

Renderer sandboxed con Node disabilitato, context isolation, Content Security Policy, bridge IPC limitato e verifiche di origine/frame. Il protocollo locale controlla i percorsi serviti. I redirect HTTP sono rifiutati; non sono configurabili host API arbitrari.

La modalità demo non consulta le API. Le stringhe del marketplace sono visualizzate come testo React; i messaggi sono generati dal processo principale e rivalidati prima di modificare gli appunti. La cache contiene informazioni pubbliche su inserzioni e utenti incontrati e deve essere trattata come dato locale dell’utilizzatore.

## Segnalazioni

Se la repository è privata, segnala il problema al proprietario attraverso i canali privati disponibili. Se in futuro verrà resa pubblica, abilita prima le segnalazioni private di vulnerabilità su GitHub. Non pubblicare credenziali, file personali o dettagli sfruttabili in una issue pubblica.

Includi versione, comportamento riproducibile, impatto e una riproduzione minima con dati fittizi. Non sono richiesti accesso al gioco o prove contro account di altre persone.

## Dipendenze e distribuzione

Il lockfile fissa il grafo delle dipendenze. L’override di `minimatch` usa una versione corretta per l’advisory GHSA-g3hv-75wg-m249 nelle dipendenze di build; la compilazione Windows è verificata con l’override applicato. Esegui `npm audit` quando aggiorni il lockfile. Il risultato dell’audit dipende dagli advisory disponibili al momento del controllo.

Il portable locale non è firmato. Confronta il checksum dell’artifact specifico con `SHA256SUMS.txt`; per una distribuzione ampia valuta firma del codice e un processo di release dedicato. Nessun aggiornamento viene installato automaticamente.
