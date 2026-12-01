# Sito Staskys

Sito statico del server Discord Staskys (staskys.it).

- I file del sito (`index.html`, `style.css`, `app.js`, ecc.) stanno nella radice del repository.
- `scripts/sync.py` legge i dati dal server Discord e aggiorna `data.js` e i file `.json`.
- La GitHub Action in `.github/workflows/sync.yml` è programmata ogni 10 minuti, ma **GitHub non la rispetta**: nella pratica parte ogni 6–10 ore. Si può lanciare a mano dalla scheda **Actions**, oppure farla partire con precisione da fuori (vedi sotto).
- La pagina Stato considera normale un ultimo aggiornamento fino a 12 ore fa.
- Serve il secret `STASKYS_BOT_TOKEN` (Settings > Secrets and variables > Actions). Il token non va **mai** scritto nei file.

Istruzioni passo passo: vedi `GUIDA.md`.

## Aggiornamento dati puntuale (opzionale)

Il workflow ha già `workflow_dispatch`, quindi basta una chiamata web per farlo partire quando si vuole (per esempio ogni 10 minuti da un servizio di cron o dal bot):

    POST https://api.github.com/repos/Jontantan/staskys-sito/actions/workflows/sync.yml/dispatches
    Header:  Authorization: Bearer <TOKEN>     Accept: application/vnd.github+json
    Corpo:   {"ref":"main"}

`<TOKEN>` è un token *fine-grained* di GitHub limitato a questo solo repository, con il solo permesso **Actions: Read and write**.
Il token va tenuto nel servizio che fa la chiamata (mai nei file del sito né in chat). Risposta di successo: 204.

## Awards

Finché le tabelle degli Awards non esistono su Supabase, `W.LIVE=false` in `awards-config.js` tiene tutto spento (nessuna richiesta, scheda profilo nascosta).
Quando si lancia `fase3-awards.sql`, mettere `W.LIVE=true`.
