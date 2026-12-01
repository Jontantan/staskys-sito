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

## Sicurezza: Content-Security-Policy

Ogni pagina ha, come primo elemento dell'`<head>`, un `<meta http-equiv="Content-Security-Policy">` (GitHub Pages non permette di mandare intestazioni HTTP).
Dice al browser da dove può caricare codice, dati e immagini; se qualcuno riuscisse a inserire uno script nella pagina, il browser non lo eseguirebbe.

- **Script**: solo i file del sito + due file precisi su jsDelivr (`supabase.js` 2.118.0 e `xlsx.full.min.js` 0.18.5). Niente script scritti dentro le pagine e niente `onclick=`/`onerror=` nell'HTML (le immagini che si sistemano da sole usano `data-fb`, gestito da `app.js`).
- **Connessioni (`connect-src`)**: il sito, Supabase (anche `wss:` per gli scacchi dal vivo), Discord, AniList, Open Library, Kitsu, Jikan, mcsrvstat e i siti delle copertine (TMDB, AniList, RAWG, Open Library) per il ritaglio.
- **Stile**: `'unsafe-inline'` serve perché molti pezzi dell'interfaccia usano `style="..."`; i font sono Google Fonts. **Immagini**: qualsiasi indirizzo `https:` (le copertine arrivano da molti siti).
- **Scacchi** hanno in più `'wasm-unsafe-eval'` per il motore Stockfish (worker dallo stesso sito).
- **Se aggiungi un servizio nuovo** (un'altra API, un altro sito di immagini caricate via `fetch`, un altro script esterno) va aggiunto alla riga CSP **di tutte le pagine**, altrimenti il browser lo blocca (in console compare "Refused to connect/load…"). Il test: aprire ogni pagina con la console e controllare che non ci siano errori "Content Security Policy".
- Limite: con un `<meta>` non si possono usare `frame-ancestors` (impedire che il sito venga messo in un iframe altrui) né `report-uri`: servirebbero intestazioni HTTP (per esempio mettendo Cloudflare davanti al dominio).
