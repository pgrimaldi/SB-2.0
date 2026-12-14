# Booking: modifiche del backend che riguardano il frontend

Qui c'è solo ciò che cambia per chi sviluppa il frontend. Le altre modifiche al backend di questo giro (gestione
interna degli eventi fra moduli, connessioni al database, test) non cambiano né le richieste né le risposte.

Gli errori hanno il solito formato Problem Details con `code`.

---

## 1. Prenotazioni contemporanee sulla stessa postazione: 409 invece di 500

Due operatori, o un operatore e il sito, possono occupare la stessa postazione nello stesso giorno e nella stessa
fascia nello stesso istante. Una delle due richieste vince, l'altra viene rifiutata.

- **Prima:** in un caso raro la richiesta rifiutata riceveva **500 `server.unexpected`**. Succedeva quando il database
  risolveva la gara con un deadlock.
- **Ora:** riceve sempre **409 `booking.spot_unavailable`**, lo stesso errore di quando la postazione risulta già
  occupata.

Vale per tutte le operazioni che occupano una postazione: creazione, modifica, spostamento, scambio e prenotazione
online.

**Cosa deve fare il frontend:** se `booking.spot_unavailable` è già gestito (messaggio «postazione non disponibile» e
ricarica della mappa o della disponibilità), non serve altro. Se non lo è, va gestito come sopra; non va trattato come
un errore generico del server.

Due fasce si sovrappongono così:

| Prima richiesta | Seconda richiesta | Esito |
|---|---|---|
| giornata intera | giornata intera | una sola passa |
| mattina | giornata intera | una sola passa |
| mattina | pomeriggio | passano entrambe |

## 2. Registro delle azioni e campanella: una voce può comparire con un attimo di ritardo

La voce in «Tutti i log» e la notifica nella campanella che seguono un'azione di solito sono già presenti quando arriva
la risposta. In alcuni casi però si scrivono subito dopo, al massimo pochi secondi più tardi:
- quando l'azione è salvata in una transazione;
- quando il primo tentativo di scriverle fallisce e il backend lo ripete.

**Cosa deve fare il frontend:** niente di particolare. Se una pagina rilegge il registro subito dopo un'azione e la voce
non c'è ancora, comparirà al caricamento successivo; non va segnalato come errore.
