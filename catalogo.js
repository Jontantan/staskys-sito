/* Staskys — Catalogo: Anime e Manga (AniList), Giochi (RAWG), Film e Serie (TMDB), Libri (Open Library)
   voti 0–10 con un decimale (slider), stato Visto / In corso / Droppato / Voglio, episodi/capitoli/pagine, import da altri siti (importa.js) */
(function(){
const A=window.STASKYS,E=A.E,q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
let kind='anime',view='scopri',stFilter='',term='',mine={},seq=0,lastItems=[];
const PH={anime:'Cerca un anime…',game:'Cerca un gioco…',movie:'Cerca un film…',tv:'Cerca una serie…',manga:'Cerca un manga…',book:'Cerca un libro o un autore…',music:'Cerca un album…'};
const PHM={album:'Cerca un album…',song:'Cerca un brano…',artist:'Cerca un artista…'};
const phOf=()=>kind==='music'?(PHM[mtype]||PH.music):PH[kind];
/* musica (iTunes, gratis e senza chiavi): tre tipi dentro la stessa categoria "music" del database.
   L'ID salvato dice il tipo: ita… = album, itt… = brano, itr… = artista */
let mtype='album';
const MT={album:{t:'Album',icon:'💿',pre:'ita'},song:{t:'Brani',icon:'🎵',pre:'itt'},artist:{t:'Artisti',icon:'🎤',pre:'itr'}};
const ST=['visto','in_corso','droppato','voglio'];
const key=(k,id)=>k+':'+id;
const mtypeOf=id=>{const p=String(id||'').slice(0,3);return p==='itt'?'song':p==='itr'?'artist':'album'};
const CFG=window.GIOCHI_CONFIG||{};
const HDR=A.LOCAL?{}:{apikey:CFG.SUPABASE_ANON_KEY,Authorization:'Bearer '+CFG.SUPABASE_ANON_KEY};

/* ---------- dati: Supabase (o demo nel browser) ---------- */
const COLS='kind,media_id,title,cover,year,rating,status,updated_at';
const DB={
 v3:true, /* false se il database non ha ancora fase3-catalogo-profili.sql */
 async load(){mine={};
  if(A.DEMO){try{mine=JSON.parse(localStorage.demo_ratings||'{}')}catch(e){}return}
  await A.ready;if(!A.user||!A.sb)return;
  let r=await A.sb.from('media_ratings').select(COLS+',episodes,total_episodes').eq('user_id',A.user.id);
  if(r.error){DB.v3=false;r=await A.sb.from('media_ratings').select(COLS).eq('user_id',A.user.id)}
  if(r.error){DB.err=r.error;return}(r.data||[]).forEach(x=>mine[key(x.kind,x.media_id)]={...x,rating:x.rating==null?null:+x.rating})},
 row(it,rating,status,episodes,total){return{kind:it.type,media_id:it.id,title:it.title,cover:it.cover||null,year:it.year||null,rating:rating==null?null:Math.round(rating*10)/10,status:status||null,episodes:episodes||null,total_episodes:total||null,updated_at:new Date().toISOString()}},
 async upsert(rows){
  if(A.DEMO){rows.forEach(r=>mine[key(r.kind,r.media_id)]=r);localStorage.demo_ratings=JSON.stringify(mine);return null}
  if(!A.user)return{message:'login'};
  const p=A.me(),full=rows.map(r=>({...r,username:p.name,avatar_url:p.avatar}));
  let {error}=await A.sb.from('media_ratings').upsert(full,{onConflict:'user_id,kind,media_id'});
  if(error&&/episodes|total_episodes|column/i.test(error.message||'')){DB.v3=false;/* database vecchio: salva senza episodi */
   ({error}=await A.sb.from('media_ratings').upsert(full.map(({episodes,total_episodes,...r})=>r),{onConflict:'user_id,kind,media_id'}))}
  if(!error)rows.forEach(r=>mine[key(r.kind,r.media_id)]=r);return error},
 async remove(it){if(A.DEMO){delete mine[key(it.type,it.id)];localStorage.demo_ratings=JSON.stringify(mine);return null}
  const {error}=await A.sb.from('media_ratings').delete().eq('user_id',A.user.id).eq('kind',it.type).eq('media_id',it.id);if(!error)delete mine[key(it.type,it.id)];return error}
};
const errText=e=>/kind_check/.test(e.message||'')&&kind==='music'?'La Musica si attiva appena il database è aggiornato: riprova più tardi.'
 :/kind_check/.test(e.message||'')?'Manga e Libri si attivano appena il database è aggiornato (update 3): riprova più tardi.'
 :/media_ratings|schema|relation/.test(e.message||'')&&!/check|integer/.test(e.message||'')?'Il catalogo si attiva appena il database è pronto.'
 :/check|integer|invalid input/i.test(e.message||'')?'Voti con la virgola, “Droppato” e Serie si attivano appena il database è aggiornato (fase 3).':e.message==='login'?'Accedi con Discord per salvare.':'Non sono riuscito a salvare. Riprova.';

/* ---------- ricerca ---------- */
const AL=(query,variables)=>fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query,variables})}).then(r=>r.json());
async function anilistDirect(t,type='ANIME'){/* AniList non chiede chiavi: anime (riserva) e manga */
 const query=`query${t?'($q:String)':''}{Page(perPage:20){media(${t?'search:$q,':''}type:${type},isAdult:false,sort:${t?'SEARCH_MATCH':'TRENDING_DESC'}){id title{romaji english} seasonYear startDate{year} episodes chapters volumes format coverImage{extraLarge large}}}}`;
 const j=await AL(query,t?{q:t}:{});const man=type==='MANGA';
 return (j?.data?.Page?.media||[]).map(m=>({id:'al'+m.id,type:man?'manga':'anime',title:m.title.english||m.title.romaji,year:(man?m.startDate?.year:m.seasonYear)||m.startDate?.year||null,cover:m.coverImage?.extraLarge||m.coverImage?.large||null,
  sub:[({MANGA:'Manga',NOVEL:'Light novel',ONE_SHOT:'One shot'})[m.format]||m.format,man?(m.chapters?m.chapters+' cap':m.volumes?m.volumes+' vol':''):(m.episodes?m.episodes+' ep':'')].filter(Boolean).join(' · '),eps:(man?m.chapters:m.episodes)||null}))}
