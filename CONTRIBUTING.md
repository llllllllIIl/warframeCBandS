# Contribuire a warframeCB&S

[English](CONTRIBUTING.en.md) · **Italiano**

## Preparazione

Usa Node.js 24 o 26, esegui `npm ci`, poi `node node_modules/electron/install.js`. Per lavorare senza API live usa `npm run build` e `npm run demo`; per sviluppo con Vite usa `npm run dev -- --demo`.

## Prima di proporre una modifica

1. Descrivi il problema concreto e il comportamento dopo la modifica.
2. Mantieni esplicita la distinzione tra dati reali, cache, demo, richieste di prezzo e chiusure dichiarate.
3. Non aggregare ranghi, lotti o attributi diversi per produrre opportunità artificiali.
4. Mantieni tutte le chiamate nel client HTTP comune, con identificazione del progetto e limiti condivisi.
5. Per modifiche ai calcoli o ai confini del bridge aggiungi un test del comportamento rilevante.
6. Per modifiche al codice esegui `npm test`, `npm run build`, `npm run test:e2e` e `npm run format:check`. Per sola documentazione controlla formattazione, link e coerenza; mantieni allineate le versioni italiana e inglese.

## Confini del progetto

Non aggiungere lettura/scrittura della memoria del gioco, iniezione, hook, automazione dell’input, invio automatico di whisper o compravendita automatica. Le funzioni di scambio devono continuare a preparare solo messaggi verificati e copiabili dall’utente.

Nessuna password o token va aggiunto a configurazioni, fixture o issue. La demo deve restare autosufficiente e non deve essere salvata come storico reale. Le informazioni del marketplace vanno rese come testo, senza HTML remoto.

Le nuove funzioni pubbliche che usano le API devono rispettare le [regole del marketplace](https://docs.warframe.market/docs/rules/overview/) e i [termini del servizio](https://warframe.market/tos). L’eventuale pubblicazione dell’integrazione richiede il contatto con lo staff previsto dai termini.

## Riproducibilità

Mantieni `package-lock.json` aggiornato. La build locale non è riproducibile byte per byte tra macchine o date diverse: il checksum identifica un artifact preciso, non tutte le ricompilazioni future. Le build release devono indicare commit, versione, controlli eseguiti e limiti della verifica live.
