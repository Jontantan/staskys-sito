/* Staskys — "🎧 Sta ascoltando" sul profilo (Spotify visto da Discord, mandato dal bot).
   Privacy: si vede SOLO se la persona l'ha acceso in Personalizza → Musica (spento di default).
   Il database restituisce la riga solo per chi l'ha acceso (regola RLS in MUSICA-01.sql) e il bot salva solo quelle persone.
   La pagina si aggiorna da sola ogni 15 secondi, senza ricaricare. Se il bot non aggiorna da più di 3 minuti, il riquadro sparisce. */
(function(){
const A=window.STASKYS,S=window.STASKYS_SOCIAL,E=A.E,q=(s,r=document)=>r.querySelector(s);
const POLL_MS=15000,STALE_MS=180000;
const P=new URLSearchParams(location.search);
let did='',timer=null,tick=null,cur=null,missing=false;

const demoRow=()=>{const t=Date.now();return{track:'Get Lucky',artist:'Daft Punk feat. Pharrell Williams',album:'Random Access Memories',
 album_art_url:'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/e8/43/5f/e8435ffa-b6b9-b171-40ab-4ff3959ab661/886443919266.jpg/600x600bb.jpg',
 track_url:'https://open.spotify.com/track/69kOkLUCkxIZYexIgSG8rq',started_at:new Date(t-83000).toISOString(),ends_at:new Date(t+165000).toISOString(),updated_at:new Date(t).toISOString()}};

async function fetchRow(){
 if(A.DEMO)return P.get('np')==='0'?null:demoRow();
 if(!A.sb||missing||!/^\d{5,25}$/.test(did))return null;
 const {data,error}=await A.sb.from('now_playing').select('track,artist,album,album_art_url,track_url,started_at,ends_at,updated_at').eq('discord_id',did).maybeSingle();
 if(error){if(/now_playing|schema|relation|does not exist/i.test(error.message||''))missing=true;return null}
 return data||null}
const safeUrl=u=>/^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com|is[0-9]-ssl\.mzstatic\.com)\/[^\s"'<>]+$/.test(String(u||''))?u:'';
const safeLink=u=>/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+$/.test(String(u||''))?u:'';
const fmtT=ms=>{const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const fmtArtists=s=>(window.STASKYS_LISTEN&&typeof STASKYS_LISTEN.fmtArtists==='function')?STASKYS_LISTEN.fmtArtists(s):String(s||'').replace(/\s*;\s*/g,', ');

function progress(){const box=q('#npbox');if(!box||!cur)return;const bar=q('.np-fill',box),el=q('.np-pos',box);if(!bar)return;
 const a=Date.parse(cur.started_at),b=Date.parse(cur.ends_at);if(!(b>a)){bar.style.width='0%';return}
 const now=Date.now(),p=Math.max(0,Math.min(1,(now-a)/(b-a)));bar.style.width=(p*100).toFixed(1)+'%';
 if(el)el.textContent=fmtT(Math.min(now-a,b-a));const tot=q('.np-dur',box);if(tot)tot.textContent=fmtT(b-a)}

function paint(row){const box=q('#npbox');if(!box)return;
 const stale=row&&Date.now()-Date.parse(row.updated_at)>STALE_MS;
 if(!row||stale){box.hidden=true;box.innerHTML='';cur=null;return}
 cur=row;const art=safeUrl(row.album_art_url),link=safeLink(row.track_url);
 const inner=`<div class="np-art">${art?`<img src="${E(art)}" alt="" loading="lazy">`:'<i>🎧</i>'}<span class="np-eq" aria-hidden="true"><i></i><i></i><i></i></span></div>
  <div class="np-txt"><p class="np-lab">🎧 Sta ascoltando <span class="np-sp">su Spotify</span></p>
   <p class="np-title"><b>${E(row.track)}</b>${row.artist?` <span class="np-sep">—</span> <span class="np-artist">${E(fmtArtists(row.artist))}</span>`:''}</p>
   <div class="np-bar" aria-hidden="true"><i class="np-fill"></i></div><p class="np-time"><span class="np-pos">0:00</span><span class="np-dur">0:00</span></p></div>`;
 box.innerHTML=link?`<a class="np-in" href="${E(link)}" target="_blank" rel="noopener noreferrer" title="Apri su Spotify">${inner}</a>`:`<div class="np-in">${inner}</div>`;
 box.hidden=false;progress()}

async function refresh(){if(document.hidden)return;try{paint(await fetchRow())}catch(e){}}
function start(){clearInterval(timer);clearInterval(tick);refresh();timer=setInterval(refresh,POLL_MS);tick=setInterval(progress,1000)}

/* il profilo viene ridisegnato (personalizza, like…): il riquadro va rimesso */
const root=q('#pf');
if(root)new MutationObserver(()=>{const box=q('#npbox');if(box&&box.hidden&&cur)paint(cur)}).observe(root,{childList:true,subtree:false});

function findDid(){const h=q('.pass');if(!h)return'';
 /* l'id Discord sta nel link "Profilo Discord" o nei dati del passaporto */
 return h.dataset.did||''}

/* ---------- interruttore in Personalizza ---------- */
async function getOptIn(d){
 if(A.DEMO){try{return localStorage.demo_np_optin==='1'}catch(e){return false}}
 if(!A.sb)return false;
 const {data,error}=await A.sb.from('site_profiles').select('now_playing_opt_in').eq('discord_id',d).maybeSingle();
 if(error)return null;   /* colonna non ancora creata */
 return !!(data&&data.now_playing_opt_in)}
async function setOptIn(on){
 if(A.DEMO){localStorage.demo_np_optin=on?'1':'0';return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({now_playing_opt_in:!!on},{onConflict:'user_id'});return error}

function addToggle(){const cz=q('#czsheet .cz');if(!cz||q('#npopt',cz))return;const isMine=q('#czsave',document);
 if(!isMine)return;
 const anchor=[...cz.querySelectorAll('p.label')].find(p=>p.textContent.trim()==='Sezioni');
 const html=`<p class="label">Musica</p><label class="cztog nptog"><input type="checkbox" id="npopt" disabled> <span>🎧 Mostra sul mio profilo cosa sto ascoltando su Spotify <small class="muted">(spento finché non lo accendi; passa da Discord, quindi serve Spotify collegato a Discord)</small></span></label><p class="muted small" id="npmsg"></p>`;
 if(anchor)anchor.insertAdjacentHTML('beforebegin',html);else cz.insertAdjacentHTML('beforeend',html);
 const cb=q('#npopt',cz),msg=q('#npmsg',cz);
 const me=A.DEMO?'demo':(A.user?A.profile(A.user).discord:'');
 if(!me){msg.textContent='Accedi con Discord per usare questa opzione.';return}
 getOptIn(me).then(v=>{if(v===null){msg.textContent='Si attiva appena il database è aggiornato.';return}cb.checked=v;cb.disabled=false});
 cb.onchange=async()=>{cb.disabled=true;const err=await setOptIn(cb.checked);cb.disabled=false;
  if(err){cb.checked=!cb.checked;msg.textContent=/now_playing|column|schema/i.test(err.message||'')?'Si attiva appena il database è aggiornato.':'Non sono riuscito a salvare. Riprova.';return}
  msg.textContent=cb.checked?'Acceso: se ascolti Spotify con Discord aperto, comparirà qui entro pochi secondi. Anche la cronologia e le classifiche di ascolto restano visibili solo se l\'opzione è accesa.':'Spento: nessuno vede cosa ascolti, e la cronologia viene cancellata.'}}
new MutationObserver(addToggle).observe(document.body,{childList:true,subtree:true});

/* avvio: aspetta che il profilo sia disegnato */
const boot=()=>{const d=findDid();if(!d&&!A.DEMO){setTimeout(boot,400);return}did=d||'demo';start()};
boot();
window.STASKYS_NOWPLAYING={refresh,setOptIn,getOptIn};
})();