/* libri: Open Library (gratis, senza chiavi); senza testo = di tendenza questa settimana */
async function openLib(t){const u=t?`https://openlibrary.org/search.json?q=${encodeURIComponent(t)}&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median&limit=24`:'https://openlibrary.org/trending/weekly.json?limit=24';
 const r=await fetch(u);if(!r.ok)throw new Error('openlibrary');const j=await r.json();
 return ((t?j.docs:j.works)||[]).filter(d=>d.key&&d.title).map(d=>({id:'ol'+d.key.replace('/works/',''),type:'book',title:d.title,year:d.first_publish_year||null,cover:d.cover_i?`https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`:null,sub:(d.author_name||[]).slice(0,2).join(', '),eps:d.number_of_pages_median||null}))}
/* ---------- musica: iTunes Search API (Apple), dal browser, senza chiavi ---------- */
const IT='https://itunes.apple.com';
const bigArt=u=>typeof u==='string'?u.replace(/\/\d+x\d+bb\.(jpg|png)$/,'/600x600bb.$1'):u;
const yr=d=>d&&/^\d{4}/.test(d)?+d.slice(0,4):null;
const mins=ms=>ms?Math.round(ms/60000)+' min':null;
function itAlbum(x){return{id:'ita'+x.collectionId,type:'music',mt:'album',title:x.collectionName,year:yr(x.releaseDate),cover:bigArt(x.artworkUrl100),sub:[x.artistName,x.trackCount?x.trackCount+(x.trackCount===1?' brano':' brani'):''].filter(Boolean).join(' · '),artist:x.artistName,artistId:x.artistId}}
function itSong(x){return{id:'itt'+x.trackId,type:'music',mt:'song',title:x.trackName,year:yr(x.releaseDate),cover:bigArt(x.artworkUrl100),sub:[x.artistName,x.collectionName&&x.collectionName!==x.trackName?x.collectionName:''].filter(Boolean).join(' · '),artist:x.artistName,albumId:x.collectionId}}
function itArtist(x,cover){return{id:'itr'+x.artistId,type:'music',mt:'artist',title:x.artistName,year:null,cover:cover||null,sub:['Artista',x.primaryGenreName].filter(Boolean).join(' · ')}}
async function itGet(path){const r=await fetch(IT+path);if(!r.ok)throw new Error('itunes');return r.json()}
async function itunes(t,mt){
 if(!t){ /* senza testo: classifiche italiane di Apple */
  if(mt==='artist'){const j=await itGet('/rss/topalbums/limit=40/country=it/json');const seen=new Set(),out=[];
   for(const e of (j.feed&&j.feed.entry)||[]){const href=e['im:artist']&&e['im:artist'].attributes&&e['im:artist'].attributes.href||'';const m=href.match(/\/id(\d+)/)||href.match(/\/(\d+)(\?|$)/);
    const aid=m?m[1]:null,name=e['im:artist'].label;if(!aid||seen.has(aid))continue;seen.add(aid);
    out.push(itArtist({artistId:aid,artistName:name}))}   /* la foto dell'artista arriva da Deezer (fillArtistPics) */
   return out.slice(0,24)}
  const j=await itGet(`/rss/${mt==='song'?'topsongs':'topalbums'}/limit=24/country=it/json`);
  return ((j.feed&&j.feed.entry)||[]).map(e=>{const img=(e['im:image']||[]).slice(-1)[0];const id=e.id&&e.id.attributes&&e.id.attributes['im:id'];
   const album=e['im:collection']&&e['im:collection']['im:name']&&e['im:collection']['im:name'].label;
   return{id:(mt==='song'?'itt':'ita')+id,type:'music',mt,title:e['im:name'].label,year:yr(e['im:releaseDate']&&e['im:releaseDate'].label),cover:img?bigArt(img.label):null,
    sub:[e['im:artist'].label,mt==='song'&&album&&album!==e['im:name'].label?album:''].filter(Boolean).join(' · ')}})}
 const ent={album:'album',song:'song',artist:'musicArtist'}[mt];
 const j=await itGet(`/search?term=${encodeURIComponent(t)}&entity=${ent}&limit=25&country=it&media=music`);
 const R=(j.results||[]);
 if(mt==='artist')return R.filter(x=>x.artistId&&x.artistName).map(x=>itArtist(x));
 if(mt==='song')return R.filter(x=>x.trackId&&x.trackName).map(itSong);
 return R.filter(x=>x.collectionId&&x.collectionName).map(itAlbum)}
