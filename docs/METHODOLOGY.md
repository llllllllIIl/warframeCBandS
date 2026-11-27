# Metodologia dei prezzi e della liquidità

[English](en/METHODOLOGY.md) · **Italiano**

**Versione 0.3.0:** monitor e dettagli iniziali usano **solo v2**. Il riferimento è la mediana di almeno cinque altri venditori distinti, non una media di vendite concluse. Il grafico locale conserva fino a 192 osservazioni reali dei prezzi richiesti nelle ultime 48 ore, distanziate di almeno 15 minuti. Lo storico v1 è **disattivato inizialmente**: viene richiesto solo aprendo un dettaglio compatibile dopo aver attivato **Impostazioni → Abilita storico legacy v1**. Disponibilità e volumi dichiarati restano non supportati a monte. Disattivandolo vengono eliminati subito i riferimenti storici in cache.

La modalità completa ora visita elementi non ancora controllati a ogni turno ordinario, riutilizza la copertura dei recenti e dedica al massimo un turno su cinque al refresh di un elemento della watchlist già controllato. I book in background sono riutilizzati per 60 secondi. È rimossa la pausa aggiuntiva di 500 ms dopo la richiesta in Live; resta invariata la distanza globale di **600 ms fra gli inizi delle richieste**. Un ciclo rapido completo attende prima di rileggere book freschi. La dashboard mostra tempo residuo stimato e ultima risposta API riuscita. Con 3.893 oggetti, il solo limite HTTP impone circa **39 minuti** per un giro completo (80 oggetti: circa **48 secondi**), prima di latenza, refresh della watchlist, retry e richieste manuali. Sono limiti teorici, non tempi misurati dell’intero giro o garanzie.

## Dati accettati

Il catalogo è normalizzato dall’array `data` v2. Uno slug valido usa solo lettere minuscole, numeri e underscore. Gli ordini devono avere ID, prezzo intero positivo, quantità valida, proprietario identificato, nome utilizzabile in un whisper e stato `online` o `ingame`.

Si escludono ordini invisibili, giocatori offline/bannati, il proprio nome se configurato, piattaforme incompatibili e attributi mancanti o fuori intervallo. Per i lotti la quantità deve essere multipla di `perTrade`. Ogni ID ordine viene elaborato una sola volta.

Le chiavi delle varianti contengono, in ordine: rango, cariche, stelle ambra, stelle ciano, sottotipo, quantità per scambio. Anche due lotti di quantità diversa rimangono varianti distinte. Il prezzo mostrato nella tabella è per unità, il prezzo nella finestra del messaggio è per lotto.

## Riferimento e opportunità

Lo storico accetta solo bucket degli ultimi 90 giorni, non futuri, con media, mediana e volume positivi. Il rango deve corrispondere esattamente. Se compare un tipo di ordine diverso da `closed`, il bucket viene scartato. Duplicati dello stesso giorno e rango non incrementano il volume.

Definiamo `V7` come la somma dei volumi dei bucket negli ultimi sette giorni:

```text
media7 = Σ(mediaGiorno × volumeGiorno) / V7
medianaPonderata7 = Σ(medianaGiorno × volumeGiorno) / V7
volumeMedioGiornaliero = V7 / 7
```

La seconda formula è una media ponderata delle mediane giornaliere, non la mediana di tutte le transazioni. L’app non possiede i dati individuali necessari per calcolare quest’ultima.

Per rendere lo storico idoneo come riferimento servono almeno tre bucket negli ultimi sette giorni, `V7 >= 10` e un bucket non più vecchio di due giorni. Con meno dati la media disponibile può essere mostrata come informazione, ma non diventa automaticamente un riferimento affidabile.

Per i venditori correnti si conserva una sola offerta per utente: la meno cara. Escluso l’utente dell’offerta candidata, servono almeno cinque altri utenti per costruire la mediana delle richieste. Per i compratori si conserva invece la richiesta più alta per utente.

```text
se lo storico è idoneo:
    riferimento = min(medianaPonderata7, medianaAltreRichieste se disponibile)
altrimenti, se esistono 5 altri venditori:
    riferimento = medianaAltreRichieste
altrimenti:
    riferimento = assente

risparmioPerUnità = riferimento - prezzoPerUnità
scontoPercentuale = 100 × risparmioPerUnità / riferimento
```

Vengono valutati separatamente fino ai dieci venditori distinti più economici per variante. Il riferimento di ognuno usa il book completo, escludendo quel venditore. Nella tabella le righe sono offerte di singoli venditori.

La soglia iniziale di valore minimo è **20 pl di riferimento per unità**. Il prezzo richiesto può essere più basso della soglia. Un’opportunità richiede tutti i filtri dell’utente e un controllo entro tre minuti. Se il volume minimo è maggiore di zero, richiede inoltre storico comparabile idoneo. La mediana delle richieste limita gli outlier, ma rimane manipolabile da più utenti: non costituisce garanzia di valore o di rivendita.

## Punteggio di liquidità

Il punteggio è una scala descrittiva 0–100:

```text
domanda = min(35, numeroCompratoriOnlineDistinti × 3.5)
volume = min(45, log10(1 + volumeMedioGiornaliero) / log10(501) × 45)
spreadPercentuale = max(0, 100 × (migliorAsk - migliorBid) / migliorAsk)
spread = max(0, 20 - spreadPercentuale / 2.5)
liquidità = arrotonda(domanda + volume + spread)
```

Il contributo volume è zero senza storico idoneo. Il contributo spread è zero se manca uno dei due lati del book. La confidenza indica “storico + domanda” oppure “solo domanda attuale”. In nessun caso il punteggio misura il tempo reale per completare uno scambio. I compratori vengono deduplicati dentro ogni variante: lo stesso giocatore può figurare in più varianti.

## Storico assente

Le risposte v1 sono opzionali e non supportate ufficialmente. Un errore non blocca i dati v2. Non si applicano bucket senza chiavi sufficienti a cariche, stelle, sottotipi, lotti o contesti crossplay. Il grafico alternativo memorizza prezzi richiesti effettivamente osservati dall’app ogni 15 minuti: questi punti sono etichettati come inserzioni, mai come vendite.

## Messaggi e concorrenza

La preparazione scarica nuovamente gli ordini v2 e controlla tipo, variante, utente online e mercato. Il Flash sell sceglie il compratore con prezzo unitario più alto della variante selezionata. Il prezzo nella finestra è sempre quello della nuova verifica, anche se è cambiato rispetto alla tabella.

La copia richiede un token generato dal processo principale, con validità di 60 secondi e legato alla generazione del contesto. Prima di modificare gli appunti avviene una seconda lettura del book. Se prezzo, proprietario, nome, variante o disponibilità sono cambiati, la copia viene rifiutata. Il numero di unità del messaggio è un singolo lotto, già verificato disponibile.

Tra controllo e invio manuale il mercato può comunque cambiare. L’app non può prenotare un ordine o garantire lo scambio.
