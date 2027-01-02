"""Pagine dei profili: genera u/<nome>/index.html per i link staskys.it/u/<nome>.

Perche': GitHub Pages non ha "rewrite", quindi un indirizzo come /u/lentin finiva su 404.html
(risposta HTTP 404) e solo dopo, via JavaScript, sul profilo. Bot e anteprime di Discord,
WhatsApp, Telegram non eseguono JavaScript e vedevano solo la pagina "non trovata".
Qui creiamo una pagina VERA per ogni membro: stessa pagina di profilo.html, ma con titolo,
descrizione e avatar (Open Graph) del membro nell'head. Il profilo si apre direttamente
all'indirizzo /u/<nome>/ (profilo.js legge il nome dal percorso).

Dati usati: SOLO members.json, che e' gia' pubblico sul sito (nome utente, nickname, avatar,
ruolo, ID Discord). Nessuna chiave, nessun segreto, nessuna chiamata di rete.

Cartelle create per ogni membro (tutte con lo stesso contenuto):
  u/<nome utente>/     (minuscolo, senza punti finali: "reallyyy." diventa "reallyyy")
  u/<ID Discord>/
  u/<nickname compattato>/  (solo se libero), come findMember() in profilo.js

I nuovi membri hanno la pagina al prossimo giro della GitHub Action (ogni 10 minuti circa);
nel frattempo vale il vecchio 404.html -> profilo?u=<nome>.

Uso:  python3 make_profile_pages.py [cartella_sito] [--stage]
      --stage  fa anche "git add -A u" (cosi' il passo "Salva le modifiche" della Action
               include le pagine senza dover modificare il file del workflow)
"""
import html, json, os, re, shutil, subprocess, sys, unicodedata

SITE_URL = "https://staskys.it"
# stessa copertura-parole di account.js (A.clean) e members_sync.py
_BAD = re.compile(r"\w*(?:froc|ricchion|nigg|fag+ot|finocch|ritardat|mongoloid|puttan|zoccol)\w*|\bnegr[oiae]\b|\btroi[ae]\b", re.I)


def clean(n):
    n = str(n or "").replace("<", "‹").replace(">", "›")
    return _BAD.sub("***", n).strip()


def slug(t):
    """Come slug() di profilo.js: minuscolo, senza accenti, solo a-z 0-9."""
    t = unicodedata.normalize("NFD", str(t or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "", t)


def uslug(username):
    """Nome cartella per l'username: minuscolo, solo a-z 0-9 . _ -, senza punti iniziali/finali
    (Windows non permette cartelle che finiscono con un punto). E' la STESSA regola di
    profileUrl() in condividi.js: i due devono restare uguali."""
    s = re.sub(r"[^a-z0-9._-]", "", str(username or "").lower()).strip(".")
    return s


def esc(s):
    return html.escape(str(s), quote=True)


def head_block(did, m, name_dir):
    username = m.get("username") or ""
    in_server = m.get("in_server") is not False
    nick = clean(m.get("nick")) if in_server else ""
    shown = nick or username or "Membro"
    handle = f" (@{username})" if username and username.lower() != shown.lower() else ""
    role = clean(m.get("role")) if m.get("role") else ""
    desc = f"Profilo di {shown}{handle} su Staskys"
    if role:
        desc += f" · {role}"
    desc += ". Punti e streak dei minigiochi, decorazioni e voti su anime, giochi, film e serie."
    title = f"{shown} · Staskys"
    img = m.get("avatar") or m.get("global_avatar") or f"{SITE_URL}/assets/icon.png"
    # stessa regola di avPx() in app.js: WebP pesa molto meno del PNG (le GIF restano GIF)
    if re.match(r"https://cdn\.discordapp\.com/(?:avatars|guilds/\d+/users/\d+/avatars)/", img):
        img = re.sub(r"\.(?:png|jpe?g)$", ".webp", img.split("?")[0]) + "?size=256"
    url = f"{SITE_URL}/u/{name_dir}/"
    color = m.get("role_color") or ""
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
        color = "#f2f2f2"
    return color, "".join([
        f'<title>{esc(title)}</title>',
        f'<meta name="description" content="{esc(desc)}">',
        f'<meta property="og:title" content="{esc(title)}">',
        f'<meta property="og:description" content="{esc(desc)}">',
        f'<meta property="og:image" content="{esc(img)}">',
        f'<meta property="og:url" content="{esc(url)}">',
        '<meta property="og:type" content="profile"><meta property="og:site_name" content="Staskys"><meta property="og:locale" content="it_IT">',
        f'<meta name="twitter:card" content="summary"><meta name="twitter:title" content="{esc(title)}">',
        f'<meta name="twitter:description" content="{esc(desc)}"><meta name="twitter:image" content="{esc(img)}">',
        f'<link rel="canonical" href="{esc(url)}">',
        # i profili dei membri non vanno nei motori di ricerca (Discord/WhatsApp/Telegram leggono comunque l'anteprima)
        '<meta name="robots" content="noindex">',
    ])


def render(template, did, m, name_dir):
    color, block = head_block(did, m, name_dir)
    t = template
    # via titolo / descrizione / og / twitter / canonical generici di profilo.html
    t = re.sub(r"<title>.*?</title>\s*", "", t, flags=re.S)
    t = re.sub(r'<meta (?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>\s*', "", t)
    t = re.sub(r'<link rel="canonical"[^>]*>\s*', "", t)
    t = re.sub(r'(<meta name="theme-color" content=")[^"]*(")', lambda x: x.group(1) + color + x.group(2), t, count=1)
    # <base href="/"> : la pagina sta in /u/<nome>/ ma css, script e link restano quelli della radice
    viewport = re.search(r'<meta name="viewport"[^>]*>', t)
    assert viewport, "profilo.html: manca il meta viewport"
    t = t[:viewport.end()] + '<base href="/">' + block + t[viewport.end():]
    return t


def run(site, stage=False):
    site = os.path.abspath(site)
    data = json.load(open(os.path.join(site, "members.json"), encoding="utf-8"))["members"]
    template = open(os.path.join(site, "profilo.html"), encoding="utf-8").read()
    pages = {}  # nome cartella -> html
    # 1) username e ID hanno la precedenza, 2) i nickname compattati riempiono solo i posti liberi
    for did, m in sorted(data.items()):
        u = uslug(m.get("username"))
        if u and u not in pages:
            pages[u] = render(template, did, m, u)
        if re.fullmatch(r"\d{5,25}", did) and did not in pages:
            pages[did] = render(template, did, m, did)
    for did, m in sorted(data.items()):
        if m.get("in_server") is False:
            continue
        s = slug(m.get("nick"))
        if s and s not in pages:
            pages[s] = render(template, did, m, s)
    out = os.path.join(site, "u")
    shutil.rmtree(out, ignore_errors=True)
    for name, page in pages.items():
        os.makedirs(os.path.join(out, name), exist_ok=True)
        with open(os.path.join(out, name, "index.html"), "w", encoding="utf-8", newline="\n") as f:
            f.write(page)
    if stage:
        subprocess.run(["git", "add", "-A", "--", "u"], cwd=site, check=False)
    return len(pages)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    n = run(args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."), "--stage" in sys.argv)
    print(f"pagine profilo: {n}")