/* foto degli artisti: Deezer (gratis, senza chiavi). Deezer non permette le richieste dirette dal browser (niente CORS),
   quindi si usa JSONP: uno <script> che chiama una funzione nostra. Serve api.deezer.com in script-src della CSP (catalogo.html). */
const dzCache={};
let dzSeq=0;
function dzJsonp(path){return new Promise((res,rej)=>{
 const cb='__dzcb'+(++dzSeq),sc=document.createElement('script');let done=false;
 const end=(fn,v)=>{if(done)return;done=true;clearTimeout(tm);try{delete window[cb]}catch(e){window[cb]=undefined}sc.remove();fn(v)};
 const tm=setTimeout(()=>end(rej,new Error('deezer timeout')),7000);
 window[cb]=d=>end(res,d);
 sc.onerror=()=>end(rej,new Error('deezer'));
 sc.src='https://api.deezer.com'+path+(path.includes('?')?'&':'?')+'output=jsonp&callback='+cb;
 document.head.appendChild(sc)})}
const dzNorm=n=>String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'');
const dzPic=u=>typeof u==='string'&&/^https:\/\/(cdn-images|e-cdns-images)\.dzcdn\.net\/images\/artist\/[0-9a-f]{10,}\//.test(u)?u.replace(/\/\d+x\d+-/,  '/500x500-'):null;
async function dzArtistPic(name){const k=dzNorm(name);if(!k)return null;if(k in dzCache)return dzCache[k];
 let pic=null;
 try{const j=await dzJsonp('/search/artist?q='+encodeURIComponent(name)+'&limit=5');
  const hit=(j&&j.data||[]).find(a=>dzNorm(a.name)===k);   /* solo se il nome coincide: meglio nessuna foto che quella di un altro artista */
  pic=hit?dzPic(hit.picture_big||hit.picture_medium):null}catch(e){}
 return dzCache[k]=pic}
