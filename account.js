/* Staskys — account condiviso (login Discord con Supabase) per Profilo e Catalogo.
   Usa la stessa sessione dei Giochi: se sei collegato lì, lo sei anche qui. */
(function(){
const CFG=window.GIOCHI_CONFIG||{};
const READY=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&window.supabase);
const SP=window.STASKYS_SP||null;
const sb=READY&&SP&&SP.makeClient?SP.makeClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):READY?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storage:window.localStorage,storageKey:'sb-otxtpwojvuyxksrsfpdl-auth-token'}}):null;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const A={sb,READY,E,LOCAL,user:null,
 /* ricerca catalogo: Edge Function su Supabase (le chiavi RAWG/TMDB restano lì); in locale usa il server di prova */
 SEARCH_URL:LOCAL?'/api/catalog-search':(CFG.SUPABASE_URL||'')+'/functions/v1/super-endpoint',
 profile(u){const m=(u||{}).user_metadata||{};return{name:(m.custom_claims&&m.custom_claims.global_name)||m.full_name||m.name||m.user_name||'Utente',avatar:m.avatar_url||m.picture||'',discord:String(m.provider_id||m.sub||'')}},
 login(){if(!sb)return;sb.auth.signInWithOAuth({provider:'discord',options:{redirectTo:location.origin+(/^\/u\//.test(location.pathname)?'/profilo.html?u='+encodeURIComponent(decodeURIComponent(location.pathname.split('/')[2]||''))+location.search.replace(/^\?/,'&'):(location.pathname==='/'||/\.html$/.test(location.pathname)?location.pathname:location.pathname+'.html')+location.search),scopes:SP?SP.SCOPES:undefined}})},
 logout(){sb&&sb.auth.signOut({scope:'local'}).then(()=>location.reload())}, /* patch 4.2: esci solo da questo dispositivo */
 ready:null,
 /* membri del server (members.json, aggiornato ogni 10 min dal bot) */
 members:null,
 /* PROFILI DEL SERVER (patch 2.3, vedi server-profile.js): members.json del bot + quello che ognuno salva al login,
    vince il più recente. Ognuno, anche TU sul tuo profilo, si vede con lo stesso avatar/nickname/banner del server Staskys. */
 loadMembers(){return this.members||(this.members=(SP?SP.load(sb):Promise.resolve({})).then(m=>{A.mem=m;
  const me=A.user&&A.profile(A.user).discord;if(SP&&me&&m[me])SP.remember(me,m[me]);return m}))},
 mem:{},
 /* nome da mostrare: nickname nel server se c'è, altrimenti quello salvato */
 nameOf(did,fb){const m=A.mem[String(did||'')];return A.clean((m&&m.in_server!==false&&m.nick)||fb||'')},
 /* miniature: per le griglie basta la copertina AniList "medium" (230×325, ~150 KB) invece della "large" (460×650, ~570 KB) */
 thumb(u){return typeof u==='string'?u.replace(/(\/anilistcdn\/media\/(?:anime|manga)\/cover\/)(?:large|extraLarge)\//,'$1medium/').replace(/^(https:\/\/[\w-]+\.mzstatic\.com\/.*\/)600x600(bb\.\w+)$/,'$1400x400$2'):u},
 /* righe di classifica (38 px): copertina AniList "small"; se manca si passa da sola alla "medium" */
 thumbAttr(u){const m=A.thumb(u),s=typeof m==='string'?m.replace(/(\/anilistcdn\/media\/(?:anime|manga)\/cover\/)medium\//,'$1small/'):m;return`src="${E(s)}"${s!==m?` data-av="${E(m)}" data-fb="av"`:''}`},
 /* banner del profilo Discord (prima quello del server) */
 bannerOf(did){const m=A.mem[String(did||'')];return(m&&m.banner)||''},
 /* tu, come ti vedono gli altri (profilo del server); se non ancora caricato, l'ultimo salvato nel browser, poi il login */
 me(){const p=A.profile(A.user),m=A.mem[p.discord]||(SP&&SP.cached(p.discord))||{};return{...p,name:A.clean(m.nick)||p.name,avatar:m.avatar||p.avatar}},
 /* AVATAR: più indirizzi in ordine, se uno non carica si passa al successivo:
    profilo del server (il più recente tra bot e login) → l'altra fonte → avatar normale di Discord
    → copie salvate (2 = ultimo voto, 3 = streak, 4 = punteggi) → il tuo avatar del login (solo per te)
    → avatar standard di Discord → icona Staskys. Uguale per chiunque guardi. */
 avReg:{},
 addAv(did,url,prio){did=String(did||'');if(!did||!/^https?:\/\//.test(url||''))return;const L=A.avReg[did]||(A.avReg[did]=[]);if(!L.some(x=>x.u===url))L.push({u:url,p:prio,i:L.length})},
 defAv(did){return SP?SP.defAv(did):''},
 avList(did,...extra){did=String(did||'');const out=[],add=u=>{if(u&&!out.includes(u))out.push(u)};
  const m=A.mem[did]||{};add(m.avatar);add(m.alt);add(m.avatar2);
  (A.avReg[did]||[]).slice().sort((a,b)=>a.p-b.p||a.i-b.i).forEach(x=>add(x.u));
  extra.forEach(u=>/^https?:\/\//.test(u||'')&&add(u));
  const me=A.user&&A.profile(A.user);if(me&&did&&me.discord===did)add(me.avatar);
  if(/^\d+$/.test(did))add(A.defAv(did));add('assets/icon-192.webp');return out},
 /* attributi per <img>: src = miglior avatar, gli altri in data-av come riserva */
 avAttr(did,...extra){return A.avAttrPx(128,did,...extra)},
 /* px: 128 basta per gli avatar piccoli (fino a 64 px), 256 per quelli grandi */
 avAttrPx(px,did,...extra){const L=A.avList(did,...extra).map(u=>avPx(u,px));return`src="${E(L[0])}" data-av="${E(L.slice(1).join(' '))}" data-fb="av"`},
 avNext(img){const L=(img.dataset.av||'').split(' ').filter(Boolean);if(!L.length){img.removeAttribute('data-fb');return}img.dataset.av=L.slice(1).join(' ');img.src=L[0]},
 /* UPDATE 3: la funzione super-endpoint nuova è già pubblicata? (risponde v:3 a ?type=ping).
    Finché non lo è, le parti che la usano mostrano "In arrivo tra poco ⏳" e si accendono da sole appena è online (controllo ogni 5 min). */
 SOON:'In arrivo tra poco ⏳',
 caps(){const ck='staskys_caps_v3',c=(()=>{try{return JSON.parse(sessionStorage[ck]||'null')}catch(e){return null}})();
  if(c&&Date.now()-c.t<(c.v?36e5:3e5))return Promise.resolve(c);
  return this._caps||(this._caps=fetch(this.SEARCH_URL+'?type=ping',{headers:this.LOCAL?{}:{apikey:CFG.SUPABASE_ANON_KEY,Authorization:'Bearer '+CFG.SUPABASE_ANON_KEY}}).then(r=>r.json()).catch(()=>({}))
   .then(j=>{const o={t:Date.now(),v:j&&j.v>=3?j.v:0,trakt:!!(j&&j.trakt),mal:!!(j&&j.mal)};try{sessionStorage[ck]=JSON.stringify(o)}catch(e){}this._caps=null;return o}))},
 /* categorie del catalogo (update 3: Manga e Libri). unit = cosa si conta (episodi, capitoli, pagine), u1 = abbreviazione */
 KINDS:{anime:{t:'Anime',one:'anime',verb:'sta guardando',icon:'🎌',eps:true,unit:'Episodi',u1:'ep'},game:{t:'Giochi',one:'gioco',verb:'sta giocando',icon:'🎮'},movie:{t:'Film',one:'film',verb:'sta guardando',icon:'🎬'},tv:{t:'Serie',one:'serie',verb:'sta guardando',icon:'📺',eps:true,unit:'Episodi',u1:'ep'},
  manga:{t:'Manga',one:'manga',verb:'sta leggendo',icon:'📚',eps:true,unit:'Capitoli',u1:'cap',read:true,neu:true},book:{t:'Libri',one:'libro',verb:'sta leggendo',icon:'📖',eps:true,unit:'Pagine',u1:'pag',read:true,neu:true},
  music:{t:'Musica',one:'titolo',verb:'sta ascoltando',icon:'🎵',neu:true}},
 STATUS:{visto:'Visto',in_corso:'In corso',droppato:'Droppato',voglio:'Voglio vederlo'},
 statusLabel(kind,s){if(kind==='game')return{visto:'Giocato',in_corso:'Sto giocando',droppato:'Droppato',voglio:'Voglio giocarci'}[s]||s;
  if(kind==='music')return{visto:'Ascoltato',in_corso:'Sto ascoltando',droppato:'Droppato',voglio:'Voglio ascoltarlo'}[s]||s;
  if(this.KINDS[kind]&&this.KINDS[kind].read)return{visto:'Letto',in_corso:'Sto leggendo',droppato:'Droppato',voglio:kind==='book'?'Voglio leggerlo':'Voglio leggerlo'}[s]||s;return this.STATUS[s]||s},
 /* " · ep 5/12" (o cap / pag) per chi è in corso o ha droppato */
 progTxt(r){const K=this.KINDS[r.kind]||{};return(r.status==='in_corso'||r.status==='droppato')&&r.episodes?` · ${K.u1||'ep'} ${r.episodes}${r.total_episodes?'/'+r.total_episodes:''}`:''},
 /* parole per "visti / da vedere" */
 doneWord(kind){return kind==='game'?['giocati','giocare']:kind==='music'?['ascoltati','ascoltare']:this.KINDS[kind]&&this.KINDS[kind].read?['letti','leggere']:['visti','vedere']},
 /* voti 0–10 con un decimale: 0 è un voto valido, null = nessun voto */
 hasR:r=>r&&r.rating!=null&&r.rating!==''&&!isNaN(+r.rating),
 fmtR:v=>v==null||v===''?'':(Math.round(+v*10)/10).toLocaleString('it-IT',{minimumFractionDigits:+v%1?1:0,maximumFractionDigits:1}),
 /* colore dominante dell'avatar (per colorare la card) */
 color(src){return new Promise(res=>{const fb=()=>{let h=0;for(const c of String(src))h=(h*31+c.charCodeAt(0))%360;res(`hsl(${h} 70% 55%)`)};if(!src)return fb();
  const i=new Image();i.crossOrigin='anonymous';i.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d');x.drawImage(i,0,0,24,24);const d=x.getImageData(0,0,24,24).data;
   let best=null,bs=-1;const bins={};for(let k=0;k<d.length;k+=4){if(d[k+3]<128)continue;const r=d[k],g=d[k+1],b=d[k+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),s=mx?(mx-mn)/mx:0,v=mx/255;if(v<.18)continue;const key=(r>>5)+','+(g>>5)+','+(b>>5);const o=bins[key]||(bins[key]={n:0,r:0,g:0,b:0,s:0});o.n++;o.r+=r;o.g+=g;o.b+=b;o.s+=s}
   for(const k in bins){const o=bins[k],sc=o.n*(.35+o.s/o.n);if(sc>bs){bs=sc;best=o}}
   if(!best)return fb();res(`rgb(${best.r/best.n|0},${best.g/best.n|0},${best.b/best.n|0})`)}catch(e){fb()}};i.onerror=fb;i.src=avPx(src,64)})},
 /* demo: dati finti salvati solo nel browser, per l'anteprima */
 DEMO:/[?&]demo\b/.test(location.search),
 /* copre parole offensive nei nickname (stessa lista di _scripts/members_sync.py) */
 clean:n=>String(n||'').replace(/[<>]/g,c=>c==='<'?'‹':'›').replace(/[\p{L}\d_]*(?:froc|ricchion|nigg|fag+ot|finocch|ritardat|mongoloid|puttan|zoccol)[\p{L}\d_]*|\bnegr[oiae]\b|\btroi[ae]\b/giu,'***').trim()
};
/* subito dopo il login con Discord: salva il tuo profilo del server (avatar, nickname, banner) per tutti; max 4 secondi */
/* patch 4.2: se la rete non risponde ma l'accesso è salvato, aspetta e riprova (niente pagina "Accedi" per sbaglio) */
A.ready=sb?(SP&&SP.session?SP.session(sb):sb.auth.getSession().then(({data})=>data.session)).then(async session=>{const data={session};A.user=session?.user||null;
 if(A.user&&SP&&!A.DEMO&&data.session.provider_token)await Promise.race([SP.syncSelf(sb).catch(()=>null),new Promise(r=>setTimeout(r,4000))]);
 return A.user}).catch(()=>null):Promise.resolve(null);
/* carica subito i profili del server se sei collegato (serve per la barra in alto, i voti e i punteggi che salvi) */
A.ready.then(u=>{if(u&&!A.DEMO)A.loadMembers()});
/* UPDATE 4: data del primo accesso (il database la salva una volta sola e non la cambia più); una chiamata per sessione */
A.ready.then(u=>{if(!u||A.DEMO||!sb)return;const k='staskys_fs_'+u.id;try{if(sessionStorage[k])return;sessionStorage[k]=1}catch(e){}sb.rpc('touch_first_seen').then(()=>{},()=>{})});
if(sb)sb.auth.onAuthStateChange((_e,s)=>{const was=A.user?.id;A.user=s?.user||null;if(was!==A.user?.id)document.dispatchEvent(new CustomEvent('staskys-auth'))});
window.STASKYS=A;
})();
