/* Staskys — PROFILO DEL SERVER (patch 2.3)
   Sul sito ognuno si vede con il profilo che ha NEL SERVER Staskys: avatar del server, nickname del server e banner.
   Se non li ha impostati: avatar/nome/banner normali di Discord, poi l'avatar standard di Discord, poi l'icona Staskys.
   Fonti (uguali per tutti quelli che guardano, così tutti vedono la stessa foto):
   • members.json  — scritto dal bot del server (GitHub Action), con la data "updated";
   • site_profiles.dc — scritto da ognuno al login (il sito chiede a Discord il PROPRIO profilo nel server, permesso
     "guilds.members.read"); contiene solo i codici delle immagini, mai indirizzi liberi.
   Vince la più recente delle due. */
(function(){
const G='1244253666295283713',CDN='https://cdn.discordapp.com',HASH=/^(a_)?[0-9a-f]{32}$/,ID=/^\d{5,25}$/;
const BAD=/[\p{L}\d_]*(?:froc|ricchion|nigg|fag+ot|finocch|ritardat|mongoloid|puttan|zoccol)[\p{L}\d_]*|\bnegr[oiae]\b|\btroi[ae]\b/giu;
/* sicurezza: < e > diventano ‹ › così un nickname non può mai diventare codice HTML */
const noTag=t=>String(t==null?'':t).replace(/[<>]/g,c=>c==='<'?'‹':'›');
const clean=n=>noTag(String(n||'').replace(BAD,'***')).trim().slice(0,64);
const pic=(path,h,size)=>HASH.test(h||'')?`${CDN}/${path}/${h}.${h.startsWith('a_')?'gif':'png'}?size=${size}`:'';
const defAv=did=>{try{return`${CDN}/embed/avatars/${Number((BigInt(did)>>22n)%6n)}.png`}catch(e){return''}};
const okUrl=u=>typeof u==='string'&&/^https:\/\/cdn\.discordapp\.com\//.test(u)?u:'';
/* da site_profiles.dc (codici) a indirizzi */
function fromDc(did,dc){if(!dc||typeof dc!=='object'||!ID.test(did))return null;
 return{avatar:pic(`guilds/${G}/users/${did}/avatars`,dc.ga,256)||pic(`avatars/${did}`,dc.ua,256),
  avatar2:pic(`avatars/${did}`,dc.ua,256),
  banner:pic(`guilds/${G}/users/${did}/banners`,dc.gb,600)||pic(`banners/${did}`,dc.ub,600),
  nick:clean(dc.nick||dc.gname||dc.uname),in_server:true,at:Date.parse(dc.at)||0,src:'login'}}
/* dal membro restituito da Discord a ciò che salviamo (solo codici) */
function dcFromMember(m){const u=(m&&m.user)||{},h=x=>HASH.test(x||'')?x:null;
 return{ga:h(m.avatar),ua:h(u.avatar),gb:h(m.banner),ub:h(u.banner),nick:m.nick?String(m.nick).slice(0,64):null,gname:u.global_name?String(u.global_name).slice(0,64):null,uname:u.username?String(u.username).slice(0,40):null,at:new Date().toISOString()}}

/* carica e unisce le due fonti: did → {nick, avatar, avatar2, banner, username, joined, in_server, at, src} */
let P=null;
function load(sb){return P||(P=Promise.all([
  fetch('members.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({})),
  sb?Promise.resolve(sb.from('site_profiles').select('*').limit(5000)).then(r=>r.error?[]:r.data||[],()=>[]):[]
 ]).then(([mj,sp])=>{const out={},at=Date.parse(mj&&mj.updated)||0;
  Object.entries((mj&&mj.members)||{}).forEach(([id,x])=>{if(!x||!ID.test(id))return;
   out[id]={nick:clean(x.nick),avatar:okUrl(x.avatar),avatar2:okUrl(x.global_avatar),banner:okUrl(x.banner),username:noTag(x.username||''),joined:noTag(x.joined||''),in_server:x.in_server!==false,at,src:'bot',
    /* patch 4.2: ruolo dello staff nel server (dal bot) */role:typeof x.role==='string'?noTag(x.role.slice(0,30)):'',role_color:/^#[0-9a-f]{6}$/i.test(x.role_color||'')?x.role_color:''}});
  sp.forEach(r=>{const id=String(r.discord_id||''),p=fromDc(id,r.dc);if(!p)return;const m=out[id];
   if(!m){out[id]=p;return}
   if(p.at>m.at){out[id]={...m,...p,nick:p.nick||m.nick,username:m.username||'',joined:m.joined,alt:m.avatar}}else m.alt=p.avatar});
  return out}))}
function reset(){P=null}

/* ordine degli avatar per un membro (prima il profilo del server) */
function avatars(did,map,...extra){const m=map&&map[did]||{},L=[];const add=u=>{u=okUrl(u)||(u==='assets/icon.png'?u:'');if(u&&!L.includes(u))L.push(u)};
 add(m.avatar);add(m.alt);add(m.avatar2);extra.forEach(add);if(ID.test(did))add(defAv(did));add('assets/icon.png');return L}

/* il TUO profilo del server, salvato nel browser per la barra in alto e per i punteggi/voti che salvi */
const KEY='staskys_me_sp';
function remember(did,p){try{if(did&&p)localStorage[KEY]=JSON.stringify({did,avatar:p.avatar||'',nick:p.nick||'',at:Date.now()})}catch(e){}}
function cached(did){try{const c=JSON.parse(localStorage[KEY]||'null');return c&&(!did||c.did===did)?c:null}catch(e){return null}}

/* al login con Discord: legge il TUO profilo nel server e lo salva su site_profiles (così lo vedono tutti uguale) */
async function syncSelf(sb){if(!sb)return null;
 const {data}=await sb.auth.getSession();const s=data&&data.session;if(!s||!s.provider_token||!s.user)return null;
 const meta=s.user.user_metadata||{},did=String(meta.provider_id||meta.sub||''),mark=s.user.id+'|'+(s.user.last_sign_in_at||'');
 try{if(localStorage.staskys_sp_done===mark)return null}catch(e){}
 let m=null;try{const r=await fetch(`https://discord.com/api/v10/users/@me/guilds/${G}/member`,{headers:{Authorization:'Bearer '+s.provider_token}});if(r.ok)m=await r.json()}catch(e){}
 try{localStorage.staskys_sp_done=mark}catch(e){}
 if(!m||!ID.test(did))return null;
 const dc=dcFromMember(m),p=fromDc(did,dc);remember(did,p);
 await Promise.resolve(sb.from('site_profiles').upsert({dc},{onConflict:'user_id'})).catch(()=>{});
 /* aggiorna anche nome e foto salvati sui tuoi voti (la data del voto non cambia) */
 if(p.avatar)await Promise.resolve(sb.from('media_ratings').update({avatar_url:p.avatar,username:p.nick||meta.full_name||''}).eq('user_id',s.user.id)).catch(()=>{});
 reset();return{did,dc,p}}

/* PATCH 4.2 — accesso che non si perde per un intoppo di rete.
   Se la sessione salvata c'è ma Supabase non risponde (offline, PC appena uscito dallo standby…), NON si mostra la pagina
   "Accedi": si mostra "Connessione assente, riprovo…" e si riprova da soli quando torna la rete o quando si torna sulla scheda. */
const AUTH_KEY='sb-otxtpwojvuyxksrsfpdl-auth-token';
function savedSession(){try{return!!localStorage.getItem(AUTH_KEY)}catch(e){return false}}
let offEl=null;
function offline(on){if(!on){offEl&&offEl.remove();offEl=null;return}if(offEl||!document.body)return;
 offEl=document.createElement('div');offEl.className='netwait';offEl.setAttribute('role','status');
 offEl.innerHTML='<span class="netwait-dot" aria-hidden="true"></span><span><b>Connessione assente, riprovo…</b><br><small>Il tuo accesso è salvato: appena torna la rete rientri da solo.</small></span>';
 document.body.appendChild(offEl)}
function session(sb){if(!sb)return Promise.resolve(null);
 return new Promise(done=>{let timer=0,busy=false,end=false;
  const finish=s=>{if(end)return;end=true;clearTimeout(timer);removeEventListener('online',kick);document.removeEventListener('visibilitychange',kick);offline(false);done(s)};
  const attempt=()=>{if(busy||end)return;busy=true;
   /* se Supabase sta ancora riprovando il rinnovo del token dopo 2,5 s, lo diciamo invece di lasciare "Caricamento…" */
   const slow=setTimeout(()=>{if(busy&&!end&&savedSession())offline(true)},2500);
   Promise.resolve(sb.auth.getSession()).then(r=>r&&r.data&&r.data.session||null,()=>null).then(s=>{busy=false;clearTimeout(slow);
    if(s||!savedSession())return finish(s);
    offline(true);clearTimeout(timer);timer=setTimeout(attempt,15000)})};
  const kick=()=>{if(document.visibilityState!=='hidden')attempt()};
  addEventListener('online',kick);document.addEventListener('visibilitychange',kick);attempt()})}


/* un solo client per pagina, e un lucchetto tra le schede: così due pagine aperte non rinnovano
   il token insieme e non cancellano l'accesso (supabase-js 2.118, senza lock, lo fa) */
function navLock(name,ms,fn){
  if(!(navigator.locks&&navigator.locks.request))return fn();
  if(ms===0)return navigator.locks.request(name,{mode:'exclusive',ifAvailable:true},lk=>lk?fn():undefined /* occupato: salta questo giro senza errore (ci riprova la libreria tra 30 s) */);
  if(!(ms>0))return navigator.locks.request(name,{mode:'exclusive'},fn);
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);
  return navigator.locks.request(name,{mode:'exclusive',signal:ac.signal},()=>{clearTimeout(t);return fn()})
   .catch(e=>{clearTimeout(t);if(e&&e.name==='AbortError')return navigator.locks.request(name,{mode:'exclusive'},fn);throw e})}

/* ---------- LOGIN CHE NON SI PERDE (patch 6.1) ----------
   Il login sta nel browser (AUTH_KEY). Dopo ore di sito chiuso il token di accesso è scaduto e al primo caricamento
   la libreria Supabase ne chiede uno nuovo col "refresh token". Prima, se quella richiesta riceveva UN QUALUNQUE errore
   che non fosse di rete/502/503/504 (per esempio 429 "troppe richieste", o 400 "refresh token già usato" perché un'altra
   scheda lo aveva appena rinnovato), la libreria CANCELLAVA il login. Ora:
   1) errori passeggeri (429, 5xx, 408…) vengono trattati come "riprova dopo": il login resta e si riprova;
   2) se il rinnovo viene rifiutato ma un'altra scheda ha già salvato una sessione più nuova, si usa quella;
   3) copia di sicurezza della sessione (SHADOW): se per un motivo imprevisto la chiave del login sparisce senza che tu abbia
      premuto "Esci", viene rimessa a posto; se il server ha rifiutato DAVVERO quel token (revocato) non si ripristina. */
const SHADOW='staskys_auth_shadow',DEAD='staskys_auth_dead',LOG='staskys_auth_log',PEND='staskys_auth_pending',LOST='staskys_auth_lost',EXPL='staskys_auth_explicit';
const REFRESH_URL=/\/auth\/v1\/token\?(?:[^#]*&)?grant_type=refresh_token/;
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
/* patch login-diag: diario del login (ultimi 40 eventi, solo codici — mai token). Serve a capire PERCHÉ sparisce. */
function alog(ev,info){try{let l=JSON.parse(lsGet(LOG)||'[]');if(!Array.isArray(l))l=[];l.push({t:Date.now(),p:location.pathname.split('/').pop()||'index',ev,i:String(info==null?'':info).slice(0,160)});lsSet(LOG,JSON.stringify(l.slice(-40)))}catch(e){}}
let lastFail='';
function storedSession(){try{const s=JSON.parse(lsGet(AUTH_KEY)||'null');return s&&s.refresh_token&&s.access_token?s:null}catch(e){return null}}
function transient(st){return st===429||st===408||st>=500}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function newerStored(sent){const st=storedSession();return st&&st.refresh_token!==sent&&st.expires_at&&st.expires_at>Date.now()/1000+10?st:null}
async function failCode(res){try{const j=await res.clone().json();return String(j.error_code||j.code||j.error_description||j.msg||j.error||'').slice(0,70)}catch(e){return''}}
async function authFetch(input,init){
  const url=typeof input==='string'?input:(input&&input.url)||'';
  if(!REFRESH_URL.test(url))return fetch(input,init);
  let sent='';try{sent=JSON.parse(init&&init.body).refresh_token||''}catch(e){}
  if(sent)lsSet(PEND,JSON.stringify({rt:sent.slice(-8),t:Date.now()})); /* "rinnovo partito": se la risposta non viene salvata lo scopriamo al prossimo caricamento */
  let res;
  try{res=await fetch(input,init)}catch(e){alog('refresh_rete',e&&e.name);lsDel(PEND);throw e} /* se manca la rete l'errore passa: la libreria lo tratta come passeggero e tiene il login */
  if(res.ok)return res;
  const code=await failCode(res);lastFail=res.status+' '+code;lsSet('staskys_auth_lastfail',lastFail);lsDel(PEND);
  if(transient(res.status)){alog('refresh_passeggero',lastFail);return new Response(JSON.stringify({code:'unexpected_failure',message:'Errore temporaneo ('+res.status+'), riprovo'}),{status:503,headers:{'content-type':'application/json'}})}
  let n=newerStored(sent);
  if(!n&&sent){await sleep(1500);n=newerStored(sent)} /* un'altra scheda può essere a metà del salvataggio */
  if(n){alog('refresh_rifiutato_ma_altra_scheda',lastFail);return new Response(JSON.stringify({...n,expires_in:Math.max(1,Math.floor(n.expires_at-Date.now()/1000))}),{status:200,headers:{'content-type':'application/json'}})}
  alog('refresh_RIFIUTATO',lastFail);
  if(sent)lsSet(DEAD,sent); /* rifiuto vero del server: questo token non va più ripristinato */
  return res}
function shadowSave(s){if(s&&s.refresh_token&&s.access_token)lsSet(SHADOW,JSON.stringify({s,t:Date.now()}))}
function shadowRestore(){try{
  if(lsGet(AUTH_KEY))return false;
  const sh=JSON.parse(lsGet(SHADOW)||'null');
  if(!sh||!sh.s||!sh.s.refresh_token||sh.s.refresh_token===lsGet(DEAD)||Date.now()-sh.t>60*864e5)return false;
  lsSet(AUTH_KEY,JSON.stringify(sh.s));alog('ripristino_copia','chiave mancante');return true}catch(e){return false}}
try{shadowRestore()}catch(e){}
/* chi cancella la chiave del login? (solo in questa scheda: registra da quale file) + altre schede (evento storage) */
try{
 const rm=Storage.prototype.removeItem;
 Storage.prototype.removeItem=function(k){try{if(this===window.localStorage&&k===AUTH_KEY&&localStorage.getItem(AUTH_KEY))alog('chiave_rimossa',String(new Error().stack||'').split('\n').slice(2,5).map(x=>x.replace(/https?:\/\/[^\s)]*\//g,'').trim()).join(' < '))}catch(e){}return rm.apply(this,arguments)};
 addEventListener('storage',e=>{if(e.key===AUTH_KEY&&!e.newValue)alog('chiave_rimossa_da_altra_scheda','');if(e.key===null)alog('storage_svuotato','clear()')});
}catch(e){}
/* rinnovo partito ma mai salvato (scheda chiusa/telefono in sospensione a metà): è il caso che brucia il login */
try{const pd=JSON.parse(lsGet(PEND)||'null'),st=storedSession();if(pd&&!pd.l&&Date.now()-pd.t>15000&&st&&st.refresh_token.slice(-8)===pd.rt){alog('RISPOSTA_PERSA','rinnovo del '+new Date(pd.t).toISOString()+' mai salvato');pd.l=1;lsSet(PEND,JSON.stringify(pd))}}catch(e){}
function makeClient(url,key){
  if(window.__staskysSb)return window.__staskysSb;
  const auth={flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storage:window.localStorage,storageKey:AUTH_KEY};
  if(navigator.locks&&navigator.locks.request)auth.lock=navLock;
  const sb=window.__staskysSb=window.supabase.createClient(url,key,{auth,global:{fetch:authFetch}});
  try{
   const so=sb.auth.signOut.bind(sb.auth);
   sb.auth.signOut=function(o){lsDel(SHADOW);lsDel(DEAD);lsDel(LOST);lsSet(EXPL,String(Date.now()));alog('esci_volontario','');return so(o)}; /* "Esci" volontario: niente ripristino */
   sb.auth.onAuthStateChange((ev,s)=>{
    if(s&&(ev==='SIGNED_IN'||ev==='TOKEN_REFRESHED'||ev==='INITIAL_SESSION')){shadowSave(s);lsDel(PEND);if(lsGet(DEAD)===s.refresh_token)lsDel(DEAD);if(ev!=='INITIAL_SESSION')lsDel(LOST)}
    if(ev==='SIGNED_OUT'){const ex=+lsGet(EXPL)||0;if(Date.now()-ex>30000){alog('DISCONNESSO_NON_VOLUTO',lastFail||lsGet('staskys_auth_lastfail')||'');lsSet(LOST,JSON.stringify({t:Date.now(),why:lastFail||'sconosciuto'}))}}
   })
  }catch(e){}
  return sb}

window.STASKYS_SP={GUILD:G,SCOPES:'identify email guilds.members.read',clean,defAv,fromDc,dcFromMember,load,reset,avatars,remember,cached,syncSelf,session,savedSession,makeClient,AUTH_KEY};

})();