/* riempie le foto mancanti degli artisti (in parallelo, max 4 alla volta) e aggiorna le card già disegnate */
async function fillArtistPics(items){const todo=items.filter(it=>it.mt==='artist'&&!it.cover&&it.title);let i=0;
 const worker=async()=>{while(i<todo.length){const it=todo[i++];const pic=await dzArtistPic(it.title);if(!pic)continue;it.cover=pic;
   const img=grid.querySelector(`.citem[data-id="${CSS.escape(it.id)}"] .ccover`);
   if(img&&!img.querySelector('img')){const old=img.querySelector('i');const n=document.createElement('img');n.src=pic;n.alt='';n.loading='lazy';if(old)old.replaceWith(n);else img.prepend(n)}}};
 await Promise.all(Array.from({length:4},worker))}

/* dettaglio nel foglio: brani di un album, album di un artista */
async function musicDetail(it){
 const num=String(it.id).slice(3);
 if(it.mt==='album'){const j=await itGet(`/lookup?id=${num}&entity=song&country=it`);const R=j.results||[];const al=R.find(x=>x.wrapperType==='collection')||{};
  return{tracks:R.filter(x=>x.wrapperType==='track').map(x=>({n:x.trackNumber,title:x.trackName,ms:x.trackTimeMillis})),genre:al.primaryGenreName}}
 if(it.mt==='artist'){const j=await itGet(`/lookup?id=${num}&entity=album&limit=13&country=it`);const R=j.results||[];
  return{albums:R.filter(x=>x.wrapperType==='collection').map(itAlbum).slice(0,12)}}
 return{}}

async function search(k,t){
 if(k==='music')return itunes(t,mtype);
 if(k==='manga')return anilistDirect(t,'MANGA');
 if(k==='book')return openLib(t);
 const u=A.SEARCH_URL+'?type='+k+'&q='+encodeURIComponent(t);
 try{const r=await fetch(u,{headers:HDR});const j=await r.json();if(!r.ok)throw new Error(j.error||r.status);return j.items||[]}
 catch(e){if(k==='anime')return anilistDirect(t);throw e}}
/* totale episodi / capitoli (serie TMDB: chiede alla funzione; anime e manga: AniList; libri: pagine dalla ricerca) */
const epsCache={};
async function totalEps(it){const ck=key(it.type,it.id);if(ck in epsCache)return epsCache[ck];let n=null;
 try{if(it.type==='tv'){const r=await fetch(A.SEARCH_URL+'?type=tv&id='+encodeURIComponent(it.id),{headers:HDR});const j=await r.json();n=j.items&&j.items[0]&&j.items[0].eps||null}
  else if(it.type==='anime'||it.type==='manga'){const j=await AL('query($id:Int){Media(id:$id){episodes chapters}}',{id:+String(it.id).replace(/^al/,'')});const m=j?.data?.Media;n=(it.type==='manga'?m?.chapters:m?.episodes)||null}}catch(e){}
 return epsCache[ck]=n}

