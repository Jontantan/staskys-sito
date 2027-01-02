/* Staskys — Fase 2+3: Top 10, compatibilità, membri simili, classifica media voti, punti minigiochi, profili personalizzati.
   Funziona con i dati veri (Supabase) oppure con i dati DEMO (?demo=1), chiaramente segnati. */
(function(){
const A=window.STASKYS;
const MIN_VOTES=2; /* voti minimi perché un titolo entri in classifica */
const K=(r)=>r.kind+':'+r.media_id;
const has=r=>A.hasR(r);

/* ---------- dati DEMO (finti) ---------- */
const T={
 fr:['anime','al154587',"Frieren: Beyond Journey's End",2023,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg'],
 jjk:['anime','al113415','JUJUTSU KAISEN',2020,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx113415-LHBAeoZDIsnF.jpg'],
 csm:['anime','al127230','Chainsaw Man',2022,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx127230-DdP4vAdssLoz.png'],
 spy:['anime','al140960','SPY x FAMILY',2022,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx140960-Kb6R5nYQfjmP.jpg'],
 op:['anime','al21','ONE PIECE',1999,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx21-ELSYx3yMPcKM.jpg'],
 aot:['anime','al16498','Attack on Titan',2013,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498-buvcRTBx4NSm.jpg'],
 ds:['anime','al101922','Demon Slayer: Kimetsu no Yaiba',2019,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx101922-WBsBl0ClmgYL.jpg'],
 sl:['anime','al151807','Solo Leveling',2024,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx151807-it355ZgzquUd.png'],
 nar:['anime','al20','Naruto',2002,'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx20-dE6UHbFFg1A5.jpg'],
 mc:['game','rg22509','Minecraft',2009,'https://media.rawg.io/media/crop/600/400/games/b4e/b4e4c73d5aa4ec66bbf75375c4847a2b.jpg'],
 er:['game','rg326243','Elden Ring',2022,'https://media.rawg.io/media/crop/600/400/games/b29/b294fdd866dcdb643e7bab370a552855.jpg'],
 rl:['game','rg3272','Rocket League',2015,'https://media.rawg.io/media/crop/600/400/games/8cc/8cce7c0e99dcc43d66c8efd42f9d03e3.jpg'],
 hk:['game','rg292844','Hollow Knight: Silksong',2025,'https://media.rawg.io/media/crop/600/400/games/27c/27cd8b7dead05a870f8a514a9a1915ad.jpg'],
 val:['game','rg415171','Valorant',2020,'https://media.rawg.io/media/crop/600/400/games/b11/b11127b9ee3c3701bd15b9af3286d20e.jpg'],
 fn:['game','rg28131','Fortnite',2017,'https://media.rawg.io/media/crop/600/400/games/d97/d97f663b752a6484df105993f17abb49.jpg'],
 zelda:['game','rg22511','The Legend of Zelda: Breath of the Wild',2017,'https://media.rawg.io/media/crop/600/400/games/cc1/cc196a5ad763955d6532cdba236f730c.jpg'],
 hades:['game','rg274755','Hades',2020,'https://media.rawg.io/media/crop/600/400/games/1f4/1f47a270b8f241e4676b14d39ec620f7.jpg'],
 dune:['movie','tm693134','Dune - Parte due',2024,'https://image.tmdb.org/t/p/w342/nhdQxDCI64rMgypYZpsF7UvbdJA.jpg'],
 inter:['movie','tm157336','Interstellar',2014,'https://image.tmdb.org/t/p/w342/bMKiLh0mES4Uiococ240lbbTGXQ.jpg'],
 yn:['movie','tm372058','Your Name.',2016,'https://image.tmdb.org/t/p/w342/uyOd5E0dNTp2AJAJWv0V3asf31u.jpg'],
 opp:['movie','tm872585','Oppenheimer',2023,'https://image.tmdb.org/t/p/w342/fRtaxfyynWMJI6DhejyA6JOzVTB.jpg'],
 spirit:['movie','tm129','La città incantata',2001,'https://image.tmdb.org/t/p/w342/3PV6lq9BNmoyyDXr5tdNeeESEMn.jpg'],
 para:['movie','tm496243','Parasite',2019,'https://image.tmdb.org/t/p/w342/mMM8kcfspicib7AmPTvf97Rarwn.jpg'],
 incep:['movie','tm27205','Inception',2010,'https://image.tmdb.org/t/p/w342/5QHWgqaBxZI1eM5e3YhyKzY5o3z.jpg'],
 bb:['tv','tv1396','Breaking Bad',2008,'https://image.tmdb.org/t/p/w342/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg',62],
 st:['tv','tv66732','Stranger Things',2016,'https://image.tmdb.org/t/p/w342/uOOtwVbSr4QDjAGIifLDwpb2Pdl.jpg',42],
 arc:['tv','tv94605','Arcane',2021,'https://image.tmdb.org/t/p/w342/87C0wecB8bHb1PsrKBI4kJiEkgV.jpg',18],
 tlou:['tv','tv100088','The Last of Us',2023,'https://image.tmdb.org/t/p/w342/6WlffOd3bszyndGgsKGcUL6k28n.jpg',16],
 sq:['tv','tv93405','Squid Game',2021,'https://image.tmdb.org/t/p/w342/nW5rupC5zMeAGgGBYXkr8JL8Xq7.jpg',22],
 bear:['tv','tv136315','The Bear',2022,'https://image.tmdb.org/t/p/w342/eKfVzzEazSIjJMrw9ADa2x8ksLz.jpg',46],
 wed:['tv','tv119051','Mercoledì',2022,'https://image.tmdb.org/t/p/w342/sci4aAuTCWQsIs2uo7LoZVtMdD0.jpg',16],
 /* musica (demo): copertine iTunes */
 dpd:['music','ita697194953','Discovery',2001,'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/fd/4a/77/fd4a77db-0ebc-d043-41a2-f32fa1bb0fb4/dj.qrikkdwj.jpg/600x600bb.jpg'],
 ram:['music','ita617154241','Random Access Memories',2013,'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/e8/43/5f/e8435ffa-b6b9-b171-40ab-4ff3959ab661/886443919266.jpg/600x600bb.jpg'],
 ahrs:['music','ita1499385848','After Hours',2020,'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/2b/b9/fe/2bb9fef5-d7f3-8345-25a9-db0e79fde4e4/20UMGIM11048.rgb.jpg/600x600bb.jpg'],
 sbt:['music','itt1440870375','Starboy (feat. Daft Punk)',2016,'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/b5/92/bb/b592bb72-52e3-e756-9b26-9f56d08f47ab/16UMGIM67864.rgb.jpg/600x600bb.jpg'],
 tf:['music','itr123456789','Toby Fox',null,null],
 dpk:['music','itr123000001','Daft Punk',null,null]};
const EPS={fr:28,jjk:24,csm:12,spy:25,op:1100,aot:25,ds:26,sl:12,nar:220};
/* voto (numero, anche decimale), 'c' = in corso, 'd' = droppato, 'v' = voglio vederlo; "9c" = voto 9 e in corso */
const U={
 demo:['Membro demo',2,'fr9.8 aot9.2 jjk8.7 csm8 spy7c op:v sl6.5d ds6 mc9 er10 zelda9c rl8 hades8.5 val5 hk:v dune9 inter10 yn9 spirit9.6 para8 incep9 opp:v bb9.7 arc9.4 st7.5c sq6d tlou:v dpd9.5 ram10 ahrs8.6 sbt9 tf10 dpk9'],
 aki:['Demo Aki',1,'fr10 jjk9 csm9 aot10 ds6 sl6 op8 er10 zelda10 hades9 mc8 inter10 yn9 spirit9 incep9 dune8 bb10 arc9 st8'],
 rin:['Demo Rin',3,'fr9 jjk7 csm6 spy8 aot8 nar7 mc7 rl9 val7 er8 dune8 inter8 yn10 para9 spirit8 arc8.5 tlou9 wed7'],
 kai:['Demo Kai',4,'fr6 jjk10 csm10 ds9 sl10 nar9 val10 fn9 rl8 er7 dune10 opp9 incep10 inter7 sq9 st9 bear6'],
 yuki:['Demo Yuki',5,'fr4 jjk5 spy10 ds10 sl3 aot5 fn10 mc5 val9 yn6 spirit7 para4 incep5 dune5 wed10 st6'],
 sora:['Demo Sora',0,'aot10 op10 nar10 csm5 fr9 hk9 hades10 zelda8 er9 para10 opp8 spirit9 inter9 bb9.5 bear9 tlou8.5']};
const DEMO_TOP={anime:['fr','aot','jjk','csm','spy','sl','ds']}; /* top 10 personalizzata del profilo demo */
function demoRows(){const rows=[];let t=0;
 for(const [id,[name,av,list]] of Object.entries(U))list.split(' ').forEach(tok=>{const m=tok.match(/^([a-z]+):?(\d+(?:\.\d)?)?([cvd])?$/);const [kind,media_id,title,year,cover,teps]=T[m[1]];
  const rating=m[2]?+m[2]:null,status=m[3]==='c'?'in_corso':m[3]==='v'?'voglio':m[3]==='d'?'droppato':'visto';
  const tot=teps||EPS[m[1]]||null,episodes=(status==='in_corso'||status==='droppato')&&tot?Math.max(1,Math.round(tot*(status==='droppato'?.3:.6))):null;
  rows.push({discord_id:'demo-'+id,username:name,avatar_url:`https://cdn.discordapp.com/embed/avatars/${av}.png`,kind,media_id,title,year,cover,rating,status,episodes,total_episodes:tot,updated_at:new Date(Date.UTC(2026,(t%11),1+(t++%25))).toISOString(),top_pos:null})});
 let saved=null;try{saved=JSON.parse(localStorage.demo_top10||'null')}catch(e){}
 const top=saved||Object.fromEntries(Object.entries(DEMO_TOP).map(([k,ids])=>[k,ids.map(x=>T[x][1])]));
 rows.filter(r=>r.discord_id==='demo-demo').forEach(r=>{const key=isMusicArtist(r)?'music_artists':r.kind;let i=(top[key]||[]).indexOf(r.media_id);if(i<0&&isMusicArtist(r))i=(top.music||[]).indexOf(r.media_id);r.top_pos=i>=0?i+1:null});
 return rows}

/* ---------- caricamento ---------- */
/* Supabase dà al massimo 1000 righe per richiesta: si chiede a pagine finché non finiscono */
/* par = quante pagine chiedere insieme (per le tabelle grandi: meno attese in fila) */
async function paged(make,page=1000,max=50000,par=1){let out=[];for(let o=0;o<max;o+=page*par){const R=await Promise.all(Array.from({length:par},(_,i)=>make().range(o+i*page,o+(i+1)*page-1))),bad=R.find(r=>r.error);if(bad)return o?{data:out}:bad;R.forEach(r=>{out=out.concat(r.data||[])});if(R.some(r=>!r.data||r.data.length<page))break}return{data:out}}
/* nomi e avatar dei votanti: UNA riga per persona dalla vista rating_people (FIX-06a).
   Prima si scaricava l'intera tabella dei voti (4.000+ righe, ~2 MB) solo per questo. Se la vista non c'è ancora
   si usa una sola richiesta limitata (le 1000 righe più recenti) invece di tutta la tabella. */
async function peopleRows(){
 const c='discord_id,username,avatar_url,updated_at';
 try{let r=await A.sb.from('rating_people').select(c).order('updated_at',{ascending:false}).limit(5000);
  if(r.error)r=await A.sb.from('media_ratings').select(c).order('updated_at',{ascending:false}).limit(1000);
  return r.error?{data:[]}:r}catch(e){return{data:[]}}}
let cache=null;
async function loadAll(){if(cache)return cache;
 if(A.DEMO)return cache=regAv(demoRows());
 if(!A.sb)return cache=[];
 const cols='discord_id,user_id,username,avatar_url,kind,media_id,title,cover,year,rating,status,updated_at';
 const get=c=>paged(()=>A.sb.from('media_ratings').select(c).order('id'),1000,50000,5);
 let r=await get(cols+',top_pos,episodes,total_episodes');
 if(r.error)r=await get(cols+',top_pos'); /* prima di fase3 */
 if(r.error)r=await get(cols); /* prima di fase2-top10.sql */
 return cache=regAv((r.data||[]).map(x=>({...x,rating:x.rating==null?null:+x.rating})))}
/* avatar dai voti del catalogo: il più recente per primo (vedi STASKYS.avList) */
function regAv(rows){rows.slice().sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||''))).forEach(r=>A.addAv(r.discord_id,r.avatar_url,2));return rows}
/* nome più recente salvato nei voti di un membro */
function lastName(L){let b=null;L.forEach(r=>{if(r.username&&(!b||String(r.updated_at||'')>String(b.updated_at||'')))b=r});return b?b.username:''}
function reset(){cache=null}

/* ---------- Top 10 ---------- */
/* ordine scelto dall'utente (top_pos), poi completata coi voti più alti.
   Musica è divisa in due classifiche: 'music' = album (ita…) e brani (itt…);
   'music_artists' = artisti (itr…). I voti restano tutti in kind=music. */
const musicPrefix=id=>String(id||'').slice(0,3).toLowerCase();
const isMusicArtist=r=>r.kind==='music'&&musicPrefix(r.media_id)==='itr';
const top10Scope=kind=>kind==='music_artists'?(r=>isMusicArtist(r)):kind==='music'?(r=>r.kind==='music'&&!isMusicArtist(r)):(r=>r.kind===kind);
function musicKindOf(id){const p=musicPrefix(id);return p==='itt'?'song':p==='itr'?'artist':'album'}
/* La Top 10 'music' può contenere album (ita…) e brani (itt…). Il titolo segue i titoli veri: di solito sono album. */
function topLabel(slot,list){
 if(slot==='music_artists')return'Artisti';
 if(slot==='music'){
  const kinds=new Set();
  (list||[]).forEach(r=>{const k=musicKindOf(r&&r.media_id);if(k==='song'||k==='album')kinds.add(k)});
  /* Sezione nata per gli album (ricerca catalogo predefinita). Solo se è tutta brani si chiama Brani. */
  if(kinds.size===1&&kinds.has('song'))return'Brani';
  return'Album'}
 return ((window.STASKYS.KINDS||{})[slot]||{}).t||slot}
const top10f=(r,k,meta)=>top10(r,k,meta);
function artistPinsFromMeta(meta){const v=meta&&meta.top10_music_artists;return Array.isArray(v)?v:null}
function top10(rows,kind,meta){const L=rows.filter(top10Scope(kind));
 if(kind==='music_artists'){const pins=artistPinsFromMeta(meta);
  if(pins){if(!pins.length){const rest=L.filter(has).sort((a,b)=>b.rating-a.rating||String(b.updated_at).localeCompare(a.updated_at));return{list:rest.slice(0,10),custom:false}}
   const byId=Object.fromEntries(L.map(r=>[r.media_id,r]));return{list:pins.map(id=>byId[id]).filter(Boolean).slice(0,10),custom:true}}}
 const pinned=L.filter(r=>r.top_pos).sort((a,b)=>a.top_pos-b.top_pos);
 const custom=pinned.length>0;
 const rest=custom?[]:L.filter(has).sort((a,b)=>b.rating-a.rating||String(b.updated_at).localeCompare(a.updated_at));
 return{list:(custom?pinned:rest).slice(0,10),custom}}
const legacyTop10Err=e=>/PGRST202|42883|Categoria non valida|Could not find the function|schema cache/i.test(String(e&&(e.message||e.code)||''));
async function saveArtistTopMeta(ids){const err=await saveMeta({top10_music_artists:ids});reset();return err}
/* Prima dello SQL MUSICA-03, set_top10('music') azzera anche la posizione degli artisti: li copiamo in meta. */
async function stashArtistsBeforeMusicSave(){try{const did=A.user?A.profile(A.user).discord:'';if(!did)return;
  const P=await loadProfiles(),pf=P.get(did)||{},meta=pf.meta&&typeof pf.meta==='object'?pf.meta:{};
  if(Array.isArray(meta.top10_music_artists))return;
  const ids=(cache||[]).filter(r=>String(r.discord_id)===String(did)&&isMusicArtist(r)&&r.top_pos).sort((a,b)=>a.top_pos-b.top_pos).map(r=>r.media_id);
  if(ids.length)await saveMeta({top10_music_artists:ids})}catch(e){}}
async function saveTop10(kind,ids){
 ids=Array.isArray(ids)?ids.slice():[];
 if(kind==='music')ids=ids.filter(id=>musicPrefix(id)!=='itr');
 else if(kind==='music_artists')ids=ids.filter(id=>musicPrefix(id)==='itr');
 if(A.DEMO){let s={};try{s=JSON.parse(localStorage.demo_top10||'null')||Object.fromEntries(Object.entries(DEMO_TOP).map(([k,v])=>[k,v.map(x=>T[x][1])]))}catch(e){}s[kind]=ids;localStorage.demo_top10=JSON.stringify(s);reset();return null}
 if(kind==='music_artists'){const r=await Promise.resolve(A.sb.rpc('set_top10',{p_kind:'music_artists',p_ids:ids})).catch(e=>({error:e}));
  if(!r.error){await saveMeta({top10_music_artists:null}).catch(()=>{});reset();return null}
  if(legacyTop10Err(r.error))return saveArtistTopMeta(ids);reset();return r.error}
 if(kind==='music')await stashArtistsBeforeMusicSave();
 const {error}=await A.sb.rpc('set_top10',{p_kind:kind,p_ids:ids});reset();return error}

/* ---------- compatibilità (patch 2.2) ---------- */
/* Titoli votati da entrambi. Conta soprattutto COME votate:
   1) vicinanza (60%): per ogni titolo 1 − differenza/4 (2 punti di distacco = metà, 4 o più = zero), in media;
   2) gusti (40%): correlazione tra i vostri voti (alzate e abbassate il voto sugli stessi titoli?).
      r ≤ −0,2 → 0, r ≥ 0,8 → 1. Serve almeno 3 titoli e voti non tutti uguali, altrimenti conta solo la vicinanza.
   3) fiducia: con pochi titoli il risultato è avvicinato al 50% (k=3), più un piccolo bonus fino a +3 se ne avete tanti in comune. */
const CMP={W:4,WC:.4,K:3};
function compare(aRows,bRows){const B=new Map(bRows.filter(has).map(r=>[K(r),r]));
 const shared=aRows.filter(r=>has(r)&&B.has(K(r))).map(r=>{const o=B.get(K(r));return{kind:r.kind,media_id:r.media_id,title:r.title,cover:r.cover,a:+r.rating,b:+o.rating,d:Math.abs(r.rating-o.rating)}});
 const n=shared.length;if(!n)return{n:0,pct:null,shared,agree:[],differ:[]};
 const close=shared.reduce((s,x)=>s+Math.max(0,1-x.d/CMP.W),0)/n;let score=close,corr=null;
 if(n>=3){const ma=shared.reduce((s,x)=>s+x.a,0)/n,mb=shared.reduce((s,x)=>s+x.b,0)/n;let sab=0,saa=0,sbb=0;
  shared.forEach(x=>{sab+=(x.a-ma)*(x.b-mb);saa+=(x.a-ma)**2;sbb+=(x.b-mb)**2});
  if(saa>0&&sbb>0){corr=sab/Math.sqrt(saa*sbb);score=(1-CMP.WC)*close+CMP.WC*Math.min(1,Math.max(0,corr+.2))}}
 const pct=Math.min(100,Math.round((100*score*n+50*CMP.K)/(n+CMP.K)+Math.min(3,n/10)));
 const agree=shared.slice().sort((x,y)=>x.d-y.d||(y.a+y.b)-(x.a+x.b)).filter(x=>x.d<=1).slice(0,5);
 const differ=shared.slice().sort((x,y)=>y.d-x.d||(y.a+y.b)-(x.a+x.b)).filter(x=>x.d>=3).slice(0,5);
 return{n,pct,close,corr,shared,agree,differ}}
function label(p){return p>=85?['soulmate','Soulmate']:p>=75?['great','Great match']:p>=65?['good','Good match']:null}
function byUser(rows){const m=new Map();rows.forEach(r=>{const id=String(r.discord_id||'');if(!id)return;if(!m.has(id))m.set(id,[]);m.get(id).push(r)});return m}
/* membri più compatibili con did (servono almeno 3 titoli in comune; l'etichetta solo da 65%) */
function similar(rows,did,max=5){const M=byUser(rows),mine=M.get(did)||[];const out=[];
 M.forEach((L,id)=>{if(id===did)return;const c=compare(mine,L);if(c.n>=3)out.push({did:id,name:A.nameOf(id,lastName(L)),avatar:A.avList(id)[0],...c,label:label(c.pct)})});
 return out.sort((a,b)=>b.pct-a.pct||b.n-a.n).slice(0,max)}

/* ---------- classifica per media voti (PONDERATA, patch 2.2) ---------- */
/* Media ponderata "alla IMDb": punteggio = v/(v+m)·R + m/(v+m)·C
   R = media del titolo, v = numero di voti, C = media di TUTTI i voti della categoria, m = WEIGHT_M.
   Con pochi voti il punteggio resta vicino alla media generale; più voti ha, più conta la sua media vera.
   Così due 10 non battono un 9,8 con 6 voti. Sul sito si mostra comunque la media vera. */
const WEIGHT_M=5;
function weigh(list,C,min=MIN_VOTES){if(C==null){const v=list.reduce((s,o)=>s+o.votes,0);C=v?list.reduce((s,o)=>s+o.avg_rating*o.votes,0)/v:0}
 return list.filter(o=>o.votes>=min).map(o=>({...o,C,score:(o.votes/(o.votes+WEIGHT_M))*o.avg_rating+(WEIGHT_M/(o.votes+WEIGHT_M))*C}))
  .sort((a,b)=>b.score-a.score||b.votes-a.votes||b.avg_rating-a.avg_rating||String(a.title).localeCompare(String(b.title)))}
function ranking(rows,kind,min=MIN_VOTES){const m=new Map();rows.filter(r=>r.kind===kind&&has(r)).forEach(r=>{const k=K(r);const o=m.get(k)||{kind:r.kind,media_id:r.media_id,title:r.title,cover:r.cover,year:r.year,sum:0,votes:0};o.sum+=+r.rating;o.votes++;m.set(k,o)});
 const all=[...m.values()],v=all.reduce((s,o)=>s+o.votes,0),C=v?all.reduce((s,o)=>s+o.sum,0)/v:0;
 return weigh(all.map(o=>({...o,avg_rating:Math.round(o.sum/o.votes*10)/10})),C,min)}
async function loadRanking(kind){
 if(A.DEMO)return ranking(await loadAll(),kind);
 if(!A.sb)return[];
 /* tutti i titoli votati della categoria (anche con 1 voto, servono per la media generale C), ordinati qui */
 const {data,error}=await paged(()=>A.sb.from('media_avg').select('kind,media_id,title,cover,year,avg_rating,votes').eq('kind',kind).order('media_id'));
 return error?ranking(await loadAll(),kind):weigh((data||[]).map(r=>({...r,avg_rating:+r.avg_rating,votes:+r.votes})))}


/* ---------- minigiochi: record, posizioni, streak e PUNTI ---------- */
/* PUNTI (provvisorio): 10 per ogni minigioco giocato, +50/+30/+20 per 1°/2°/3° posto, +5 se sei in top 10, +5 per ogni giorno di streak */
const ASC=new Set(['reaction','mines','wordle']); /* giochi dove vince il punteggio più basso */
const GAME_NAMES={snake:'Snake',reaction:'Riflessi',flappy:'Flappy',tetris:'Tetris',dino:'Dino runner',quiz:'Quiz anime',wordle:'Wordle',2048:'2048',breakout:'Breakout',stack:'Stack',suika:'Suika',mines:'Prato fiorito',typing:'Battitura',hol:'Higher or Lower'};
/* UPDATE 4: Wordle (4.2: anche Higher or Lower) non danno punti né primi posti/podi. Clicker veloce è stato tolto dal sito: i record restano nel database, non si vedono più. */
const HIDDEN_GAMES=new Set(['clicker']);
const NO_POINTS=new Set(['wordle','clicker','hol']);
const counts=r=>!NO_POINTS.has(r.game)&&!HIDDEN_GAMES.has(r.game);
function chessPoints(c){return c?Object.values(c).reduce((s,r)=>s+10+(r.rank===1?50:r.rank===2?30:r.rank===3?20:r.rank<=10?5:0),0):0}
function points(rec,streak){return rec.filter(counts).reduce((s,r)=>s+10+(r.rank===1?50:r.rank===2?30:r.rank===3?20:r.rank<=10?5:0),0)+(streak||0)*5}
function demoGames(){/* partite finte, solo per la DEMO */
 const P=[['demo-demo','Membro demo',2,{snake:41,wordle:3,tetris:2210,flappy:27,2048:1388},7,12],['demo-aki','Demo Aki',1,{snake:55,tetris:3100,quiz:9,typing:88,suika:2400,stack:31},12,20],['demo-rin','Demo Rin',3,{wordle:2,reaction:212,mines:48,flappy:19},3,5],
  ['demo-kai','Demo Kai',4,{snake:38,flappy:44,dino:1810,breakout:930,2048:2048,tetris:1500},21,30],['demo-yuki','Demo Yuki',5,{quiz:10,reaction:188,typing:102},0,4],['demo-sora','Demo Sora',0,{dino:2400,stack:40,suika:3300,mines:61},5,9],
  ['demo-x1','Neko',1,{snake:22,tetris:900},1,2],['demo-x2','Hiro',3,{flappy:12,wordle:4,dino:700},0,3],['demo-x3','Mika',5,{breakout:400},2,6]];
 const lb=[],st=[];P.forEach(([did,name,av,games,streak,best])=>{Object.entries(games).forEach(([game,score])=>lb.push({game,user_id:did,discord_id:did,username:name,avatar_url:`https://cdn.discordapp.com/embed/avatars/${av}.png`,score}));st.push({user_id:did,streak,best,last_day:new Date().toISOString().slice(0,10),username:name,avatar_url:`https://cdn.discordapp.com/embed/avatars/${av}.png`})});
 return{lb,st}}
let gcache=null;
async function loadGames(){if(gcache)return gcache;
 let lb=[],st=[],chess=[],reigns=[];const rname={};
 if(A.DEMO)({lb,st}=demoGames());
 else if(A.sb){const opt=q=>q.then(r=>r&&!r.error?r.data||[]:[],()=>[]);
  /* UPDATE 5: Elo scacchi (conta come due minigiochi: dal vivo e per corrispondenza) e regni del Re di Staskys */
  const cp=Promise.all([opt(A.sb.from('chess_ratings').select('discord_id,mode,elo,games').gte('games',5).limit(5000)),opt(A.sb.from('king_reigns').select('discord_id,started_at,ended_at').order('started_at',{ascending:false}).limit(2000))]).then(([c,k])=>{chess=c;reigns=k});
  if(A.user&&Math.random()<.34)A.sb.rpc('king_tick').then(()=>{},()=>{});
  const [,a,b]=await Promise.all([cp,paged(()=>A.sb.from('leaderboard').select('game,user_id,discord_id,username,avatar_url,score').order('game').order('user_id')),paged(()=>A.sb.from('streaks').select('user_id,streak,last_day,avatar_url').order('user_id')),A.loadMembers(),
   /* avatar e nomi più recenti dai voti del catalogo (se non già caricati) */
   cache?null:peopleRows().then(r=>{(r.data||[]).forEach(x=>{A.addAv(x.discord_id,x.avatar_url,2);const d=String(x.discord_id||'');if(d&&x.username&&!rname[d])rname[d]=x.username})},()=>{})]);
  lb=a.data||[];st=b.data||[];if(cache)byUser(cache).forEach((L,d)=>rname[d]=lastName(L))}
 const byGame={};lb.forEach(r=>{if(HIDDEN_GAMES.has(r.game))return;(byGame[r.game]=byGame[r.game]||[]).push(r)});
 Object.entries(byGame).forEach(([g,L])=>L.sort((x,y)=>ASC.has(g)?x.score-y.score:y.score-x.score).forEach((r,i)=>r.rank=i+1));
 const users=new Map(),uid2did={};
 lb.forEach(r=>{if(HIDDEN_GAMES.has(r.game))return;const did=String(r.discord_id||'');if(!did)return;uid2did[r.user_id]=did;const u=users.get(did)||{did,uid:r.user_id,name:r.username,avatar:r.avatar_url,rec:[],streak:0,bestStreak:0};u.rec.push({game:r.game,score:r.score,rank:r.rank});users.set(did,u)});
 st.forEach(r=>{const did=uid2did[r.user_id];if(!did)return;const u=users.get(did);const d=(Date.now()-new Date(r.last_day+'T00:00:00'))/864e5;u.streak=d<2?(r.streak||0):0;u.bestStreak=Math.max(u.streak,+(r.best||r.best_streak||r.max_streak||0)||0,r.streak||0)});
 /* streak (prio 3) e punteggi (prio 4): indirizzi salvati quando si è giocato, possono essere vecchi */
 st.forEach(r=>A.addAv(uid2did[r.user_id],r.avatar_url,3));lb.forEach(r=>A.addAv(r.discord_id,r.avatar_url,4));
 users.forEach(u=>{u.name=A.nameOf(u.did,rname[u.did]||u.name);u.avatar=A.avList(u.did)[0]});
 /* scacchi: classifica Elo per modalità (solo chi ha finito le 5 partite di piazzamento), stessi punti di un minigioco */
 ['live','corr'].forEach(m=>{const L=chess.filter(r=>r.mode===m).sort((x,y)=>y.elo-x.elo||(y.games||0)-(x.games||0)||String(x.discord_id).localeCompare(String(y.discord_id)));
  L.forEach((r,i)=>{const did=String(r.discord_id||'');if(!did)return;let u=users.get(did);if(!u){u={did,uid:null,name:'',avatar:'',rec:[],streak:0,bestStreak:0};users.set(did,u)}
   u.chess=u.chess||{};u.chess[m]={elo:r.elo,rank:i+1,games:r.games}})});
 /* Re di Staskys: ore del regno più lungo da primo in classifica generale (tenute dal server) */
 const now=Date.now(),king=reigns.find(r=>!r.ended_at)||null;
 reigns.forEach(r=>{const u=users.get(String(r.discord_id));if(!u)return;const h=((r.ended_at?new Date(r.ended_at):now)-new Date(r.started_at))/36e5;u.kingHours=Math.max(u.kingHours||0,h);if(!r.ended_at)u.kingSince=r.started_at});
 users.forEach(u=>{if(!u.name)u.name=A.nameOf(u.did,'');if(!u.avatar)u.avatar=A.avList(u.did)[0]});
 users.forEach(u=>{u.rec.sort((a,b)=>a.rank-b.rank);u.points=points(u.rec,u.streak)+chessPoints(u.chess);u.firsts=u.rec.filter(r=>counts(r)&&r.rank===1).length;u.podiums=u.rec.filter(r=>counts(r)&&r.rank<=3).length;u.best=Object.fromEntries(u.rec.map(r=>[r.game,r.score]))});
 const ranked=[...users.values()].sort((a,b)=>b.points-a.points||b.firsts-a.firsts);ranked.forEach((u,i)=>u.pos=i+1);
 return gcache={users,ranked,byGame,king:king?{did:String(king.discord_id),since:king.started_at}:null}}

/* ---------- profilo personalizzato (bio, tema, decorazioni equipaggiate) ---------- */
const DEMO_PROFILES={'demo-demo':{bio:'Qui per gli anime, le serie e per battere tutti a Snake. Frieren > tutto.',theme:{banner:'galaxy'},equipped:{frame:'fr_neon',effect:'fx_rainbow',badges:['b_streak7','b_games5']}},
 'demo-aki':{bio:'Frieren è la risposta a tutto. Main Tetris.',theme:{accent:'#ff4d8d',bg:'grad',banner:'aurora',frame:'ring',font:'serif'},equipped:{frame:'fr_sakura',effect:'fx_glow',badges:['b_first','b_streak7']}},
 'demo-kai':{bio:'Shonen, Valorant e caffè.',theme:{accent:'#22d3ee',bg:'pattern',banner:'circuit',frame:'square',font:'pixel'},equipped:{frame:'fr_neon',effect:'fx_rainbow',badges:['b_first','b_points500','b_streak7']}},
 'demo-sora':{bio:'',theme:{accent:'#f59e0b',bg:'grad',banner:'sunset'},equipped:{badges:['b_first']}}};
let pcache=null;
async function loadProfiles(){if(pcache)return pcache;const m=new Map();
 if(A.DEMO){Object.entries(DEMO_PROFILES).forEach(([k,v])=>m.set(k,v));try{const me=JSON.parse(localStorage.demo_profile||'null');if(me)m.set('demo-demo',me)}catch(e){}return pcache=m}
 if(A.sb){const {data,error}=await A.sb.from('site_profiles').select('*').limit(5000);if(!error)(data||[]).forEach(r=>r.discord_id&&m.set(String(r.discord_id),r))}
 return pcache=m}
async function saveProfile(patch){const did=A.DEMO?'demo-demo':(A.user?A.profile(A.user).discord:'');const cur=(await loadProfiles()).get(did)||{};const row={bio:cur.bio||'',theme:cur.theme||{},equipped:cur.equipped||{},...patch};
 if(A.DEMO){const full={...cur,...row};localStorage.demo_profile=JSON.stringify(full);pcache.set(did,full);return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({bio:row.bio,theme:row.theme,equipped:row.equipped,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(!error)pcache.set(did,{...cur,...row});return error}

/* FIX-04: "Come ti vedono in classifica" (site_profiles.lb_look). Il server controlla forma, lunghezza e le cose che può verificare; la colonna esiste dopo FIX-04-classifica-look.sql */
async function saveLbLook(look){const did=A.DEMO?'demo-demo':(A.user?A.profile(A.user).discord:'');const cur=(await loadProfiles()).get(did)||{};
 if(A.DEMO){const full={...cur,lb_look:look};localStorage.demo_profile=JSON.stringify(full);pcache.set(did,full);return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({lb_look:look,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(!error)pcache.set(did,{...cur,lb_look:look});return error}

/* ---------- UPDATE 3: statistiche catalogo per i badge ---------- */
/* update 4: rated = titoli votati per categoria, low = voti sotto il 5, tens = voti da 10 */
function catStats(rows){const kind={},rated={};let voti=0,low=0,tens=0;rows.forEach(r=>{kind[r.kind]=(kind[r.kind]||0)+1;if(has(r)){voti++;rated[r.kind]=(rated[r.kind]||0)+1;if(+r.rating<5)low++;if(+r.rating>=10)tens++}});
 const top10=Object.keys(kind).filter(k=>top10f(rows,k).list.length>=10).length;return{voti,kind,rated,low,tens,cats:Object.keys(kind).length,top10}}

/* ---------- UPDATE 4: like ai passaporti, primo accesso, streak migliore, partite notturne, meta del profilo ---------- */
let xcache=null;
const DEMO_X={likes:{'demo-demo':['demo-aki','demo-kai','demo-rin','demo-x1','demo-x2','demo-x3','demo-sora','demo-yuki','demo-x4','demo-x5','demo-x6','demo-x7'],'demo-aki':['demo-kai','demo-rin'],'demo-kai':['demo-aki']},
 first:{'demo-demo':'2026-09-02','demo-aki':'2026-08-01','demo-kai':'2026-10-20','demo-rin':'2026-11-20'},best:{'demo-demo':9,'demo-kai':31},night:{'demo-kai':true}};
async function loadExtra(){if(xcache)return xcache;const likes=new Map(),first=new Map(),best=new Map(),night=new Map();let ok={likes:false};
 const addL=(t,l)=>{t=String(t);if(!likes.has(t))likes.set(t,new Set());likes.get(t).add(String(l))};
 if(A.DEMO){Object.entries(DEMO_X.likes).forEach(([t,L])=>L.forEach(l=>addL(t,l)));let mine=[];try{mine=JSON.parse(localStorage.demo_likes||'[]')}catch(e){}
  mine.forEach(t=>addL(t,'demo-demo'));Object.entries(DEMO_X.first).forEach(([k,v])=>first.set(k,v));Object.entries(DEMO_X.best).forEach(([k,v])=>best.set(k,v));Object.entries(DEMO_X.night).forEach(([k,v])=>night.set(k,v));ok.likes=true}
 else if(A.sb){const safe=p=>p.then(r=>r,()=>({error:true}));
  const [l,f,p]=await Promise.all([safe(paged(()=>A.sb.from('passport_likes').select('target_discord,liker_discord,user_id').order('target_discord').order('user_id'))),
   safe(paged(()=>A.sb.from('site_first_seen').select('discord_id,first_at').order('discord_id'))),safe(paged(()=>A.sb.from('player_stats').select('discord_id,best_streak,night').order('user_id')))]);
  if(!l.error){ok.likes=true;(l.data||[]).forEach(r=>addL(r.target_discord,r.liker_discord||r.user_id))}
  if(!f.error)(f.data||[]).forEach(r=>first.set(String(r.discord_id),r.first_at));
  if(!p.error)(p.data||[]).forEach(r=>{const d=String(r.discord_id||'');if(!d)return;best.set(d,Math.max(best.get(d)||0,+r.best_streak||0));if(r.night)night.set(d,true)})}
 return xcache={likes,first,best,night,ok}}
/* metti/togli like (uno per persona per passaporto) */
async function toggleLike(target,on){target=String(target);
 if(A.DEMO){let L=[];try{L=JSON.parse(localStorage.demo_likes||'[]')}catch(e){}L=L.filter(x=>x!==target);if(on)L.push(target);localStorage.demo_likes=JSON.stringify(L);xcache=null;return null}
 if(!A.sb||!A.user)return{message:'login'};
 const me=A.profile(A.user).discord;const r=on?await A.sb.from('passport_likes').insert({target_discord:target}):await A.sb.from('passport_likes').delete().eq('user_id',A.user.id).eq('target_discord',target);
 if(!r.error&&xcache){const s=xcache.likes.get(target)||new Set();on?s.add(me):(s.delete(me),s.delete(A.user.id));xcache.likes.set(target,s)}return r.error}
/* ha personalizzato il passaporto? (badge Stilista) */
function styled(pf){const t=pf&&pf.theme||{},e=pf&&pf.equipped||{};return!!(t.accent||(t.bg&&t.bg!=='grad')||(t.font&&t.font!=='inter')||(t.frame&&t.frame!=='round')||t.bp||e.frame||e.effect||e.bg||(Array.isArray(e.badges)&&e.badges.length))}
/* tutte le statistiche di un membro per badge e decorazioni */
function statsFor(did,games,rows,profiles,X,base){did=String(did);const g=games.users.get(did)||base||{rec:[],points:0,firsts:0,podiums:0,streak:0,bestStreak:0,best:{},pos:null};const pf=profiles.get(did)||{},meta=pf.meta&&typeof pf.meta==='object'?pf.meta:{};
 const likers=X.likes.get(did);return{...g,did,cat:catStats(rows||[]),bestStreak:Math.max(g.bestStreak||0,X.best.get(did)||0),night:!!X.night.get(did),likes:likers?likers.size:0,firstAt:X.first.get(did)||'',imported:!!meta.imported,styled:styled(pf)}}
async function saveMeta(patch){const did=A.DEMO?'demo-demo':(A.user?A.profile(A.user).discord:'');const P=await loadProfiles(),cur=P.get(did)||{};const meta={...(cur.meta&&typeof cur.meta==='object'?cur.meta:{}),...patch};
 Object.keys(meta).forEach(k=>meta[k]==null&&delete meta[k]);
 if(A.DEMO){const row={...cur,meta};localStorage.demo_profile=JSON.stringify(row);P.set(did,row);return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({meta,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(!error)P.set(did,{...cur,meta});return error}
/* ---------- UPDATE 3: copertine personalizzate (site_profiles.covers = {"kind:media_id": url}) ---------- */
const COVER_OK=/^https:\/\/(image\.tmdb\.org|s4\.anilist\.co|media\.rawg\.io|covers\.openlibrary\.org|is[0-9]-ssl\.mzstatic\.com|(cdn-images|e-cdns-images)\.dzcdn\.net|otxtpwojvuyxksrsfpdl\.supabase\.co\/storage\/v1\/object\/public\/covers\/)[^\s"'<>]{1,400}$/;
function cleanCovers(c){const o={};if(c&&typeof c==='object')Object.entries(c).slice(0,300).forEach(([k,v])=>{if(/^(anime|game|movie|tv|manga|book|music):[\w.-]{1,40}$/.test(k)&&COVER_OK.test(String(v||'')))o[k]=String(v)});return o}
async function saveCovers(map){const did=A.DEMO?'demo-demo':(A.user?A.profile(A.user).discord:'');const P=await loadProfiles(),cur=P.get(did)||{};map=cleanCovers(map);
 if(A.DEMO){const row={...cur,covers:map};localStorage.demo_profile=JSON.stringify(row);P.set(did,row);return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({covers:map,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(!error)P.set(did,{...cur,covers:map});return error}
let staffP=null;
function isStaff(){if(A.DEMO||!A.sb||!A.user)return Promise.resolve(false);return staffP||(staffP=A.sb.rpc('is_staff').then(r=>!r.error&&r.data===true,()=>false))}

/* ---------- cerca membri ---------- */
/* tutti i membri conosciuti (server + chi ha votato/giocato), con compatibilità rispetto a chi guarda */
async function members(all){const map=new Map();const add=(did,name,avatar)=>{did=String(did||'');if(!did)return;const o=map.get(did)||{did,name:'',avatar:''};o.name=o.name||A.clean(name||'');map.set(did,o)};
 if(!A.DEMO){const mem=await A.loadMembers();Object.entries(mem).forEach(([id,m])=>{if(m.in_server!==false&&m.nick)add(id,m.nick,m.avatar)})}
 all.forEach(r=>add(r.discord_id,r.username,r.avatar_url));
 const g=await loadGames();g.users.forEach(u=>add(u.did,u.name,u.avatar));
 map.forEach(o=>{o.avatar=A.avList(o.did)[0]});return[...map.values()]}
function searchMembers(list,all,viewer,term,max=8){const t=String(term||'').trim().toLowerCase();if(!t)return[];const M=byUser(all),mine=M.get(viewer)||[];
 return list.filter(m=>m.did!==viewer&&m.name.toLowerCase().includes(t)).map(m=>{const c=viewer?compare(mine,M.get(m.did)||[]):{n:0,pct:null};return{...m,n:c.n,pct:c.pct,starts:m.name.toLowerCase().startsWith(t)}})
  .sort((a,b)=>b.starts-a.starts||(b.n?1:0)-(a.n?1:0)||(b.pct||0)-(a.pct||0)||a.name.localeCompare(b.name)).slice(0,max)}


/* ---------- PATCH 4.2: ruoli speciali del sito, commenti sul profilo ---------- */
/* ruoli del sito (tabella site_roles, modificabile da Supabase); se la tabella non c'è ancora vale questa riserva */
const SITE_ROLES_DEF={'760448374196404236':{label:'Gestore sito',color:'#22d3ee',mod:true}};
let rolesP=null,modP=null;
function siteRoles(){if(A.DEMO)return Promise.resolve({'demo-demo':{label:'Gestore sito',color:'#22d3ee',mod:true}});
 if(!A.sb)return Promise.resolve(SITE_ROLES_DEF);
 return rolesP||(rolesP=Promise.resolve(A.sb.from('site_roles').select('discord_id,label,color,can_moderate')).then(r=>{if(r.error)return SITE_ROLES_DEF;const m={};
  (r.data||[]).forEach(x=>{m[String(x.discord_id)]={label:String(x.label||'').slice(0,30),color:/^#[0-9a-f]{6}$/i.test(x.color||'')?x.color:'',mod:!!x.can_moderate}});return m},()=>SITE_ROLES_DEF))}
function canModerate(){if(A.DEMO)return Promise.resolve(true);if(!A.sb||!A.user)return Promise.resolve(false);
 return modP||(modP=Promise.resolve(A.sb.rpc('can_moderate')).then(r=>{if(!r.error)return r.data===true;return siteRoles().then(m=>!!(m[A.profile(A.user).discord]||{}).mod)},()=>false))}
const DEMO_COMMENTS=[{id:-1,target_discord:'demo-demo',author_discord:'demo-aki',body:'Il passaporto più bello del server, la cornice neon spacca 🔥',created_at:new Date(Date.now()-36e5*3).toISOString()},
 {id:-2,target_discord:'demo-demo',author_discord:'demo-kai',body:'Frieren al primo posto, rispetto. Ci sfidiamo a Snake?',created_at:new Date(Date.now()-864e5*2).toISOString()}];
const demoC=()=>{let L=null;try{L=JSON.parse(localStorage.demo_comments||'null')}catch(e){}return Array.isArray(L)?L:DEMO_COMMENTS.slice()};
async function loadComments(did){did=String(did);
 if(A.DEMO)return{ok:true,list:demoC().filter(c=>c.target_discord===did)};
 if(!A.sb)return{ok:false,list:[]};
 const {data,error}=await A.sb.from('profile_comments').select('id,target_discord,author_discord,body,created_at').eq('target_discord',did).order('created_at',{ascending:false}).limit(100);
 return{ok:!error,list:data||[]}}
async function addComment(did,body){body=String(body||'').replace(/\s+/g,' ').trim().slice(0,300);if(!body)return{error:{message:'Scrivi qualcosa prima di pubblicare.'}};
 if(A.DEMO){const L=demoC();const c={id:Date.now(),target_discord:String(did),author_discord:'demo-demo',body,created_at:new Date().toISOString()};L.unshift(c);localStorage.demo_comments=JSON.stringify(L);return{data:c}}
 if(!A.sb||!A.user)return{error:{message:'login'}};
 const r=await A.sb.from('profile_comments').insert({target_discord:String(did),body}).select('id,target_discord,author_discord,body,created_at').single();return{data:r.data,error:r.error}}
async function deleteComment(id){
 if(A.DEMO){localStorage.demo_comments=JSON.stringify(demoC().filter(c=>c.id!==id));return null}
 if(!A.sb||!A.user)return{message:'login'};
 const r=await A.sb.from('profile_comments').delete().eq('id',id).select('id');if(r.error)return r.error;return(r.data||[]).length?null:{message:'Non puoi cancellare questo commento.'}}
async function setCommentsOff(off){const did=A.DEMO?'demo-demo':(A.user?A.profile(A.user).discord:'');
 if(A.DEMO){const P=await loadProfiles(),cur=P.get(did)||{};const full={...cur,comments_off:!!off};localStorage.demo_profile=JSON.stringify(full);P.set(did,full);return null}
 if(!A.sb||!A.user)return{message:'login'};
 const {error}=await A.sb.from('site_profiles').upsert({comments_off:!!off},{onConflict:'user_id'});
 if(!error&&pcache){const cur=pcache.get(did)||{};pcache.set(did,{...cur,comments_off:!!off})}return error}
window.STASKYS_SOCIAL={MIN_VOTES,WEIGHT_M,loadAll,reset:()=>{cache=null;pcache=null;staffP=null;xcache=null;gcache=null;rolesP=null;modP=null},top10,top10Scope,isMusicArtist,musicKindOf,topLabel,saveTop10,compare,label,similar,byUser,ranking,loadRanking,DEMO_ME:'demo-demo',
 ASC,GAME_NAMES,points,chessPoints,loadGames,loadProfiles,saveProfile,saveLbLook,members,searchMembers,catStats,cleanCovers,saveCovers,isStaff,COVER_OK,NO_POINTS,HIDDEN_GAMES,loadExtra,toggleLike,statsFor,saveMeta,styled,siteRoles,canModerate,loadComments,addComment,deleteComment,setCommentsOff};
})();