/* ---------- vista ---------- */
const grid=q('#cgrid'),hint=q('#chint');
function card(it){const m=mine[key(it.type,it.id)];const ep=m?A.progTxt(m):'';
 return`<button class="citem${m?' saved':''}${it.type==='music'?' music':''}" data-id="${E(it.id)}"><span class="ccover">${it.cover?`<img src="${E(A.thumb(it.cover))}" alt="" loading="lazy">`:`<i>${A.KINDS[it.type].icon}</i>`}${m&&A.hasR(m)?`<b class="rbadge">${A.fmtR(m.rating)}</b>`:''}${m&&m.status?`<span class="sdot s-${m.status}">${E(A.statusLabel(it.type,m.status))}${E(ep)}</span>`:''}</span><span class="ct">${E(it.title)}</span><span class="cm">${[it.year,it.sub].filter(Boolean).map(E).join(' · ')}</span></button>`}
function skeleton(){grid.innerHTML=Array.from({length:10},()=>'<div class="citem sk"><span class="ccover"></span><span class="ct"></span><span class="cm"></span></div>').join('')}
function paint(items){lastItems=items;grid.innerHTML=items.length?items.map(card).join(''):`<div class="cempty"><p>${view==='mia'?'La tua lista è vuota qui. Cerca qualcosa in <b>Scopri</b> e dagli un voto.':'Nessun risultato. Prova con un altro titolo.'}</p></div>`;
 qa('.citem',grid).forEach(b=>b.onclick=()=>openSheet(lastItems.find(x=>x.id===b.dataset.id)))}
function counts(){const n=Object.values(mine).filter(r=>r.kind===kind).length;q('#mycount').textContent=n||''}
function stLabels(){qa('[data-st]').forEach(b=>{if(b.dataset.st)b.textContent=A.statusLabel(kind,b.dataset.st)})}
async function render(){counts();stLabels();const my=++seq;
 if(view==='mia'){const items=Object.values(mine).filter(r=>r.kind===kind&&(!stFilter||r.status===stFilter)&&(kind!=='music'||mtypeOf(r.media_id)===mtype)).sort((a,b)=>(A.hasR(b)?+b.rating:-1)-(A.hasR(a)?+a.rating:-1)||String(b.updated_at).localeCompare(a.updated_at)).map(r=>({id:r.media_id,type:r.kind,title:r.title,year:r.year,cover:r.cover,sub:'',eps:r.total_episodes||null}));
  hint.textContent=A.DEMO||A.user?'':'Accedi con Discord per salvare la tua lista.';const shown=items.filter(it=>!term||it.title.toLowerCase().includes(term.toLowerCase()));paint(shown);if(kind==='music'&&mtype==='artist')fillArtistPics(shown).catch(()=>{})
  return}
 hint.textContent=term?`Risultati per “${term}”`:kind==='music'?`Più ascoltati in Italia adesso (${MT[mtype].t.toLowerCase()})`:'Di tendenza adesso';skeleton();
 try{const items=await search(kind,term);if(my!==seq)return;paint(items);if(kind==='music'&&mtype==='artist')fillArtistPics(items).catch(()=>{})}
 catch(e){if(my!==seq)return;grid.innerHTML=`<div class="cempty"><p><b>Ricerca ${({game:'giochi',movie:'film',tv:'serie',book:'libri',manga:'manga',music:'musica'})[kind]||''} non disponibile adesso.</b><br><span class="muted">${kind==='book'||kind==='manga'||kind==='music'?'Il sito dei dati non risponde: riprova tra poco.':'Si accende appena la funzione di ricerca aggiornata è pubblicata su Supabase.'}</span></p></div>`}}

/* ---------- foglio a comparsa (riusato da voto e import) ---------- */
const sheet=q('#csheet'),box=q('.csheet-in',sheet);
function openBox(){sheet.hidden=false;requestAnimationFrame(()=>sheet.classList.add('show'))}
function close(){sheet.classList.remove('show');setTimeout(()=>sheet.hidden=true,200)}
sheet.onclick=e=>{if(e.target===sheet)close()};addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden)close()});

/* ---------- scheda voto: slider 0–10 con decimali ---------- */
const hue=v=>Math.round(Math.max(0,Math.min(10,v))*12); /* 0 rosso → 10 verde */
function openSheet(it){if(!it)return;const m=mine[key(it.type,it.id)]||{};
 let rating=A.hasR(m)?+m.rating:null,status=m.status||'',episodes=m.episodes||null,total=m.total_episodes||it.eps||null;
 const canSave=A.DEMO||A.user,K=A.KINDS[it.type];
 box.innerHTML=`<button class="cx" aria-label="Chiudi">×</button><div class="cs-top${it.type==='music'?' music':''}">${it.cover?`<img src="${E(it.cover)}" alt="">`:''}<div><p class="label">${K.t}</p><h3 id="cs-title">${E(it.title)}</h3><p class="muted small">${[it.year,it.sub].filter(Boolean).map(E).join(' · ')}</p></div></div>
 ${it.type==='music'?`<div class="mdet" id="mdet"><p class="muted small">Carico i dettagli…</p></div>`:''}
 ${canSave?`<div class="vote">
   <div class="vote-head"><p class="label">Il tuo voto</p><button class="linkbtn" id="novote">Senza voto</button></div>
   <div class="vote-big" id="vbig"><b id="vnum">–</b><small>/10</small></div>
   <div class="vote-row"><button class="vstep" data-d="-0.1" aria-label="Meno 0,1">−</button>
    <input type="range" id="vr" min="0" max="10" step="0.1" value="${rating??7}" aria-label="Voto da 0 a 10">
    <button class="vstep" data-d="0.1" aria-label="Più 0,1">+</button></div>
   <p class="vote-hint">Trascina o usa − / + per votare (anche con la virgola)</p><div class="vote-scale" aria-hidden="true">${[0,2,4,6,8,10].map(n=>`<span>${n}</span>`).join('')}</div>
  </div>
  <p class="label">Stato</p><div class="seg st st4" id="st">${ST.map(s=>`<button data-s="${s}">${E(A.statusLabel(it.type,s))}</button>`).join('')}</div>
  <div class="eps" id="eps" hidden></div>
  <div class="cs-act"><button class="btn" id="cs-save">Salva</button>${m.kind?'<button class="btn ghost" id="cs-del">Rimuovi</button>':''}</div><p class="muted small" id="cs-msg"></p>`
 :`<div class="cs-login"><p>Accedi con Discord per votare e salvare questo titolo nel tuo profilo.</p><button class="btn" id="cs-login">Accedi con Discord</button></div>`}`;
 const vr=q('#vr',box);
 const syncVote=()=>{if(!vr)return;const v=rating??+vr.value;vr.value=v;vr.style.setProperty('--p',(v*10)+'%');vr.style.setProperty('--h',hue(v));
  q('.vote',box).classList.toggle('off',rating==null);q('#vbig',box).classList.toggle('off',rating==null);q('#vbig',box).style.setProperty('--h',hue(v));q('#vnum',box).textContent=rating==null?'–':A.fmtR(rating);q('#novote',box).hidden=rating==null};
 const drawEps=async()=>{const el=q('#eps',box);if(!el)return;const show=K.eps&&(status==='in_corso'||status==='droppato');el.hidden=!show;if(!show)return;
  const U=K.unit||'Episodi',one=U==='Capitoli'?'Capitolo':U==='Pagine'?'Pagina':'Episodio',lab=`${U} ${K.read?'letti':'visti'}`.replace('Pagine letti','Pagine lette');
  if(!total&&!el.dataset.tried&&it.type!=='book'){el.dataset.tried=1;el.innerHTML=`<p class="label">${lab}</p><p class="muted small">Cerco il numero di ${U.toLowerCase()}…</p>`;total=await totalEps(it)}
  if(episodes&&total&&episodes>total)episodes=total;
  el.innerHTML=`<p class="label">${lab}${total?` <span class="muted">su ${total}</span>`:''}</p>`+(total&&total<=600&&it.type!=='book'
   ?`<select id="epsel" class="epsel"><option value="">Scegli…</option>${Array.from({length:total},(_,i)=>`<option value="${i+1}"${episodes===i+1?' selected':''}>${one} ${i+1}${i+1===total?' (ultimo)':''}</option>`).join('')}</select>`
   :`<div class="epman"><input id="epin" type="number" inputmode="numeric" min="1" max="${total||50000}" placeholder="Es. ${it.type==='book'?'120':'12'}" value="${episodes||''}"><span class="muted small">${total?`Scrivi a che ${one.toLowerCase()} sei arrivato.`:`Numero di ${U.toLowerCase()} non disponibile: scrivilo tu.`}</span></div>`);
  const s=q('#epsel',el),n=q('#epin',el);s&&(s.onchange=()=>episodes=+s.value||null);n&&(n.oninput=()=>{const v=Math.floor(+n.value);episodes=v>0?Math.min(v,total||50000):null})};
 const syncSt=()=>{qa('#st button',box).forEach(b=>b.classList.toggle('active',b.dataset.s===status));drawEps()};
 if(vr){vr.oninput=()=>{rating=Math.round(+vr.value*10)/10;if(!status)status='visto',syncSt();syncVote()};
  qa('.vstep',box).forEach(b=>b.onclick=()=>{rating=Math.round(Math.max(0,Math.min(10,(rating??+vr.value)+ +b.dataset.d))*10)/10;if(!status)status='visto',syncSt();syncVote()});
  q('#novote',box).onclick=()=>{rating=null;syncVote()};
  qa('#st button',box).forEach(b=>b.onclick=()=>{status=b.dataset.s===status?'':b.dataset.s;syncSt()});syncVote();syncSt()}
 q('.cx',box).onclick=close;q('#cs-login',box)&&(q('#cs-login',box).onclick=()=>A.login());
 q('#cs-save',box)&&(q('#cs-save',box).onclick=async()=>{const msg=q('#cs-msg',box);if(rating==null&&!status){msg.textContent='Scegli un voto o uno stato.';return}msg.textContent='Salvataggio…';
  const keepEps=K.eps&&(status==='in_corso'||status==='droppato');
  const err=await DB.upsert([DB.row(it,rating,status,keepEps?episodes:(status==='visto'&&total?total:null),total)]);if(err){msg.textContent=errText(err);return}close();render()});
 q('#cs-del',box)&&(q('#cs-del',box).onclick=async()=>{const err=await DB.remove(it);if(!err){close();render()}});
 if(it.type==='music')fillMusicDetail(it);
 openBox()}

/* musica: brani dell'album / album dell'artista nel foglio */
const fmtMs=ms=>{const s=Math.round(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
async function fillMusicDetail(it){const el=q('#mdet',box);if(!el)return;const mt=it.mt||mtypeOf(it.id);
 if(mt==='artist'&&!it.cover){dzArtistPic(it.title).then(pic=>{if(!pic||!el.isConnected)return;it.cover=pic;const top=q('.cs-top',box);if(top&&!q('img',top)){const n=document.createElement('img');n.src=pic;n.alt='';top.prepend(n)}}).catch(()=>{})}
 try{const d=await musicDetail({...it,mt});if(!el.isConnected)return;
  if(mt==='album'){const T=d.tracks||[];el.innerHTML=T.length?`<p class="label">Brani <span class="muted">${T.length}</span></p><ol class="mtracks">${T.map(t=>`<li><span class="mn">${t.n||''}</span><span class="mt-t">${E(t.title)}</span><span class="muted mdur">${t.ms?fmtMs(t.ms):''}</span></li>`).join('')}</ol>`:''}
  else if(mt==='artist'){const L=d.albums||[];el.innerHTML=L.length?`<p class="label">Album</p><div class="malbums">${L.map(a=>`<button class="malb" data-id="${E(a.id)}">${a.cover?`<img src="${E(a.cover)}" alt="" loading="lazy">`:'<i>💿</i>'}<span>${E(a.title)}</span><small class="muted">${a.year||''}</small></button>`).join('')}</div>`:''}
  else el.innerHTML='';
  qa('.malb',el).forEach(b=>b.onclick=()=>{const a=(d.albums||[]).find(x=>x.id===b.dataset.id);if(a)openSheet(a)})}
 catch(e){if(el.isConnected)el.innerHTML=''}}

/* ---------- import da altri siti (importa.js) ---------- */
function openImport(){const I=window.STASKYS_IMPORT;if(!I)return;
 I.open({box,openBox,close,mine:()=>mine,key,DB,errText,kind,
  done(){close();view='mia';qa('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='mia'));q('#cstat').hidden=false;render()}})}

/* ---------- controlli ---------- */
const syncMT=()=>{const el=q('#mtypes');if(el)el.hidden=kind!=='music';qa('#mtypes button').forEach(x=>x.classList.toggle('active',x.dataset.mt===mtype))};
qa('#ctabs button').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;qa('#ctabs button').forEach(x=>x.classList.toggle('active',x===b));q('#q').placeholder=phOf();syncMT();render()});
qa('#mtypes button').forEach(b=>b.onclick=()=>{mtype=b.dataset.mt;q('#q').placeholder=phOf();syncMT();render()});
qa('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;qa('[data-view]').forEach(x=>x.classList.toggle('active',x===b));q('#cstat').hidden=view!=='mia';render()});
qa('[data-st]').forEach(b=>b.onclick=()=>{stFilter=b.dataset.st;qa('[data-st]').forEach(x=>x.classList.toggle('active',x===b));render()});
q('#imp').onclick=openImport;
let t;q('#q').addEventListener('input',e=>{clearTimeout(t);t=setTimeout(()=>{term=e.target.value.trim();render()},350)});
const P=new URLSearchParams(location.search);if(P.get('tipo')&&A.KINDS[P.get('tipo')])kind=P.get('tipo');if(P.get('q')){term=P.get('q');q('#q').value=term}
qa('#ctabs button').forEach(x=>x.classList.toggle('active',x.dataset.kind===kind));q('#q').placeholder=phOf();
if(P.get('mt')&&MT[P.get('mt')])mtype=P.get('mt');syncMT();
if(A.DEMO){q('#torank').href='/classifica?demo=1';q('main').insertAdjacentHTML('afterbegin','<div class="demo-ribbon">DEMO · anteprima con dati finti salvati solo in questo browser</div>');
 if(!localStorage.demo_ratings)localStorage.demo_ratings=JSON.stringify({'anime:al154587':{kind:'anime',media_id:'al154587',title:"Frieren: Beyond Journey's End",cover:'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg',year:2023,rating:9.8,status:'visto',total_episodes:28,episodes:28,updated_at:'2026-11-20'},
  'anime:al151807':{kind:'anime',media_id:'al151807',title:'Solo Leveling',cover:'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx151807-it355ZgzquUd.png',year:2024,rating:6.5,status:'droppato',episodes:4,total_episodes:12,updated_at:'2026-11-18'}})}
stLabels();DB.load().then(render);document.addEventListener('staskys-auth',()=>DB.load().then(render));
if(P.get('importa')!=null)openImport();
})();
