/* Staskys — UPDATE 5: SCACCHI
   Partite dal vivo (voto del tempo 10 · 10|4 · 15 · 15|4, testa o croce) e per corrispondenza (3 giorni per mossa).
   Le regole le controlla il SERVER (Supabase, update5.sql): qui chess.js serve solo per mostrare mosse e frecce.
   Ranked = ELO (5 partite di calibrazione), amichevoli = niente ELO, spareggio a minigioco se non siete d'accordo sul tempo. */
import {Chess} from './assets/vendor/chess/chess.mjs';
const A=window.STASKYS,PZ=window.STASKYS_PEZZI,SND=window.STASKYS_CSND,E=A.E,q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const root=q('#chess'),P=new URLSearchParams(location.search);
const TCS=[['10+0','10 min','Classica veloce'],['10+4','10 | 4','10 minuti, +4 s a mossa'],['15+0','15 min','Più calma'],['15+4','15 | 4','15 minuti, +4 s a mossa']];
const TB_GAMES={snake:['Snake','Chi muore per primo perde','🐍'],reaction:['Riflessi','Chi ha i riflessi più lenti perde','⚡'],flappy:['Flappy','Chi muore per primo perde','🐤'],
 quiz:['Quiz anime','5 domande: chi fa meno punti perde','🎌'],stack:['Stack','Chi crolla per primo perde','🧱'],typing:['Battitura','30 secondi: chi è più lento perde','⌨️']};
const REASON={scaccomatto:'per scaccomatto',abbandono:'per abbandono',tempo:'per tempo',accordo:'patta d\'accordo',stallo:'per stallo','materiale insufficiente':'per materiale insufficiente',
 ripetizione:'per triplice ripetizione','50 mosse':'per la regola delle 50 mosse',timeout_insufficiente:'tempo scaduto, ma l\'altro non poteva dare matto',disconnesso:'per abbandono (si è disconnesso)',annullata:'partita annullata'};
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const fmtN=n=>Number(n).toLocaleString('it-IT');
let mineChan=null,readySent='',me=null,myDid='',off=0,G=null,view=null,timer=0,chan=null,lobbyChan=null,presence=new Map(),ratingsCache=null;
const nameOf=(did,fb)=>A.nameOf(did,fb)||fb||'Membro';
const av=(did)=>`<img class="cav" ${A.avAttr(did,'')} alt="">`;
const now=()=>Date.now()+off;
const toast=(t,bad)=>{let el=q('#ctoast');if(!el){el=document.createElement('div');el.id='ctoast';document.body.appendChild(el)}el.textContent=t;el.className=bad?'bad on':'on';
 /* DESIGN: in partita l'avviso sta al centro della scacchiera (mai sopra nomi, orologi o schede) */
 if(document.body.classList.contains('cplaying')){const bw=q('.cbwrap');if(bw){const r=bw.getBoundingClientRect();document.body.style.setProperty('--ctoast-y',Math.round(r.top+scrollY+r.height/2-el.offsetHeight/2)+'px');document.body.style.setProperty('--ctoast-x',Math.round(r.left+scrollX+r.width/2)+'px')}}clearTimeout(toast.t);toast.t=setTimeout(()=>el.className='',bad?Math.max(6000,t.length*70):3800)};
const errMsg=e=>{const m=String(e&&e.message||e||'');return/fetch|network|Failed/i.test(m)?'Connessione assente, riprova.':m.replace(/^.*?ERROR:\s*/,'')||'Qualcosa è andato storto.'};
/* PATCH 5.1.6: sfida inviabile con un link. ?sfida=<uuid> è il link; ?sfida=<id Discord> resta la precompilazione dal passaporto. */
const SFIDA_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isSfidaId=x=>SFIDA_ID.test(x||'');
const linkUrl=id=>location.origin+'/scacchi?sfida='+id;
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.cssText='position:fixed;left:-9999px';document.body.appendChild(a);a.select();try{return document.execCommand('copy')}finally{a.remove()}}}
async function copyLink(id){const u=linkUrl(id);const ok=await copyText(u);toast(ok?'Link copiato! Mandalo a chi vuoi.':'Copia questo link: '+u,!ok);return u}
async function shareOrCopy(id){const u=await copyLink(id);if(navigator.share)try{await navigator.share({title:'Sfida a scacchi · Staskys',text:'Ti sfido a scacchi su Staskys!',url:u})}catch(e){}}

async function rpc(fn,args,cap){if(fn==='chess_move'&&TK.on&&cap!==TK_CAP)throw new Error('Thinking attivo: nessuna mossa viene inviata');const t0=Date.now();const r=await A.sb.rpc(fn,args);if(r.error)throw r.error;const d=r.data;
 if(d&&d.now){const t1=Date.now();off=Date.parse(d.now)-(t0+t1)/2}return d}

/* ---------- ELO / classifiche ---------- */
async function loadRatings(force){if(ratingsCache&&!force)return ratingsCache;const {data}=await A.sb.from('chess_ratings').select('*').order('elo',{ascending:false});
 const R={live:[],corr:[],by:{}};(data||[]).forEach(r=>{R[r.mode].push(r);R.by[r.mode+':'+r.discord_id]=r});
 ['live','corr'].forEach(m=>{let i=0;R[m].forEach(r=>{if(r.games>=5)r.pos=++i})});return ratingsCache=R}
const isTop=(did,mode)=>{const R=ratingsCache;if(!R)return false;return['live','corr'].some(m=>(!mode||m===mode)&&R[m].find(r=>r.pos===1&&r.discord_id===did))};
const eloOf=(did,mode)=>{const r=ratingsCache&&ratingsCache.by[mode+':'+did];return r?(r.games<5?`${r.elo}? · calibrazione ${r.games}/5`:r.elo):'1200? · nuovo'};
const kingIco=()=>`<span class="sking" title="1° nella classifica scacchi">${PZ.svg('w','k',{staskys:true})}</span>`;

/* ================= LOBBY ================= */
async function lobby(){view='lobby';document.body.classList.remove('cplaying');stopGame();document.title='Scacchi · Staskys';
 root.innerHTML=`<div class="clob">
  <div class="card cbox cnewbig" id="cnew"></div>
  <div class="card cbox" id="cmine"><h3>Le tue partite</h3><p class="muted small">Caricamento…</p></div>
  <div class="card cbox cwide" id="crank"></div>
  <div class="card cbox" id="clive"><h3>👀 Partite in corso</h3><p class="muted small">Caricamento…</p></div>
  <div class="card cbox cwide" id="carch"></div>
  <div class="card cbox cwide" id="cflags" hidden></div></div>`;
 renderNew();renderRank('live');renderArchive(false);renderLive();if(me){loadMine();joinLobby();loadFlags()}
 clearInterval(timer);let ln=0;timer=setInterval(()=>{if(view!=='lobby')return;if(me)loadMine(true);if(++ln%4===0)renderLive(true)},2500);
 if(me&&A.sb&&!mineChan)try{mineChan=A.sb.channel('mie-'+me.id).on('postgres_changes',{event:'*',schema:'public',table:'chess_games',filter:'opponent=eq.'+me.id},()=>view==='lobby'&&loadMine(true)).on('postgres_changes',{event:'*',schema:'public',table:'chess_games',filter:'challenger=eq.'+me.id},()=>view==='lobby'&&loadMine(true)).subscribe()}catch(e){}}
/* staff: segnalazioni anti-cheat (solo un avviso da controllare, nessun ban automatico) */
const FLAG_TXT={troppo_preciso:'Precisione troppo alta',salto_precisione:'Salto di precisione rispetto alla sua media',perde_apposta:'Possibile sconfitta apposta',sconfitte_ripetute:'Tante sconfitte di fila contro la stessa persona',abbandono_rapido:'Abbandono/tempo dopo poche mosse'};
async function loadFlags(){const b=q('#cflags'),SO=window.STASKYS_SOCIAL;if(!b||!SO||!SO.canModerate)return;let ok=false;try{ok=await SO.canModerate()}catch(e){}if(!ok)return;
 const {data,error}=await A.sb.from('chess_flags').select('id,game_id,discord_id,kind,detail,created_at,checked').order('checked').order('created_at',{ascending:false}).limit(40);if(error)return;
 b.hidden=false;const L=data||[],open=L.filter(f=>!f.checked).length;
 b.innerHTML=`<h3>🛡️ Segnalazioni anti-cheat <span class="muted small">(solo staff · ${open} da guardare)</span></h3><p class="muted tiny">Sono solo sospetti: guarda la partita e l'analisi prima di decidere. Nessuno viene bannato in automatico.</p>
 ${L.length?`<ul class="cflag-list">${L.map(f=>`<li class="${f.checked?'seen':''}">${av(f.discord_id)}<div><b>${E(nameOf(f.discord_id))}</b> · ${E(FLAG_TXT[f.kind]||f.kind)}<br><small class="muted">${E(f.detail||'')} · ${new Date(f.created_at).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div><a class="btn sm ghost" href="?g=${f.game_id}">Partita</a>${f.checked?'<small class="muted">visto ✓</small>':`<button class="btn sm" data-seen="${f.id}">Visto</button>`}</li>`).join('')}</ul>`:'<p class="muted small">Nessuna segnalazione. 👍</p>'}`;
 qa('[data-seen]',b).forEach(x=>x.onclick=async()=>{x.disabled=true;try{await rpc('chess_flag_seen',{p_id:+x.dataset.seen});loadFlags()}catch(e){toast(errMsg(e),true);x.disabled=false}})}
function renderNew(){const b=q('#cnew');if(!b)return;
 if(!A.READY){b.innerHTML='<h3>Scacchi in arrivo</h3><p class="muted">Il database non è collegato.</p>';return}
 if(!me){b.innerHTML='<h3>Gioca a scacchi</h3><p class="muted">Accedi con Discord per sfidare gli altri membri.</p><button class="btn sm" id="clog">Accedi con Discord</button>';q('#clog').onclick=()=>A.login();return}
 const pre=isSfidaId(P.get('sfida'))?'':(P.get('sfida')||'');
 b.innerHTML=`<h3>Nuova sfida</h3>
  <label class="clab">Chi sfidi?</label><div class="cpick"><input id="copp" placeholder="Cerca un membro…" autocomplete="off"><div class="csugg" id="csugg"></div></div>
  <div class="cseg" id="cmode"><button data-v="live" class="on">⏱️ Dal vivo</button><button data-v="corr">✉️ Per corrispondenza</button></div>
  <div class="cseg" id="ctype"><button data-v="0" class="on">🤝 Amichevole</button><button data-v="1">🏆 Ranked</button></div>
  <p class="muted tiny" id="chint"></p>
  <div class="csendrow"><button class="btn sm" id="csend" disabled>Invia la sfida</button><button type="button" class="btn sm ghost" id="clink" title="Crea un link da mandare a chi vuoi">Copia link sfida</button></div><p class="cerr" id="cerr" role="alert" hidden></p>
  <div class="conline"><h4>Online ora <span class="muted" id="cocount"></span></h4><div id="conl" class="conl"><span class="muted small">Nessuno sulla pagina scacchi.</span></div></div>`;
 let opp=pre;const inp=q('#copp'),sug=q('#csugg');
 const hint=()=>{const m=q('#cmode .on').dataset.v,r=q('#ctype .on').dataset.v==='1';q('#chint').textContent=(m==='live'?'Prima di iniziare votate il tempo: 10 min, 10|4, 15 min o 15|4. ':'Niente orologio: hai 3 giorni per ogni mossa. ')+(r?'Conta per la classifica ELO '+(m==='live'?'dal vivo':'per corrispondenza')+'.':'Amichevole: l\'ELO non cambia'+(m==='live'?'; se non siete d\'accordo sul tempo potete fare testa o croce o uno spareggio a un minigioco.':'.'))};
 qa('.cseg button',b).forEach(x=>x.onclick=()=>{qa('button',x.parentNode).forEach(y=>y.classList.toggle('on',y===x));hint()});hint();
 const setOpp=(did,fb)=>{opp=did;inp.value=did?nameOf(did,fb):'';sug.innerHTML='';q('#csend').disabled=!did;const er=q('#cerr');if(er)er.hidden=true};pickOpp=setOpp;
 if(pre)A.loadMembers().then(()=>setOpp(pre));
 inp.oninput=async()=>{opp='';q('#csend').disabled=true;const t=inp.value.trim().toLowerCase();if(t.length<1){sug.innerHTML='';return}
  const M=await A.loadMembers();const L=Object.entries(M||{}).filter(([d,m])=>d!==myDid&&m&&m.in_server!==false&&((m.nick||'')+' '+(m.username||'')).toLowerCase().includes(t)).slice(0,6);
  sug.innerHTML=L.map(([d,m])=>`<button data-did="${E(d)}">${av(d)}<span>${E(A.clean(m.nick)||m.username)}</span>${presence.has(d)?'<i class="cdot"></i>':''}</button>`).join('')||'<span class="muted small">Nessun membro trovato</span>';
  qa('button',sug).forEach(x=>x.onclick=()=>setOpp(x.dataset.did))};
 q('#csend').onclick=async()=>{const btn=q('#csend');btn.disabled=true;
  try{const g=await rpc('chess_challenge',{p_did:opp,p_mode:q('#cmode .on').dataset.v,p_ranked:q('#ctype .on').dataset.v==='1'});toast('Sfida inviata a '+nameOf(opp)+' ✓');
   pingInvite(opp,g.id);setOpp('');if(g.mode==='live'){openGame(g.id);return}loadMine()}catch(e){console.error('chess_challenge',opp,e);const m=errMsg(e);toast(m,true);const er=q('#cerr');if(er){er.textContent='⚠️ '+m;er.hidden=false}btn.disabled=false}};
 q('#clink').onclick=async()=>{const btn=q('#clink');btn.disabled=true;const er=q('#cerr');if(er)er.hidden=true;
  try{const g=await rpc('chess_challenge_link',{p_mode:q('#cmode .on').dataset.v,p_ranked:q('#ctype .on').dataset.v==='1'});await shareOrCopy(g.id);if(g.mode==='live'){openGame(g.id);return}loadMine();btn.disabled=false}catch(e){console.error('chess_challenge_link',e);const m=errMsg(e);toast(m,true);if(er){er.textContent='⚠️ '+m;er.hidden=false}btn.disabled=false}};
 renderOnline()}
function renderOnline(){const b=q('#conl');if(!b)return;const L=[...presence.values()].filter(p=>p.did!==myDid);q('#cocount').textContent=L.length?'· '+L.length:'';
 b.innerHTML=L.length?L.map(p=>`<button class="conp" data-did="${E(p.did)}" title="Sfida ${E(nameOf(p.did,p.name))}">${av(p.did)}<span>${E(nameOf(p.did,p.name))}</span>${p.playing?'<small class="cplay">sta giocando</small>':'<small>sfida →</small>'}</button>${typeof p.playing==='string'?`<a class="chip cwatchb" href="?g=${E(p.playing)}" data-watch="${E(p.playing)}">👀 Guarda</a>`:''}`).join(''):'<span class="muted small">Nessun altro sulla pagina scacchi in questo momento.</span>';
 qa('[data-watch]',b).forEach(x=>x.onclick=e=>{e.preventDefault();openGame(x.dataset.watch)});
 qa('.conp',b).forEach(x=>x.onclick=()=>{const d=x.dataset.did,p=presence.get(d)||{};if(pickOpp){pickOpp(d,p.name);const s=q('#csend');if(s){s.scrollIntoView({block:'nearest',behavior:'smooth'});s.focus({preventScroll:true})}}})}
async function joinLobby(){if(lobbyChan||!A.sb)return;try{lobbyChan=A.sb.channel('scacchi-lobby',{config:{presence:{key:myDid}}});
 lobbyChan.on('presence',{event:'sync'},()=>{presence.clear();Object.entries(lobbyChan.presenceState()).forEach(([k,v])=>presence.set(k,v[0]||{did:k}));renderOnline()})
 .on('broadcast',{event:'invite'},({payload})=>{if(payload&&payload.to===myDid){SND.notify();toast('♟️ '+nameOf(payload.from)+' ti ha sfidato!');loadMine()}})
 .subscribe(s=>{if(s==='SUBSCRIBED')lobbyChan.track({did:myDid,name:A.me().name,playing:view==='game'&&G?G.id:false})})}catch(e){}}
function pingInvite(to,id){try{lobbyChan&&lobbyChan.send({type:'broadcast',event:'invite',payload:{to,from:myDid,id}})}catch(e){}}
/* PATCH 5.1: partite in corso da guardare */
let lastLive='',pickOpp=null;
window.STASKYS_CHESS_BUSY=()=>view==='game'&&!!G&&G.mode==='live'&&['active','voting','coin','tiebreak'].includes(G.status)&&isPlayer();
document.addEventListener('staskys-chess-refresh',()=>{if(view==='lobby'&&me)loadMine()});
async function renderLive(quiet){const b=q('#clive');if(!b||!A.sb)return;
 const {data,error}=await A.sb.from('chess_games').select('id,mode,ranked,white_did,black_did,fen,moves,tc_base,tc_inc,started_at,updated_at').eq('status','active').order('updated_at',{ascending:false}).limit(30);
 if(error){if(!quiet)b.innerHTML='<h3>👀 Partite in corso</h3><p class="muted small">Non riesco a caricarle.</p>';return}
 const L=(data||[]).filter(g=>g.mode==='live'||Date.now()-Date.parse(g.updated_at)<3*864e5).sort((a,b)=>(a.mode==='live'?0:1)-(b.mode==='live'?0:1));
 const sig=JSON.stringify(L.map(g=>[g.id,(g.moves||[]).length]));if(quiet&&sig===lastLive)return;lastLive=sig;
 b.innerHTML=`<h3>👀 Partite in corso ${L.length?`<span class="muted small">· ${L.length}</span>`:''}</h3>${L.length?`<div class="clivel">${L.map(g=>`<a class="crow" href="?g=${g.id}" data-watch="${g.id}"><span class="cvs">${av(g.white_did)}${av(g.black_did)}</span><span><b>${E(nameOf(g.white_did))} – ${E(nameOf(g.black_did))}</b><small>${g.mode==='live'?'⏱️ Dal vivo'+(g.tc_base?` · ${g.tc_base/60}${g.tc_inc?' | '+g.tc_inc:' min'}`:''):'✉️ Corrispondenza'} · ${g.ranked?'Ranked':'Amichevole'} · mossa ${Math.floor((g.moves||[]).length/2)+1}</small></span><span class="chip">${(g.white_did===myDid||g.black_did===myDid)?'Gioca':'👀 Guarda'}</span></a>`).join('')}</div>`:'<p class="muted small">Nessuna partita in corso adesso.</p>'}`;
 qa('[data-watch]',b).forEach(x=>x.onclick=e=>{e.preventDefault();openGame(x.dataset.watch)})}
let lastMine='';
async function loadMine(quiet){const b=q('#cmine');if(!b||!me)return;
 const {data,error}=await A.sb.from('chess_games').select('id,mode,ranked,status,challenger,opponent,challenger_did,opponent_did,white_did,black_did,fen,turn_since,created_at,updated_at,tc_base,tc_inc')
  .or(`challenger.eq.${me.id},opponent.eq.${me.id}`).in('status',['invite','link','voting','coin','tiebreak','active']).order('updated_at',{ascending:false}).limit(40);
 if(error){if(!quiet)b.innerHTML='<h3>Le tue partite</h3><p class="muted small">Non riesco a caricare le partite.</p>';return}
 const sig=JSON.stringify(data);if(quiet&&sig===lastMine)return;
 const had=lastMine?JSON.parse(lastMine).filter(g=>g.status==='invite'&&g.opponent===me.id).map(g=>g.id):[];lastMine=sig;
 const inc=data.filter(g=>g.status==='invite'&&g.opponent===me.id),out=data.filter(g=>(g.status==='invite'||g.status==='link')&&g.challenger===me.id),act=data.filter(g=>g.status!=='invite'&&g.status!=='link');
 if(quiet&&inc.some(g=>!had.includes(g.id)))SND.notify();
 /* sfida accettata dall'altro mentre aspetti: entra subito nella partita dal vivo */
 const live=act.find(g=>g.mode==='live'&&['voting','coin','tiebreak'].includes(g.status));if(live&&quiet){openGame(live.id);return}
 const other=g=>g.challenger===me.id?g.opponent_did:g.challenger_did,kind=g=>`${g.mode==='live'?'⏱️ Dal vivo':'✉️ Corrispondenza'} · ${g.ranked?'Ranked':'Amichevole'}`;
 const myTurn=g=>g.status==='active'&&((g.fen.split(' ')[1]==='w')===(g.white_did===myDid));
 b.innerHTML=`<h3>Le tue partite</h3>
  ${inc.length?`<p class="clab">Sfide ricevute</p>${inc.map(g=>`<div class="crow">${av(other(g))}<span><b>${E(nameOf(other(g)))}</b><small>${kind(g)}</small></span><button class="btn sm" data-acc="${g.id}">Accetta</button><button class="btn ghost sm" data-dec="${g.id}">No</button></div>`).join('')}`:''}
  ${act.length?`<p class="clab">In corso</p>${act.map(g=>`<a class="crow" href="?g=${g.id}" data-open="${g.id}">${av(other(g))}<span><b>${E(nameOf(other(g)))}</b><small>${kind(g)}${g.status==='active'?(myTurn(g)?' · <em class="cturn">tocca a te</em>':' · tocca all\'altro'):' · si sceglie il tempo'}</small></span><span class="chip">Apri →</span></a>`).join('')}`:''}
  ${out.length?`<p class="clab">Sfide inviate</p>${out.map(g=>{const link=g.status==='link'||!g.opponent;return`<div class="crow">${link?'<span class="cav clinkico" aria-hidden="true">🔗</span>':av(other(g))}<span><b>${link?'Link di sfida':E(nameOf(other(g)))}</b><small>${kind(g)} · in attesa${link?' · 24 ore':''}</small></span>${link?`<button class="btn ghost sm" data-copy="${g.id}">Copia link</button>`:''}<button class="btn ghost sm" data-can="${g.id}">Annulla</button></div>`}).join('')}`:''}
  ${!data.length?'<p class="muted small">Nessuna partita in corso. Sfida qualcuno qui accanto!</p>':''}`;
 qa('[data-acc]',b).forEach(x=>x.onclick=async()=>{x.disabled=true;try{const g=await rpc('chess_respond',{p_id:x.dataset.acc,p_accept:true});openGame(g.id)}catch(e){toast(errMsg(e),true);loadMine()}});
 qa('[data-dec]',b).forEach(x=>x.onclick=async()=>{try{await rpc('chess_respond',{p_id:x.dataset.dec,p_accept:false})}catch(e){toast(errMsg(e),true)}loadMine()});
 qa('[data-copy]',b).forEach(x=>x.onclick=()=>copyLink(x.dataset.copy));
 qa('[data-can]',b).forEach(x=>x.onclick=async()=>{try{await rpc('chess_cancel',{p_id:x.dataset.can})}catch(e){toast(errMsg(e),true)}loadMine()});
 qa('[data-open]',b).forEach(x=>x.onclick=e=>{e.preventDefault();openGame(x.dataset.open)})}
async function renderRank(mode){const b=q('#crank');if(!b)return;const R=await loadRatings(true);const L=R[mode],placed=L.filter(r=>r.games>=5),cal=L.filter(r=>r.games<5);
 const row=r=>`<li data-did="${E(r.discord_id)}" class="rk-row${r.discord_id===myDid?' me':''}"><span class="rk-n">${r.pos===1?kingIco():r.pos||'–'}</span>${av(r.discord_id)}<span class="rk-t"><b>${E(nameOf(r.discord_id))}${r.streak>=2?` <span class="cstreak" title="${r.streak} vittorie di fila">🔥 ${r.streak}</span>`:''}</b><small>${r.wins} V · ${r.losses} S · ${r.draws} P${r.games<5?` · calibrazione ${r.games}/5`:''}</small></span><span class="rk-a">${r.games<5?'<small class="muted">?</small>':fmtN(r.elo)}<small> ELO</small></span></li>`;
 b.innerHTML=`<div class="chead"><h3>Classifica ELO</h3><div class="cseg sm" id="crm"><button data-v="live" class="${mode==='live'?'on':''}">Dal vivo</button><button data-v="corr" class="${mode==='corr'?'on':''}">Per corrispondenza</button></div></div>
  ${placed.length?`<ol class="rk-list crk">${placed.slice(0,50).map(row).join('')}</ol>`:'<p class="muted small">Ancora nessuno in classifica: servono 5 partite ranked per avere un ELO.</p>'}
  ${cal.length?`<p class="clab">In calibrazione</p><ol class="rk-list crk cal">${cal.map(row).join('')}</ol>`:''}
  <p class="muted tiny">Si parte da 1200. Le prime 5 partite ranked servono a trovare il tuo ELO (si sale e si scende di più). Poi conta chi batti: battere uno più forte vale di più.
  Vincere di fila contro la stessa persona vale sempre meno (metà, un quarto, quasi niente) e la streak 🔥 con lei si allunga solo dopo 3 ore. Il 1° di ogni classifica ha il re con i colori di Staskys.
  In classifica generale ogni classifica scacchi conta come un minigioco: 10 punti se sei calibrato, +50/+30/+20 per il podio, +5 in top 10.</p>`;
 qa('#crm button',b).forEach(x=>x.onclick=()=>renderRank(x.dataset.v));
 if(window.STASKYS_LB)window.STASKYS_LB.decorate(b,{sb:A.sb,sel:{av:'img.cav',name:'.rk-t b'}}).then(()=>window.STASKYS_LB.relabel(b),()=>{})}
async function renderArchive(mine){const b=q('#carch');if(!b)return;
 let qy=A.sb.from('chess_games').select('id,mode,ranked,white_did,black_did,result,reason,ended_at,moves,elo').eq('status','over').order('ended_at',{ascending:false}).limit(30);
 if(mine&&me)qy=qy.or(`white.eq.${me.id},black.eq.${me.id}`);const {data}=await qy;
 b.innerHTML=`<div class="chead"><h3>Archivio partite</h3>${me?`<div class="cseg sm" id="cam"><button data-v="0" class="${mine?'':'on'}">Tutte</button><button data-v="1" class="${mine?'on':''}">Le mie</button></div>`:''}</div>
 ${(data||[]).length?`<div class="carl">${data.map(g=>`<a class="carow" href="?g=${g.id}" data-open="${g.id}"><span class="carp"><b class="${g.result==='1-0'?'win':''}">${E(nameOf(g.white_did))}</b><i>${g.result==='1-0'?'1–0':g.result==='0-1'?'0–1':'½–½'}</i><b class="${g.result==='0-1'?'win':''}">${E(nameOf(g.black_did))}</b></span><small>${g.mode==='live'?'⏱️':'✉️'} ${g.ranked?'Ranked':'Amichevole'} · ${Math.ceil((g.moves||[]).length/2)} mosse · ${E(REASON[g.reason]||g.reason||'')} · ${new Date(g.ended_at).toLocaleDateString('it-IT',{day:'numeric',month:'short'})}</small><span class="chip">Rivedi →</span></a>`).join('')}</div>`:'<p class="muted small">Ancora nessuna partita finita.</p>'}`;
 qa('#cam button',b).forEach(x=>x.onclick=()=>renderArchive(x.dataset.v==='1'));qa('[data-open]',b).forEach(x=>x.onclick=e=>{e.preventDefault();openGame(x.dataset.open)})}

/* ================= PARTITA ================= */
let pre=null,anim=null,fast=localStorage.chess_fast==='1',boardDark=localStorage.chess_board==='dark',chatRoom='p',lastRole='',ping=0;
let ch=null,ply=0,flip=false,sel=null,marks=new Set(),arrows=[],rdown=null,drag=null,lastSig='',chat=[],chatMuted=localStorage.chess_chat_muted==='1',combo={w:0,b:0},lowWarned=false,startPlayed='',analysis=null,pvMode=null;
const myColor=()=>!G||!me?null:G.white===me.id?'w':G.black===me.id?'b':null;
const isPlayer=()=>!!(G&&me&&(G.challenger===me.id||G.opponent===me.id));
const roleKey=()=>!G?'':(isPlayer()?'p'+myColor():'s')+(G.white||'');
const specTalk=()=>!!G&&!G.ranked&&!Object.values(G.spec_talk_off||{}).some(v=>v===true);
function rebuild(){ch=new Chess(G.start_fen);const H=[];for(const u of G.moves||[]){try{H.push(ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}))}catch(e){break}}return H}
let HIST=[];
async function openGame(id){stopGame();view='game';document.body.classList.add('cplaying');panelTab='mosse';chatUnread=0;scrollTo(0,0);history.replaceState(null,'','?g='+id);G=null;analysis=null;pvMode=null;combo={w:0,b:0};
 root.innerHTML='<p class="muted">Carico la partita…</p>';
 try{G=await rpc('chess_get',{p_id:id})}catch(e){root.innerHTML=`<p class="muted">${E(errMsg(e))}</p><a class="btn sm" href="/scacchi">← Scacchi</a>`;return}
 await loadRatings();HIST=rebuild();ply=HIST.length;flip=myColor()==='b';buildGame();apply(G,true);
 lastRole=roleKey();if(me)loadChat();SND.simple=fast;document.body.classList.toggle('cfast',fast);
 try{chan=A.sb.channel('partita-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'chess_games',filter:'id=eq.'+id},p=>apply(p.new))
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'chess_chat',filter:'game_id=eq.'+id},p=>addChat(p.new)).subscribe()}catch(e){}
 if(lobbyChan)try{lobbyChan.track({did:myDid,name:A.me().name,playing:id})}catch(e){}
 clearInterval(timer);let n=0;timer=setInterval(()=>{n++;tickClock();const st=G&&G.status;
  const rt=chan&&chan.state==='joined',mine=G.fen&&myColor()===G.fen.split(' ')[1];
  const quick=['voting','coin','tiebreak','invite','link'].includes(st)||(st==='active'&&G.mode==='live'&&now()<Date.parse(G.turn_since)+1500);
  /* PATCH 5.1: ogni 5 secondi al massimo (serve anche a dire al server "ci sono": chi sparisce per 75 s perde) */
  const every=quick?3:st==='active'?(G.mode==='live'?(rt?20:mine?10:4):40):0;
  if(every&&n%every===0)poll()},250)}
function stopGame(){tkReset(true);stopMateOverlay();mateFx=null;matePlayed='';clearInterval(timer);if(chan){try{A.sb.removeChannel(chan)}catch(e){}chan=null}hideLofi(true)}
let polling=false,pollN=0;async function poll(){if(polling||!G)return;polling=true;try{apply(await rpc('chess_get',{p_id:G.id}));if(me&&!(chan&&chan.state==='joined')&&++pollN%2===0)loadChat(true)}catch(e){}polling=false}
function buildGame(){const pl=isPlayer();
 /* DESIGN: un solo pannello a destra con schede Mosse · Chat · Spettatori; suoni e impostazioni in un menu ⚙ */
 root.innerHTML=`<div class="cgame" id="cgame">
  <div class="cboard-col">
   <div class="cbar top" id="pbTop"></div>
   <div class="cmsww" id="cmsww" hidden><div class="cmsw" id="cmsw" role="tablist" aria-label="Partita o Thinking"><button type="button" class="cmsb on" data-m="live" role="tab">♟ Partita</button><button type="button" class="cmsb" data-m="think" role="tab">🧠 Thinking</button></div><span class="cmshint" id="cmshint" hidden>simulazione</span></div>
   <div class="cbwrap"><div class="cevalbar" id="ceval" hidden><i></i><b></b></div><div class="cboard" id="cb"></div><svg class="carrows" id="carr" viewBox="0 0 8 8" preserveAspectRatio="none"></svg><div class="cboard cbtk" id="cbtk" aria-hidden="true"></div><svg class="carrows carrtk" id="carrtk" viewBox="0 0 8 8" preserveAspectRatio="none"></svg><div class="cover" id="cover" hidden></div></div>
   <div class="cbar bot" id="pbBot"></div>
   <div class="cnav"><button data-nav="first" title="Inizio">⏮</button><button data-nav="prev" title="Indietro">◀</button><button data-nav="next" title="Avanti">▶</button><button data-nav="last" title="Ultima mossa">⏭</button><button data-nav="flip" title="Gira la scacchiera">⇅</button><button data-nav="full" id="cfull" title="Schermo intero (F)">⛶</button><button type="button" id="ctema" title="Tema scuro della scacchiera" aria-pressed="false"><span class="ctema-ico" aria-hidden="true"></span></button></div>
  </div>
  <aside class="cside">
   <div class="card cpanel cmain">
    <div class="cptabs" role="tablist">
     <button type="button" class="cptab" data-ptab="mosse" role="tab">Mosse</button>
     <button type="button" class="cptab" data-ptab="chat" role="tab" ${me?'':'hidden'}>Chat <i class="cbdg" id="cbdg" hidden></i></button>
     <button type="button" class="cptab" data-ptab="watch" role="tab" hidden><span class="tlg">Spettatori</span><span class="tsm">👀</span> <i class="cptn" id="cptn" hidden></i></button>
          <div class="cpmenuw"><button type="button" class="cpgear" id="cpgear" title="Suoni e impostazioni" aria-label="Suoni e impostazioni" aria-expanded="false">⚙</button>
      <div class="cpmenu" id="cpmenu" hidden>
       <p class="cpmt">🔊 Suoni</p>
       <div class="cvolw"><button class="cvico" id="csnd" title="Suoni"></button><input type="range" class="crange" id="cvol" min="0" max="1" step=".05" value="${SND.vol}" aria-label="Volume suoni"></div>
       <select class="chip csel" id="cpack" title="Tipo di suoni">${Object.entries(SND.PACKS).map(([k,n])=>`<option value="${k}" ${SND.pack===k?'selected':''}>🔊 ${n}</option>`).join('')}</select>
       <button class="chip" id="clofi">🎧 Lofi</button>
       <p class="cpmt">Impostazioni</p>
       <button class="chip${fast?' on':''}" id="cfast" title="Toglie animazioni, effetti, sfocature, lofi e combo">⚡ Modalità veloce</button>
       <a class="chip" href="/scacchi" id="cback">← Torna alla lobby</a>
      </div></div>
    </div>
    <section class="cptane" data-pane="mosse">
     <div class="cstatus" id="cstat"></div><div class="cmoves" id="cmv"></div><div class="cverd" id="cverd" hidden></div><div class="cacts" id="cact"></div>
     <div class="canalbox" id="canal" hidden></div>
    </section>
    <section class="cptane cchat" id="cchat" data-pane="chat" hidden><div class="chead"><h4 id="cchath">Chat della partita</h4><button class="chip" id="cmute"></button></div><div class="ctabs" id="ctabs" hidden></div><div class="cmsgs" id="cmsgs"></div><form id="cform"><input id="cin" maxlength="300" placeholder="${pl?"Scrivi all'avversario…":'Scrivi…'}" autocomplete="off"><button class="btn sm">Invia</button></form><div id="ctalk"></div></section>
    <section class="cptane cwatch" id="cwatch" data-pane="watch" hidden></section>
    <section class="cptane ctkpane" id="ctkpane" data-pane="think" hidden></section>
   </div>
  </aside></div>`;
 bindPanelTabs();tkBind();cmsBind();
 q('#cback').onclick=e=>{e.preventDefault();exitFull();history.replaceState(null,'','/scacchi');lobby()};
 qa('.cnav [data-nav]').forEach(b=>b.onclick=()=>nav(b.dataset.nav));applyBoardTheme();q('#ctema').onclick=toggleBoardTheme;
 const sndL=()=>{const v=SND.muted?0:SND.vol;q('#csnd').textContent=SND.muted?'🔇':v<.34?'🔈':v<.67?'🔉':'🔊';paintRange(q('#cvol'),SND.muted?0:SND.vol)};sndL();
 q('#csnd').onclick=()=>{SND.muted=!SND.muted;sndL();SND.unlock()};q('#cvol').oninput=e=>{SND.vol=e.target.value;if(SND.muted&&+e.target.value>0)SND.muted=false;sndL();SND.unlock()};
 q('#cvol').onchange=()=>SND.move();
 q('#cpack').onchange=e=>{SND.pack=e.target.value;SND.unlock();SND.capture(3)};
 q('#clofi').onclick=toggleLofi;if(!fast&&localStorage.chess_lofi==='1')showLofi(false);
 q('#cfast').onclick=()=>{fast=!fast;localStorage.chess_fast=fast?'1':'0';SND.simple=fast;document.body.classList.toggle('cfast',fast);q('#cfast').classList.toggle('on',fast);if(fast)hideLofi(true);toast(fast?'⚡ Modalità veloce: niente animazioni, effetti, lofi e combo':'Modalità veloce spenta')};
 const muteL=()=>{q('#cmute').textContent=chatMuted?'🔕 Chat silenziata':'🔔 Silenzia';q('#cchat').classList.toggle('muted-chat',chatMuted)};muteL();
 q('#cmute').onclick=()=>{chatMuted=!chatMuted;localStorage.chess_chat_muted=chatMuted?'1':'0';muteL();renderChat()};
 q('#cform').onsubmit=async e=>{e.preventDefault();const i=q('#cin'),t=i.value.trim();if(!t)return;i.value='';try{await rpc('chess_chat_send',{p_id:G.id,p_body:t,p_room:isPlayer()?'p':chatRoom});loadChat()}catch(er){toast(errMsg(er),true)}};
 boardEvents();
 document.onfullscreenchange=()=>{const g=q('#cgame');if(g)g.classList.toggle('cfs',!!document.fullscreenElement||g.classList.contains('cfs-fb'))};
 if(!buildGame.k){buildGame.k=1;addEventListener('keydown',navKey)}}
/* ---------- THINKING: scacchiera di prova, SOLO nel tuo browser ----------
   Non chiama mai il server: nessuna mossa, nessuna pre-mossa, nessuna chat. La partita vera continua sotto (orologi, mosse
   dell'avversario, avvisi). Le uniche funzioni che toccano la partita vera sono send() e moveRetry(), e send() esce subito
   se il Thinking è acceso; rpc() rifiuta 'chess_move' se non arriva da moveRetry (chiave privata TK_CAP). */
const TK={on:false,c:null,base:'',baseLen:0,redo:[],arrows:[],marks:new Set(),sel:null,mem:null,drag:null,later:false,rdown:null,endFx:null,subSig:'',sig:'',last:null};
const TK_CAP={};
const tkOver=()=>!!TK.c&&(TK.c.isCheckmate()||TK.c.isStalemate()||TK.c.isInsufficientMaterial());
const tkSide=s=>s==='w'?'il Bianco':'il Nero';
function tkReset(silent){const was=TK.on;TK.on=false;TK.mem=null;TK.c=null;TK.drag=null;TK.endFx=null;TK.subSig='';TK.sig='';
 const b=q('#ctkban');if(b)b.remove();const c=q('#ctkchoose');if(c)c.remove();
 if(was&&!silent){tkUi(false)}}
function tkUi(on){const g=q('#cgame');if(g)g.classList.toggle('cthinking',on);
 const w=q('#cmsww');if(w){qa('.cmsb',w).forEach(b=>{const t=b.dataset.m==='think';b.classList.toggle('on',t===on);b.setAttribute('aria-selected',t===on)});const h=q('#cmshint');if(h)h.hidden=!on}
 cmsPlace();tkPaneVis()}
function tkPaneVis(){const pane=q('#ctkpane'),mv=q('.cptane[data-pane="mosse"]');if(!pane||!mv)return;
 const show=TK.on&&panelTab==='mosse';pane.hidden=!show;mv.classList.toggle('tkhide',show)}
const cmsPlace=()=>{const w=q('#cmsww'),top=q('#pbTop'),col=top&&top.parentNode;if(!w||!top||!G)return;
 const show=G.status==='active'||TK.on;w.hidden=!show;if(!show){if(w.parentNode===top)col.insertBefore(w,top.nextSibling);return}
 const clock=q('.cclock',top);
 if(w.parentNode!==top){if(clock)top.insertBefore(w,clock);else top.appendChild(w)}
 else if(clock&&w.nextSibling!==clock)top.insertBefore(w,clock);
 w.classList.remove('below');
 const name=q('.cpn',top);let tight=false,b=null;
 if(name){b=q('b',name);tight=name.scrollWidth>name.clientWidth+1||(b&&b.scrollWidth>b.clientWidth+1)}
 const rc=clock?clock.getBoundingClientRect():null,rw=w.getBoundingClientRect(),rn=name?name.getBoundingClientRect():null;
 if(b&&rn&&rw.left<b.getBoundingClientRect().right-1)tight=true;
 if(rc&&rw.right>rc.left-2)tight=true;if(rn&&rw.left<rn.right-1)tight=true;
 if(tight){w.classList.add('below');if(w.previousSibling!==top)col.insertBefore(w,top.nextSibling)}};
function tkSync(){if(!G)return;if(TK.on){const sg=[(TK.c&&TK.c.history().length),TK.redo.length,HIST.length,G.status].join('|');if(sg!==TK.sig)tkPanel()}}
function cmsBind(){const w=q('#cmsw');if(!w)return;qa('.cmsb',w).forEach(b=>b.onclick=()=>{if(b.dataset.m==='think'){if(!TK.on)tkTab()}else if(TK.on)tkExit()});
 if(!cmsBind.r){cmsBind.r=1;let t=0;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(()=>{if(G&&view==='game')cmsPlace()},120)})}}
function tkTab(){if(!G||G.status!=='active'){toast('Il Thinking si usa durante una partita in corso');return}
 tkEnter()}
function tkFresh(){const p=posAt(HIST.length);TK.c=new Chess(p.fen());TK.base=p.fen();TK.baseLen=HIST.length;TK.redo=[];TK.last=null}
function tkEnter(){if(!G||G.status!=='active'||TK.on)return;closePromo(null);pre=null;sel=null;drag=null;
 const m=TK.mem;
 if(m&&m.baseLen===HIST.length&&m.base===posAt(HIST.length).fen()){TK.c=m.c;TK.base=m.base;TK.baseLen=m.baseLen;TK.redo=m.redo;TK.arrows=m.arrows;TK.marks=m.marks;flip=m.flip}
 else{tkFresh();TK.arrows=[];TK.marks=new Set()}
 TK.mem=null;TK.sel=null;TK.drag=null;TK.rdown=null;TK.endFx=null;TK.on=true;
 const mine=(G.subs||[]).filter(r=>(r.by_spec&&r.player===myDid&&isPlayer())||(!r.by_spec&&r.spec===myDid)).map(r=>r.id).join(',');TK.subSig=mine;
 tkUi(true);setPanelTab('mosse');drawBars();tkDraw();tkPanel()}
function tkExit(){if(!TK.on)return;closePromo(null);TK.drag=null;const c=q('#cbtk');if(c)c.classList.remove('dragging');
 const keep=TK.c&&(TK.c.history().length||TK.redo.length);TK.mem=keep?{c:TK.c,base:TK.base,baseLen:TK.baseLen,redo:TK.redo,arrows:TK.arrows.slice(),marks:new Set(TK.marks),flip}:null;
 TK.on=false;TK.sel=null;const b=q('#ctkban');if(b)b.remove();tkUi(false);
 drawAll();const fx=TK.endFx;TK.endFx=null;if(fx)setTimeout(fx,250)}
function tkHist(){return TK.c?TK.c.history({verbose:true}):[]}
function tkDraw(){const b=q('#cbtk');if(!b||!TK.on||!TK.c)return;if(TK.drag&&TK.drag.moved){TK.later=true;return}TK.later=false;
 const c=TK.c,H=tkHist(),last=H[H.length-1],turn=c.turn(),over=tkOver(),inCheck=c.inCheck();
 const legal=TK.sel&&!over?c.moves({square:TK.sel,verbose:true}):[];
 const topDid=isTop(G.white_did,G.mode)?'w':isTop(G.black_did,G.mode)?'b':'';
 let h='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const sq=xySq(x,y),p=c.get(sq),dark=(x+y)%2===1,cls=['csq',dark?'d':'l'];
  if(last&&(sq===last.from||sq===last.to))cls.push('last');if(TK.sel===sq)cls.push('sel');if(TK.marks.has(sq))cls.push('mark');
  if(inCheck&&p&&p.type==='k'&&p.color===turn)cls.push('chk');const mv=legal.find(m=>m.to===sq);if(mv)cls.push(p?'mvcap':'mvdot');
  h+=`<div class="${cls.join(' ')}" data-sq="${sq}">${y===7?`<i class="cf">${sq[0]}</i>`:''}${x===0?`<i class="cr">${sq[1]}</i>`:''}${p?PZ.svg(p.color,p.type,{staskys:p.type==='k'&&p.color===topDid}):''}</div>`}
 if(b.__h!==h){b.innerHTML=h;b.__h=h}b.classList.add('mine');b.classList.remove('premode');tkArrows()}
function tkArrows(){const s=q('#carrtk');if(!s)return;let h='<defs><marker id="aht" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="rgba(255,120,40,.85)"/></marker></defs>';
 const line=(a,b)=>{const [x1,y1]=sqXY(a),[x2,y2]=sqXY(b),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ex=x2+.5-dx/L*.38,ey=y2+.5-dy/L*.38;
  return`<line x1="${x1+.5}" y1="${y1+.5}" x2="${ex}" y2="${ey}" stroke="rgba(255,120,40,.8)" stroke-width=".17" stroke-linecap="round" marker-end="url(#aht)"/>`};
 TK.arrows.forEach(([a,b])=>h+=line(a,b));s.innerHTML=h}
function tkFx(m){if(m.captured)SND.capture(1);else if(m.flags.includes('k')||m.flags.includes('q'))SND.castle();else SND.move();if(m.san.includes('+')&&!m.san.includes('#'))setTimeout(SND.check,120)}
function tkAll(){tkDraw();drawBars();tkPanel()}
function tkTry(from,to){if(!TK.on||tkOver())return false;const c=TK.c,L=c.moves({square:from,verbose:true}).filter(m=>m.to===to);if(!L.length)return false;
 if(L.length>1||L[0].promotion){askPromo(from,to,pp=>{if(pp&&TK.on)tkPlay(from,to,pp);else{TK.sel=null;tkDraw()}},c.turn());return true}
 tkPlay(from,to);return true}
function tkPlay(from,to,pp){if(!TK.on)return;let m;try{m=TK.c.move({from,to,promotion:pp})}catch(e){TK.sel=null;tkDraw();return}
 TK.redo=[];TK.sel=null;tkFx(m);tkAll()}
function tkUndo(){if(!TK.on)return false;const m=TK.c.undo();if(!m)return false;TK.redo.push({from:m.from,to:m.to,promotion:m.promotion});TK.sel=null;return true}
function tkRedo(){if(!TK.on||!TK.redo.length)return false;const r=TK.redo.pop();let m;try{m=TK.c.move(r)}catch(e){TK.redo=[];return false}TK.sel=null;tkFx(m);return true}
function tkNav(k){if(!TK.on)return;closePromo(null);
 if(k==='prev')tkUndo();else if(k==='next')tkRedo();else if(k==='first'){while(tkUndo());}else if(k==='last'){while(tkRedo());}tkAll()}
function tkJump(n){if(!TK.on)return;closePromo(null);while(TK.c.history().length>n&&tkUndo());while(TK.c.history().length<n&&tkRedo());tkAll()}
function tkRestart(){if(!TK.on||!G)return;closePromo(null);tkFresh();TK.sel=null;TK.arrows=[];TK.marks.clear();tkAll()}
function tkStatus(){const c=TK.c,t=c.turn();
 if(c.isCheckmate())return`<b class="ctkend">Scacco matto!</b> Vince ${tkSide(t==='w'?'b':'w')}`;
 if(c.isStalemate())return'<b class="ctkend">Stallo</b> · patta';
 if(c.isInsufficientMaterial())return'<b class="ctkend">Patta</b> · materiale insufficiente';
 let s=`Tocca ${tkSide(t)}`;if(c.inCheck())s+=' · <em class="cchk">Scacco!</em>';
 if(c.isThreefoldRepetition())s+=' · <small class="muted">triplice ripetizione (qui puoi continuare)</small>';else if(c.isDrawByFiftyMoves&&c.isDrawByFiftyMoves())s+=' · <small class="muted">50 mosse (qui puoi continuare)</small>';
 return s}
function tkPanel(){const b=q('#ctkpane');if(!b||!TK.on||!TK.c)return;const H=tkHist(),behind=Math.max(0,HIST.length-TK.baseLen);
 TK.sig=[H.length,TK.redo.length,HIST.length,G.status].join('|');
 let mv='';H.forEach((m,i)=>{const wh=m.color==='w',num=+m.before.split(' ')[5];if(wh)mv+=`<span class="mn">${num}.</span>`;else if(i===0)mv+=`<span class="mn">${num}…</span>`;
  mv+=`<button class="mv${i===H.length-1?' cur':''}" data-tkj="${i+1}">${E(m.san)}</button>`});
 b.innerHTML=`<div class="ctkh"><b>🧠 Simulazione</b><p class="muted small">Muovi i pezzi di tutti e due i colori per provare le tue idee. <b>Non viene inviato niente</b> alla partita vera.</p></div>
  <div class="ctkst">${tkStatus()}</div>
  <div class="ctkmv">${mv||'<span class="muted small">Muovi un pezzo per iniziare la simulazione.</span>'}</div>
  <div class="ctkbtns"><button class="btn ghost sm" id="ctku" ${H.length?'':'disabled'}>↶ Annulla</button><button class="btn ghost sm" id="ctkr" ${TK.redo.length?'':'disabled'}>↷ Ripeti</button><button class="btn ghost sm ctkwide" id="ctkn">🔄 Ricomincia dalla posizione attuale</button></div>
  <p class="muted tiny">Partenza: dopo la mossa ${TK.baseLen} della partita${behind?` · <b>la partita è andata avanti di ${behind} ${behind===1?'mossa':'mosse'}</b>`:''}. Gli orologi in alto continuano a scorrere.</p>`;
 q('#ctku',b).onclick=()=>tkNav('prev');q('#ctkr',b).onclick=()=>tkNav('next');q('#ctkn',b).onclick=tkRestart;
 qa('[data-tkj]',b).forEach(x=>x.onclick=()=>tkJump(+x.dataset.tkj))}
/* gestione puntatore della scacchiera di prova: registrata PRIMA di boardEvents(), così quando il Thinking è acceso i gestori della partita vera non ricevono nulla */
function tkBind(){const b=q('#cbtk');if(!b)return;
 b.addEventListener('pointerdown',e=>{if(!TK.on)return;e.stopImmediatePropagation();if(promoAsk||e.__promoClosed)return;const sq=sqFromEvent(e);if(!sq)return;SND.unlock();
  if(e.button===2){TK.rdown=sq;return}if(e.button!==0)return;
  if(TK.marks.size||TK.arrows.length){TK.marks.clear();TK.arrows=[];tkArrows();qa('.csq.mark',b).forEach(x=>x.classList.remove('mark'))}
  const c=TK.c,p=c.get(sq);if(TK.sel&&TK.sel!==sq&&tkTry(TK.sel,sq))return;
  if(p&&p.color===c.turn()&&!tkOver()){TK.sel=sq;tkDraw();const el=q(`[data-sq="${sq}"] svg`,b);if(el){TK.drag={sq,el,x0:e.clientX,y0:e.clientY,moved:false};b.setPointerCapture&&b.setPointerCapture(e.pointerId)}}
  else{TK.sel=null;tkDraw()}});
 b.addEventListener('pointermove',e=>{if(!TK.on)return;e.stopImmediatePropagation();const d=TK.drag;if(!d)return;
  d.dx=e.clientX-d.x0;d.dy=e.clientY-d.y0;if(!d.moved&&Math.abs(d.dx)+Math.abs(d.dy)>3){d.moved=true;const el=d.el;if(el&&el.isConnected){el.style.transition='none';el.style.willChange='transform';el.style.zIndex=9;el.parentNode.style.zIndex=5;b.classList.add('dragging')}}
  if(d.moved&&!d.raf)d.raf=requestAnimationFrame(()=>{d.raf=0;const el=d.el;if(el&&el.isConnected&&TK.drag===d)el.style.transform=`translate3d(${d.dx}px,${d.dy}px,0) scale(1.12)`})},{passive:true});
 const up=e=>{if(!TK.on)return;e.stopImmediatePropagation();
  if(e.button===2&&TK.rdown){const sq=sqFromEvent(e);if(sq){if(sq===TK.rdown){TK.marks.has(sq)?TK.marks.delete(sq):TK.marks.add(sq);const el=q(`[data-sq="${sq}"]`,b);if(el)el.classList.toggle('mark')}
    else{const i=TK.arrows.findIndex(a=>a[0]===TK.rdown&&a[1]===sq);i>=0?TK.arrows.splice(i,1):TK.arrows.push([TK.rdown,sq]);tkArrows()}}TK.rdown=null;return}
  const d=TK.drag;if(!d)return;TK.drag=null;if(d.raf)cancelAnimationFrame(d.raf);b.classList.remove('dragging');if(d.el&&d.el.parentNode)d.el.parentNode.style.zIndex='';
  const sq=e.type==='pointercancel'?null:sqFromEvent(e);
  if(d.moved&&sq&&sq!==d.sq){if(!tkTry(d.sq,sq))tkDraw()}else if(d.moved){tkDraw()}else if(TK.later)tkDraw()};
 b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}
/* ---------- avvisi mentre sei nel Thinking: turno, fine partita, patta, sostituzione ---------- */
function tkBan(key,html,cls){let box=q('#ctkban');if(!box){box=document.createElement('div');box.id='ctkban';box.setAttribute('role','alert');document.body.appendChild(box)}
 let el=q(`[data-k="${key}"]`,box);if(!el){el=document.createElement('div');el.dataset.k=key;box.appendChild(el)}
 el.className='ctkb '+(cls||'');el.innerHTML=`<div class="ctkbt">${html}</div><button type="button" class="btn sm" data-tkback>↩ Torna alla partita</button>`;qa('[data-tkback]',el).forEach(b=>b.onclick=tkExit)}
function tkBanTick(){if(!TK.on)return;const el=q('#ctkban [data-k="turn"]');if(!el)return;const mc=myColor();if(!mc){return}
 if(G.status!=='active'||G.fen.split(' ')[1]!==mc){el.remove();return}
 const ms=clockMs(mc),urg=ms!=null&&ms<20000;el.classList.toggle('urgent',urg);const sp=q('#ctkms',el);if(sp)sp.textContent=urg?` · ⏱ ti restano ${Math.max(0,Math.ceil(ms/1000))}s!`:''}
function tkEndText(){const r=G.result;return G.status==='aborted'?'Partita annullata':r==='1/2-1/2'?`Patta ${E(REASON[G.reason]||'')}`:`Vince <b>${E(nameOf(r==='1-0'?G.white_did:G.black_did))}</b> ${E(REASON[G.reason]||'')}`}
function tkLiveEvent(prevMoves,prevStatus,prevDraw){if(!TK.on||!G)return;const n=(G.moves||[]).length,mc=myColor();
 if(G.status==='active'&&n>prevMoves){const m=HIST[n-1],san=m?E(m.san):'';
  if(mc&&m&&m.color!==mc&&G.fen.split(' ')[1]===mc)tkBan('turn',`<b>🔔 È il tuo turno</b><span>${E(nameOf(mc==='w'?G.black_did:G.white_did))} ha giocato <b>${san}</b><span id="ctkms"></span></span>`,'');
  else if(!mc&&m)tkBan('move',`<b>👀 Nuova mossa: ${san}</b><span>Tocca ${G.fen.split(' ')[1]==='w'?'al Bianco':'al Nero'}</span>`,'info');
  tkBanTick()}
 if((G.status==='over'||G.status==='aborted')&&prevStatus!=='over'&&prevStatus!=='aborted'){const t=q('#ctkban [data-k="turn"]');if(t)t.remove();tkBan('end',`<b>🏁 Partita finita</b><span>${tkEndText()}</span>`,'end');SND.notify()}
 if(G.status==='active'&&G.draw_offer&&me&&G.draw_offer!==me.id&&G.draw_offer!==prevDraw){tkBan('draw',`<b>🤝 Proposta di patta</b><span>${E(nameOf(mc==='w'?G.black_did:G.white_did))} propone la patta</span>`,'info');SND.notify()}
 const mine=(G.subs||[]).filter(r=>(r.by_spec&&r.player===myDid&&isPlayer())||(!r.by_spec&&r.spec===myDid)).map(r=>r.id).join(',');
 if(mine&&mine!==TK.subSig){const r=(G.subs||[]).find(x=>String(x.id)===mine.split(',')[0]);tkBan('sub',`<b>🔄 Richiesta di sostituzione</b><span>${r&&r.by_spec?E(nameOf(r.spec))+' vuole giocare al tuo posto':'Ti offrono un posto in partita'}</span>`,'info');SND.notify()}
 if(!mine){const s=q('#ctkban [data-k="sub"]');if(s)s.remove()}
 TK.subSig=mine;if(G.status==='active'&&!G.draw_offer){const d=q('#ctkban [data-k="draw"]');if(d)d.remove()}
 tkPanel()}
/* DESIGN: schede del pannello (Mosse · Chat · Spettatori) e menu ⚙ delle impostazioni */
let panelTab='mosse',chatUnread=0;
function setPanelTab(k){if(k==='think')k='mosse';panelTab=k;const g=q('#cgame');if(!g)return;
 qa('.cptab',g).forEach(b=>{const on=b.dataset.ptab===k;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
 qa('.cptane',g).forEach(s=>{s.hidden=s.dataset.pane!==k});
 if(k==='chat'){chatUnread=0;const b=q('#cbdg');if(b)b.hidden=true}
 tkPaneVis()}
function bindPanelTabs(){const g=q('#cgame');if(!g)return;
 qa('.cptab',g).forEach(b=>b.onclick=()=>setPanelTab(b.dataset.ptab));
 const gear=q('#cpgear',g),menu=q('#cpmenu',g);
 gear.onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden;gear.setAttribute('aria-expanded',!menu.hidden);gear.classList.toggle('on',!menu.hidden)};
 menu.onclick=e=>e.stopPropagation();
 if(!bindPanelTabs.k){bindPanelTabs.k=1;document.addEventListener('pointerdown',e=>{const m=q('#cpmenu');if(m&&!m.hidden&&!m.contains(e.target)&&e.target.id!=='cpgear'){m.hidden=true;const gg=q('#cpgear');if(gg){gg.setAttribute('aria-expanded','false');gg.classList.remove('on')}}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=q('#cpmenu');if(m)m.hidden=true}})}
 setPanelTab(panelTab)}
function chatPing(list){if(panelTab==='chat'||chatMuted)return;const room=myRoom(),n=list.filter(m=>m.user_id!==(me&&me.id)&&(m.room||'p')===room).length;if(!n)return;
 chatUnread+=n;const b=q('#cbdg');if(b){b.hidden=false;b.textContent=chatUnread>9?'9+':chatUnread}}
/* PATCH 5.1: barre del volume colorate */
function paintRange(el,v){if(el)el.style.setProperty('--v',Math.round((+v)*100)+'%')}
/* PATCH 5.1.5: tema scuro della scacchiera, si può cambiare anche in partita e resta salvato */
function applyBoardTheme(){document.body.classList.toggle('cbtema-dark',boardDark);const b=q('#ctema');if(b){b.classList.toggle('on',boardDark);b.title=boardDark?'Tema chiaro della scacchiera':'Tema scuro della scacchiera';b.setAttribute('aria-pressed',boardDark?'true':'false');b.setAttribute('aria-label',b.title)}}
function toggleBoardTheme(){boardDark=!boardDark;localStorage.chess_board=boardDark?'dark':'light';applyBoardTheme();toast(boardDark?'Tema scuro':'Tema chiaro')}
applyBoardTheme();
/* PATCH 5.1: schermo intero (tasto ⛶ o F, Esc per uscire) */
function toggleFull(){const g=q('#cgame');if(!g)return;if(document.fullscreenElement||g.classList.contains('cfs-fb')){exitFull();return}
 const fb=()=>{g.classList.add('cfs','cfs-fb');document.body.classList.add('cfsbody');fsExitBtn(true)};
 if(!document.fullscreenEnabled||!g.requestFullscreen||/iP(hone|ad|od)/.test(navigator.platform)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)){fb();return}
 try{const r=g.requestFullscreen();if(r&&r.then)r.then(()=>{if(!document.fullscreenElement)fb()}).catch(fb);else setTimeout(()=>{if(!document.fullscreenElement)fb()},300)}catch(e){fb()}}
function exitFull(){const g=q('#cgame');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(g)g.classList.remove('cfs','cfs-fb');document.body.classList.remove('cfsbody');fsExitBtn(false)}
function fsExitBtn(on){let b=q('#cfsx');if(!on){if(b)b.remove();return}if(b)return;b=document.createElement('button');b.id='cfsx';b.type='button';b.setAttribute('aria-label','Esci dallo schermo intero');b.textContent='✕';b.onclick=exitFull;document.body.appendChild(b)}
function navKey(e){if(view!=='game'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement&&document.activeElement.tagName||''))return;
 if(TK.on&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){tkNav(e.key==='ArrowLeft'?'prev':'next');e.preventDefault();return}
 if(e.key==='Escape'){if(TK.on){TK.sel=null;tkDraw()}if(pre){pre=null;sel=null;drawBoard()}const g=q('#cgame');if(g&&g.classList.contains('cfs-fb'))exitFull()}
 if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleFull();e.preventDefault();return}if(e.key==='ArrowLeft'){nav('prev');e.preventDefault()}if(e.key==='ArrowRight'){nav('next');e.preventDefault()}}
function nav(k){if(k==='full'){toggleFull();return}if(k==='flip'){flip=!flip;drawBoard();if(TK.on)tkDraw();drawBars();return}if(TK.on){tkNav(k);return}pvMode=null;const n=HIST.length;const was=ply;ply=k==='first'?0:k==='prev'?Math.max(0,ply-1):k==='next'?Math.min(n,ply+1):n;sel=null;if(k==='next'&&ply===was+1&&HIST[ply-1])anim=HIST[ply-1];drawBoard();drawMoves();drawAnal();
 if(k==='next'&&ply>0){const m=HIST[ply-1];m.captured?SND.capture(1):SND.move()}}


/* Animazioni di vittoria (scacco matto). Oggi c'è solo "default". In futuro se ne possono
   sbloccare altre (come cornici ed effetti) e sceglierle: basta aggiungere una voce a WIN_ANIMS
   e far restituire chosenWinAnim() l'id scelto. Non c'è ancora lo sblocco. */
const WIN_ANIMS={
  default:{
    id:'default',name:'Classica',duration:2600,
    play(ctx){defaultMatePlay(ctx)},
    stop:stopMateOverlay
  }
};
function chosenWinAnim(){return WIN_ANIMS.default}
let mateFx=null,matePlayed='';
function kingSq(color,pos){pos=pos||posAt(HIST.length);for(let y=1;y<=8;y++)for(const f of FILES){const sq=f+y,p=pos.get(sq);if(p&&p.type==='k'&&p.color===color)return sq}return null}
function stopMateOverlay(){if(mateFx&&mateFx.tms)mateFx.tms.forEach(clearTimeout);const el=q('#cmate');if(el)el.remove()}
function playWinAnim(youWin){if(!G||matePlayed===G.id)return;matePlayed=G.id;
  const anim=chosenWinAnim()||WIN_ANIMS.default,wSide=G.result==='1-0'?'w':'b',lSide=wSide==='w'?'b':'w';
  const ctx={youWin,winnerDid:wSide==='w'?G.white_did:G.black_did,winSq:kingSq(wSide),loseSq:kingSq(lSide),result:G.result,id:G.id};
  stopMateOverlay();
  mateFx={win:ctx.winSq,lose:ctx.loseSq,id:G.id,tms:[],settled:false,stop:anim.stop};
  drawBoard();
  anim.play(ctx);
  if(SND.mate)SND.mate(youWin);else SND.end(youWin)}
function defaultMatePlay(ctx){const wrap=q('.cbwrap');if(!wrap)return;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches||fast;
  const old=q('#cmate');if(old)old.remove();
  const later=(fn,ms)=>{if(!mateFx)return;mateFx.tms.push(setTimeout(fn,ms))};
  const close=()=>{const el=q('#cmate');if(!el||!el.isConnected)return;el.classList.add('out');setTimeout(()=>el.remove(),280)};
  const show=()=>{if(!G||G.id!==ctx.id||!q('.cbwrap'))return;
    const el=document.createElement('div');el.id='cmate';el.className='cmate'+(reduced?' reduced':'');
    el.setAttribute('role','dialog');el.setAttribute('aria-label','Scacco matto');
    const burst=reduced?'':Array.from({length:28},(_,i)=>`<i style="--i:${i};--x:${((i*37)%100)-50}%;--r:${(i*47)%360}deg;--d:${(i%8)*.04}s;--c:${['#ff5fa2','#c86cf5','#5fd3ea','#facc15','#fff'][i%5]}"></i>`).join('');
    const who=ctx.winnerDid?nameOf(ctx.winnerDid):(ctx.result==='1-0'?'Bianco':'Nero');
    el.innerHTML=`<div class="cmate-burst" aria-hidden="true">${burst}</div><div class="cmate-card"><p class="label">Fine della partita</p><h3>Scacco matto!</h3><p>${ctx.youWin===true?'Hai vinto tu.':'Vince <b>'+E(who)+'</b>.'}</p></div>`;
    el.onclick=close;q('.cbwrap').appendChild(el)};
  if(reduced)show();else later(show,400);
  later(close,reduced?1800:(WIN_ANIMS.default.duration||2600));
  later(()=>{if(mateFx&&mateFx.id===ctx.id){mateFx.settled=true;drawBoard()}},reduced?0:800);
}
/* applica lo stato del server */
function apply(g,first){if(!g||!G||g.id!==G.id)return;
 if(g.status==='voting'&&g.vote&&!g.vote.dl&&isPlayer()&&!(g.vote.ready||{})[me.id]&&readySent!==g.id){readySent=g.id;rpc('chess_ready',{p_id:g.id}).then(apply,()=>{readySent=''})}const prevMoves=(G.moves||[]).length,prevStatus=G.status,prevDraw=G.draw_offer;
 if(!first&&Date.parse(g.updated_at)<Date.parse(G.updated_at))return;
 const hadColors=!!G.white_did;G={...G,...g};const n=(G.moves||[]).length;if(!hadColors&&G.white_did&&myColor())flip=myColor()==='b';
 if(n!==HIST.length||first){const atEnd=ply>=HIST.length;HIST=rebuild();if(atEnd||first)ply=HIST.length;
  if(!first&&n>prevMoves)afterMoveFx(HIST[n-1],n-1)}
 if(!first&&prevStatus!=='over'&&G.status==='over'){const mc=myColor(),win=G.result==='1/2-1/2'?null:(G.result==='1-0')===(mc==='w');
  const endFx=()=>{if(G.reason==='scaccomatto')playWinAnim(mc?win:null);else SND.end(mc?win:null)};if(TK.on)TK.endFx=endFx;else endFx();loadRatings(true).then(drawBars)}
 if(G.status==='active'&&startPlayed!==G.id&&now()>=Date.parse(G.turn_since)-200&&prevStatus!=='active'&&!first){startPlayed=G.id;SND.start()}
 /* PATCH 5.1: sostituzione giocatore ⇄ spettatore: se il mio ruolo cambia ricostruisco la pagina */
 const rk=roleKey();if(!first&&rk!==lastRole){const was=lastRole;lastRole=rk;tkReset(true);sel=null;pre=null;if(myColor())flip=myColor()==='b';buildGame();if(me)loadChat();
  if(was.startsWith('s')&&isPlayer()){SND.notify();toast('🔄 Ora giochi tu!')}else if(was.startsWith('p')&&!isPlayer())toast('🔄 Ora guardi la partita da spettatore')}
 if(G.status!=='active')pre=null;
 if(TK.on)tkLiveEvent(prevMoves,prevStatus,prevDraw);
 drawAll();
 /* PATCH 5.1: pre-mossa: parte appena tocca a te, se è ancora valida */
 if(pre&&G.status==='active'&&myColor()===G.fen.split(' ')[1]&&ply===HIST.length&&now()>=Date.parse(G.turn_since)){const pm=pre;pre=null;
  const c=posAt(HIST.length),ok=c.moves({square:pm.from,verbose:true}).find(m=>m.to===pm.to);if(ok&&!(ok.promotion&&!pm.promo))send(pm.from+pm.to+(ok.promotion?pm.promo:''));else drawBoard()}}
function afterMoveFx(m,i,noAnim){if(!m)return;const side=m.color;if(!noAnim)anim=m;
 if(m.captured){combo[side]=(combo[side]||0)+1;SND.capture(combo[side]);if(combo[side]>=2)comboFx(combo[side],m.to)}else{combo[side]=0;m.flags.includes('k')||m.flags.includes('q')?SND.castle():SND.move()}
 if(m.san.includes('+'))setTimeout(SND.check,120)}
function comboFx(n,sq){const b=q('#cb');if(!b||fast)return;const el=document.createElement('div');el.className='ccombo l'+Math.min(n,5);el.textContent=['','','DOPPIA!','TRIPLA!','QUADRUPLA!','MASSACRO!'][Math.min(n,5)]+(n>5?' ×'+n:'');
 const [x,y]=sqXY(sq);el.style.left=(x+.5)*12.5+'%';el.style.top=(y+.5)*12.5+'%';b.appendChild(el);setTimeout(()=>el.remove(),1400)}
function drawAll(){drawBars();drawBoard();drawMoves();drawStatus();drawActs();drawOverlay();drawAnal();drawWatch();tkSync();if(me&&G){const t=JSON.stringify([G.spec_talk_off||{},G.status,G.white]);if(t!==drawAll.t){drawAll.t=t;renderChat()}}}

/* ---------- scacchiera ---------- */
const FILES='abcdefgh';
const sqXY=sq=>{let x=FILES.indexOf(sq[0]),y=8-+sq[1];if(flip){x=7-x;y=7-y}return[x,y]};
const xySq=(x,y)=>{if(flip){x=7-x;y=7-y}return FILES[x]+(8-y)};
function posAt(n){const c=new Chess(G.start_fen);for(let i=0;i<n&&i<HIST.length;i++)c.move(HIST[i].san);return c}
/* PATCH 5.1: pre-mosse (solo dal vivo, quando tocca all'altro) */
const preOn=c=>!pvMode&&G.mode==='live'&&G.status==='active'&&ply===HIST.length&&!!myColor()&&myColor()!==c.turn();
function preLegal(sq){const mc=myColor(),c=posAt(HIST.length),p=c.get(sq);if(!p||p.color!==mc)return[];
 /* PATCH 5.1.3: come chess.com la pre-mossa può andare su qualsiasi casella che il pezzo raggiungerebbe se la strada fosse libera,
    anche dove ora c'è un pezzo (tuo o dell'altro). Quando tocca a te si controlla se è davvero valida, altrimenti si annulla. */
 const x0=FILES.indexOf(sq[0]),y0=+sq[1]-1,L=[],add=(x,y)=>{if(x<0||x>7||y<0||y>7)return;const t=FILES[x]+(y+1);if(t!==sq&&!L.some(m=>m.to===t))L.push({from:sq,to:t,promotion:p.type==='p'&&(y===7||y===0)?'q':undefined})};
 const ray=(dx,dy)=>{for(let k=1;k<8;k++)add(x0+dx*k,y0+dy*k)};
 if(p.type==='n')[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(([a,b])=>add(x0+a,y0+b));
 else if(p.type==='k'){for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(a||b)add(x0+a,y0+b);const home=mc==='w'?0:7;if(x0===4&&y0===home){add(6,home);add(2,home)}}
 else if(p.type==='p'){const d=mc==='w'?1:-1,start=mc==='w'?1:6;add(x0,y0+d);if(y0===start)add(x0,y0+2*d);add(x0-1,y0+d);add(x0+1,y0+d)}
 else{const dirs=p.type==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:p.type==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];dirs.forEach(([a,b])=>ray(a,b))}
 return L}
let animDone='';
function playAnim(b,m){if(fast||!m)return;const k=m.from+m.to+'@'+ply;if(animDone===k)return;animDone=k;
 const mv=(from,to)=>{const el=q(`[data-sq="${to}"] svg`,b);if(!el||!el.animate)return;const [fx,fy]=sqXY(from),[tx,ty]=sqXY(to);
  const W=b.clientWidth/8;el.animate([{transform:`translate(${(fx-tx)*W}px,${(fy-ty)*W}px)`},{transform:'translate(0,0)'}],{duration:110,easing:'cubic-bezier(.2,.7,.3,1)'})};
 mv(m.from,m.to);
 if(m.flags&&(m.flags.includes('k')||m.flags.includes('q'))){const r=m.from[1];m.flags.includes('k')?mv('h'+r,'f'+r):mv('a'+r,'d'+r)}
 if(m.captured){const sqEl=q(`[data-sq="${m.to}"]`,b);if(sqEl){const fx=document.createElement('i');fx.className='cburst';fx.innerHTML='<b></b><b></b><b></b><b></b><b></b><b></b>';sqEl.appendChild(fx);setTimeout(()=>fx.remove(),520)}}}
let drawLater=false;
function drawBoard(){const b=q('#cb');if(!b)return;if(drag&&drag.moved){drawLater=true;return}drawLater=false;const c=pvMode?pvMode.c:posAt(ply),last=pvMode?pvMode.last:HIST[ply-1],inCheck=c.inCheck(),turn=c.turn();
 const live=!pvMode&&ply===HIST.length&&G.status==='active'&&myColor()===turn&&now()>=Date.parse(G.turn_since);
 const pm=preOn(c);if(!pm&&!live&&pre&&G.status!=='active')pre=null;
 const legal=sel&&live?c.moves({square:sel,verbose:true}):sel&&pm?preLegal(sel):[];
 const topDid=isTop(G.white_did,G.mode)?'w':isTop(G.black_did,G.mode)?'b':'';
 let h='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const sq=xySq(x,y),p=c.get(sq),dark=(x+y)%2===1;
  const cls=['csq',dark?'d':'l'];if(last&&(sq===last.from||sq===last.to))cls.push('last');if(sel===sq)cls.push('sel');if(marks.has(sq))cls.push('mark');if(pre&&(sq===pre.from||sq===pre.to))cls.push('pre');
  if(inCheck&&p&&p.type==='k'&&p.color===turn)cls.push('chk');if(mateFx&&ply===HIST.length&&!pvMode){if(sq===mateFx.lose)cls.push('cmate-lose'+(mateFx.settled?' cmate-settled':''));if(sq===mateFx.win)cls.push('cmate-win'+(mateFx.settled?' cmate-settled':''))}const mv=legal.find(m=>m.to===sq);if(mv)cls.push(p?'mvcap':'mvdot');
  h+=`<div class="${cls.join(' ')}" data-sq="${sq}">${y===7?`<i class="cf">${sq[0]}</i>`:''}${x===0?`<i class="cr">${sq[1]}</i>`:''}${p?PZ.svg(p.color,p.type,{staskys:p.type==='k'&&p.color===topDid}):''}</div>`}
 if(b.__h!==h){b.innerHTML=h;b.__h=h}b.classList.toggle('mine',live||pm);if(q('#cstat')&&G.status==='active')drawStatus();b.classList.toggle('premode',pm);
 if(anim&&!pvMode){const a=anim;anim=null;if(last&&a.from===last.from&&a.to===last.to)playAnim(b,a)}
 drawArrows()}
function drawArrows(){const s=q('#carr');if(!s||TK.on)return;let h='<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="rgba(255,120,40,.85)"/></marker><marker id="ahg" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="rgba(34,197,94,.9)"/></marker></defs>';
 const line=(a,b,g)=>{const [x1,y1]=sqXY(a),[x2,y2]=sqXY(b),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ex=x2+.5-dx/L*.38,ey=y2+.5-dy/L*.38;
  return`<line x1="${x1+.5}" y1="${y1+.5}" x2="${ex}" y2="${ey}" stroke="${g?'rgba(34,197,94,.85)':'rgba(255,120,40,.8)'}" stroke-width=".17" stroke-linecap="round" marker-end="url(#${g?'ahg':'ah'})"/>`};
 arrows.forEach(([a,b])=>h+=line(a,b));
 const an=bestArrow();if(an)h+=line(an[0],an[1],true);
 s.innerHTML=h}
function sqFromEvent(e){const b=((e&&e.currentTarget&&e.currentTarget.classList&&e.currentTarget.classList.contains('cboard'))?e.currentTarget:q('#cb')).getBoundingClientRect(),x=Math.floor((e.clientX-b.left)/b.width*8),y=Math.floor((e.clientY-b.top)/b.height*8);return x<0||y<0||x>7||y>7?null:xySq(x,y)}
function boardEvents(){const b=q('#cb'),w=q('.cbwrap');w.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('pointerdown',e=>{if(promoAsk||e.__promoClosed)return;const sq=sqFromEvent(e);if(!sq)return;SND.unlock();
  if(e.button===2){if(pre||(sel&&preOn(posAt(ply)))){pre=null;sel=null;drawBoard();rdown=null;return}rdown=sq;return}
  if(e.button!==0)return;if(marks.size||arrows.length){marks.clear();arrows=[];drawArrows();qa('.csq.mark',b).forEach(x=>x.classList.remove('mark'))}
  const c=posAt(ply),p=c.get(sq),mc=myColor(),live=ply===HIST.length&&G.status==='active'&&mc===c.turn()&&!pvMode;
  if(!live&&preOn(c)){/* pre-mossa */
   if(sel&&sel!==sq){const t=preLegal(sel).find(m=>m.to===sq);if(t){const f=sel;if(t.promotion){askPromo(f,sq,pp=>pp?placePre(f,sq,pp):(sel=null,drawBoard()))}else placePre(f,sq,'');return}}
   if(p&&p.color===mc){pre=null;sel=sq;drawBoard();const el=q(`[data-sq="${sq}"] svg`,b);if(el){drag={sq,el,x0:e.clientX,y0:e.clientY,moved:false,pre:true};b.setPointerCapture&&b.setPointerCapture(e.pointerId)}}
   else{sel=null;drawBoard()}return}
  if(!live)return;
  if(sel&&sel!==sq&&tryMove(sel,sq))return;
  if(p&&p.color===mc){sel=sq;drawBoard();const el=q(`[data-sq="${sq}"] svg`,b);if(el){drag={sq,el,x0:e.clientX,y0:e.clientY,moved:false};b.setPointerCapture&&b.setPointerCapture(e.pointerId)}}
  else{sel=null;drawBoard()}});
 /* PATCH 5.1.3: trascinamento fluido: niente transizioni, translate3d e un solo aggiornamento per fotogramma */
 b.addEventListener('pointermove',e=>{if(!drag)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[];const last=evs.length?evs[evs.length-1]:e;
  drag.dx=last.clientX-drag.x0;drag.dy=last.clientY-drag.y0;if(!drag.moved&&Math.abs(drag.dx)+Math.abs(drag.dy)>3){drag.moved=true;const el=drag.el;if(el&&el.isConnected){el.style.transition='none';el.style.willChange='transform';el.style.zIndex=9;el.parentNode.style.zIndex=5;b.classList.add('dragging')}}
  if(drag.moved&&!drag.raf)drag.raf=requestAnimationFrame(()=>{if(!drag)return;drag.raf=0;const el=drag.el;if(el&&el.isConnected)el.style.transform=`translate3d(${drag.dx}px,${drag.dy}px,0) scale(1.12)`})},{passive:true});
 b.addEventListener('pointerup',e=>{if(e.button===2&&rdown){const sq=sqFromEvent(e);if(sq){if(sq===rdown){marks.has(sq)?marks.delete(sq):marks.add(sq);q(`[data-sq="${sq}"]`,b).classList.toggle('mark')}
   else{const i=arrows.findIndex(a=>a[0]===rdown&&a[1]===sq);i>=0?arrows.splice(i,1):arrows.push([rdown,sq]);drawArrows()}}rdown=null;return}
  if(!drag)return;const d=drag;drag=null;if(d.raf)cancelAnimationFrame(d.raf);b.classList.remove('dragging');if(d.el&&d.el.parentNode)d.el.parentNode.style.zIndex='';const sq=sqFromEvent(e);if(drawLater)drawBoard();
  if(d.pre){if(d.moved&&sq&&sq!==d.sq){const t=preLegal(d.sq).find(m=>m.to===sq);if(t){if(t.promotion){askPromo(d.sq,sq,pp=>pp?placePre(d.sq,sq,pp):(sel=null,drawBoard()));return}placePre(d.sq,sq,'');return}sel=null}drawBoard();return}
  if(d.moved&&sq&&sq!==d.sq){dragDrop=true;const ok=tryMove(d.sq,sq);dragDrop=false;if(!ok)drawBoard()}else{const el=q(`[data-sq="${d.sq}"] svg`,b);if(el)el.style.transform=''}})}
function tryMove(from,to){const c=posAt(ply);const L=c.moves({square:from,verbose:true}).filter(m=>m.to===to);if(!L.length)return false;
 if(L.length>1||L[0].promotion){askPromo(from,to,pp=>{if(pp)send(from+to+pp);else{sel=null;drawBoard()}});return true}send(from+to);return true}
/* PATCH 5.1.4: promozione come chess.com: scegli tu il pezzo (niente più regina automatica), anche nelle pre-mosse.
   Colonna sopra la casella d'arrivo; Esc, ✕ o un clic fuori annullano. Tasti: Q/D regina, R/T torre, B/A alfiere, N/C cavallo. */
let promoAsk=null;
function closePromo(v){const a=promoAsk;if(!a)return;promoAsk=null;const el=q('#cpromo');if(el)el.remove();removeEventListener('keydown',promoKey,true);document.removeEventListener('pointerdown',promoOut,true);a.cb(v||null)}
function promoKey(e){if(!promoAsk)return;const k=e.key==='Escape'?'':{q:'q',d:'q',r:'r',t:'r',b:'b',a:'b',n:'n',c:'n'}[(e.key||'').toLowerCase()];if(k===undefined)return;e.preventDefault();e.stopPropagation();closePromo(k)}
function promoOut(e){const el=q('#cpromo .cpcol');if(promoAsk&&el&&!el.contains(e.target)){e.__promoClosed=true;closePromo(null)}}
function askPromo(from,to,cb,col){closePromo(null);const w=q('.cbwrap');if(!w){cb(null);return}const mc=col||myColor()||(to[1]==='8'?'w':'b'),[x,y]=sqXY(to),down=y<4;
 const T={q:'Regina',r:'Torre',b:'Alfiere',n:'Cavallo'},el=document.createElement('div');el.id='cpromo';
 el.innerHTML=`<div class="cpcol${down?'':' up'}" style="left:${x*12.5}%;${down?'top:'+y*12.5:'bottom:'+(7-y)*12.5}%">${['q','r','b','n'].map(t=>`<button type="button" data-pp="${t}" title="${T[t]}" aria-label="Promuovi a ${T[t]}">${PZ.svg(mc,t)}</button>`).join('')}<button type="button" class="x" data-pp="" title="Annulla (Esc)" aria-label="Annulla">✕</button></div>`;
 w.appendChild(el);promoAsk={from,to,cb};qa('[data-pp]',el).forEach(b=>b.onclick=ev=>{ev.stopPropagation();closePromo(b.dataset.pp)});
 addEventListener('keydown',promoKey,true);setTimeout(()=>{if(promoAsk)document.addEventListener('pointerdown',promoOut,true)},0)}
function placePre(from,to,pp){sel=null;const c=posAt(ply);
 if(preOn(c)){pre={from,to,promo:pp||''};drawBoard();return}
 /* nel frattempo è toccato a te: se la mossa è valida la giochi subito */
 const h=posAt(HIST.length);if(ply===HIST.length&&G.status==='active'&&myColor()===h.turn()&&now()>=Date.parse(G.turn_since)){const ok=h.moves({square:from,verbose:true}).find(m=>m.to===to);if(ok&&!(ok.promotion&&!pp)){send(from+to+(ok.promotion?pp:''));return}}
 drawBoard()}
let dragDrop=false;
async function send(uci){if(TK.on)return;sel=null;const nd=dragDrop;const c=posAt(HIST.length);let m;try{m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]})}catch(e){return}
 /* subito sulla scacchiera, poi conferma del server */
 const keep=G;G={...G,moves:[...G.moves,uci],fen:c.fen(),turn_since:new Date(now()).toISOString()};HIST.push(m);ply=HIST.length;afterMoveFx(m,0,nd);if(nd)animDone=m.from+m.to+'@'+ply;drawAll();
 try{const r=await moveRetry(keep,uci);G=keep;apply(r,false);HIST=rebuild();ply=HIST.length;drawAll()}
 catch(e){toast(isTransient(e)?'Mossa non salvata, riprova':errMsg(e),true);G=keep;HIST=rebuild();ply=HIST.length;drawAll();poll()}}
/* errori passeggeri (deadlock 40P01, serializzazione 40001, rete): la mossa si rimanda da sola prima di annullarla */
function isTransient(e){const c=String(e&&e.code||''),m=String(e&&e.message||'');
 return c==='40P01'||c==='40001'||c==='57014'||/deadlock|could not serialize|serialization|timeout|failed to fetch|networkerror|network request failed|load failed|bad gateway|service unavailable|gateway/i.test(m)}
async function moveRetry(g,uci){const wait=[150,350,700,1300];let last;
 for(let i=0;i<=wait.length;i++){
  try{return await rpc('chess_move',{p_id:g.id,p_uci:uci},TK_CAP)}
  catch(e){last=e;
   /* se un invio precedente era già arrivato al server, la mossa c'è: la si prende da lì */
   if(i>0){try{const s=await rpc('chess_get',{p_id:g.id});if((s.moves||[])[(g.moves||[]).length]===uci)return s}catch(x){}}
   if(!isTransient(e)||i===wait.length)throw e;
   await new Promise(ok=>setTimeout(ok,wait[i]))}}
 throw last}

/* ---------- barre giocatori, orologi, materiale ---------- */
function material(c){const cnt={w:{},b:{}};let s=0;c.board().flat().forEach(p=>{if(!p)return;cnt[p.color][p.type]=(cnt[p.color][p.type]||0)+1;s+=(p.color==='w'?1:-1)*VAL[p.type]});
 const START={p:8,n:2,b:2,r:2,q:1};const lost=col=>Object.entries(START).flatMap(([t,n])=>Array(Math.max(0,n-(cnt[col][t]||0))).fill(t));return{diff:s,lostW:lost('w'),lostB:lost('b')}}
function clockMs(side){if(G.mode!=='live'||G.wms==null)return null;let ms=side==='w'?G.wms:G.bms;const turn=G.fen.split(' ')[1];
 if(G.status==='active'&&turn===side&&(G.moves||[]).length>=2)ms-=Math.max(0,now()-Date.parse(G.turn_since));return Math.max(0,ms)}
/* PATCH 5.1: tempo per la prima mossa (30 s, poi la partita si annulla) e avversario disconnesso (perde dopo 75 s senza segnale) */
const firstLeft=()=>G&&G.mode==='live'&&G.status==='active'&&(G.moves||[]).length<2?Date.parse(G.turn_since)+30000-now():null;
function discLeft(side){if(!G||G.mode!=='live'||G.status!=='active'||(G.moves||[]).length<2)return null;const uid=side==='w'?G.white:G.black;if(!uid||(me&&uid===me.id))return null;
 const st=Date.parse(G.started_at||G.turn_since),seen=Math.max(Date.parse((G.seen||{})[uid]||0)||0,st);if(now()-seen<15000)return null;return Math.max(0,seen+75000-now())}
const fmtMs=ms=>{if(ms==null)return'';const s=ms/1000;if(s<60)return s.toFixed(1).replace('.',',')+' s';const m=Math.floor(s/60);return m+':'+String(Math.floor(s%60)).padStart(2,'0')};
const fmtClock=ms=>{if(ms==null)return'';const s=ms/1000;if(s<10)return s.toFixed(1);const m=Math.floor(s/60),r=Math.floor(s%60);return m+':'+String(r).padStart(2,'0')};
function corrLeft(){const left=Date.parse(G.turn_since)+3*864e5-now();if(left<=0)return'scaduto';const d=Math.floor(left/864e5),h=Math.floor(left%864e5/36e5),m=Math.floor(left%36e5/6e4);return d?`${d}g ${h}h`:h?`${h}h ${m}m`:`${m}m`}
function drawBars(){if(!q('#pbTop'))return;const bottom=flip?'b':'w',top=bottom==='w'?'b':'w',c=TK.on?TK.c:posAt(ply),mat=material(c);
 const bar=(side,el)=>{let did=side==='w'?G.white_did:G.black_did;if(!G.white_did){did=side===top?(G.challenger===(me&&me.id)?G.opponent_did:G.challenger_did):(me&&isPlayer()?myDid:G.opponent_did)}if(!did){el.innerHTML='';return}const turn=G.status==='active'&&G.fen.split(' ')[1]===side;
  const lost=side==='w'?mat.lostB:mat.lostW,adv=side==='w'?mat.diff:-mat.diff,d=G.elo&&G.elo[side];
  el.innerHTML=`${av(did)}<span class="cpn"><b>${E(nameOf(did))}${isTop(did,G.mode)?' '+kingIco():''}</b><small>${G.ranked?E(String(eloOf(did,G.mode))):'Amichevole'}${d&&d.delta!=null?` <em class="${d.delta>=0?'up':'down'}">${d.delta>=0?'+':''}${d.delta}</em>`:''}</small>
   <span class="ccap">${lost.map(t=>`<i>${PZ.svg(side==='w'?'b':'w',t)}</i>`).join('')}${adv>0?`<em>+${adv}</em>`:''}</span></span>
   <span class="cdisc" data-disc="${side}" hidden></span><span class="cclock${turn?' on':''}" data-side="${side}">${G.mode==='live'?fmtClock(clockMs(side)):turn?'⏳ '+corrLeft():''}</span>`;
  el.classList.toggle('turn',turn)};
 const sw=q('#cmsww'),tp=q('#pbTop');if(sw&&tp&&sw.parentNode===tp)tp.parentNode.insertBefore(sw,tp.nextSibling);
 bar(top,q('#pbTop'));bar(bottom,q('#pbBot'));cmsPlace();tickExtra()}
function tickExtra(){qa('[data-disc]').forEach(el=>{const l=discLeft(el.dataset.disc);el.hidden=l==null;if(l!=null)el.textContent=`⚠️ Disconnesso · perde tra ${Math.ceil(l/1000)}s`});
 const f=q('#cfirst');if(f){const l=firstLeft();if(l==null)f.remove();else f.textContent=Math.max(0,Math.ceil(l/1000))+'s'}}
function tickClock(){if(!G||view!=='game')return;tkBanTick();if(++ping%4===0){tickExtra();const fl=firstLeft();if(fl!=null&&fl<-1500&&ping%8===0)poll();const dl=[discLeft('w'),discLeft('b')].filter(x=>x!=null);if(dl.some(x=>x===0)&&ping%8===0)poll()}qa('.cclock').forEach(el=>{const s=el.dataset.side;if(G.mode==='live'){const ms=clockMs(s);el.textContent=fmtClock(ms);el.classList.toggle('low',ms!=null&&ms<20000);
  if(G.status==='active'&&ms===0)poll();if(s===myColor()&&ms!=null&&ms<20000&&!lowWarned&&G.status==='active'&&G.fen.split(' ')[1]===s){lowWarned=true;SND.low()}}});
 const ov=q('#cover');if(ov&&!ov.hidden){const bar=q('.cdl i',ov);if(bar){const dl=+bar.dataset.dl,tot=+bar.dataset.tot;const left=Math.max(0,dl-now());bar.style.width=(left/tot*100)+'%';const t=q('.cdl b',ov);if(t)t.textContent=Math.ceil(left/1000)+'s'}
  if(G.coin&&G.coin.res&&ovSig==='coinres'+G.coin.res&&now()>=Date.parse(G.coin.at)+3800)drawOverlay();const cd=q('[data-start]',ov);if(cd){const left=Date.parse(G.turn_since)-now();if(left<=0)drawOverlay();else cd.textContent=Math.ceil(left/1000)}}}

/* ---------- mosse, stato, pulsanti ---------- */
function drawMoves(){const b=q('#cmv');if(!b)return;let h='';for(let i=0;i<HIST.length;i+=2){h+=`<span class="mn">${i/2+1}.</span>${[i,i+1].map(j=>HIST[j]?`<button class="mv${ply===j+1?' cur':''}" data-ply="${j+1}">${clsIco(j)}${E(HIST[j].san)}${G.move_ms&&G.move_ms[j]!=null?`<small class="mt">${fmtMs(G.move_ms[j])}</small>`:''}</button>`:'<span></span>').join('')}`}
 b.innerHTML=h||'<span class="muted small">Ancora nessuna mossa.</span>';qa('[data-ply]',b).forEach(x=>x.onclick=()=>{pvMode=null;ply=+x.dataset.ply;drawBoard();drawMoves();drawAnal()});const c=q('.mv.cur',b);if(c){const t=c.offsetTop-b.offsetTop;if(t<b.scrollTop||t>b.scrollTop+b.clientHeight-30)b.scrollTop=t-b.clientHeight/2}}
function drawStatus(){const b=q('#cstat');if(!b)return;const mc=myColor(),turn=G.fen.split(' ')[1],W=nameOf(G.white_did),B=nameOf(G.black_did);let t='';
 const kind=`${G.mode==='live'?'⏱️ Dal vivo'+(G.tc_base?` · ${G.tc_base/60}${G.tc_inc?' | '+G.tc_inc:' min'}`:''):'✉️ Per corrispondenza · 3 giorni a mossa'} · ${G.ranked?'🏆 Ranked':'🤝 Amichevole'}`;
 if(G.status==='over'||G.status==='aborted'){const r=G.result;t=G.status==='aborted'?(G.reason==='prima mossa'?'Partita annullata · nessuna prima mossa in 30 secondi':'Partita annullata'):r==='1/2-1/2'?`Patta ${E(REASON[G.reason]||'')}`:`Vince <b>${E(r==='1-0'?W:B)}</b> ${E(REASON[G.reason]||'')}`}
 else if(G.status==='active')t=mc?(turn===mc?'<b>Tocca a te</b>':`Tocca a ${E(turn==='w'?W:B)}`):`Tocca al ${turn==='w'?'bianco':'nero'}`;
 else if(G.status==='link')t='In attesa che qualcuno apra il tuo link';else if(G.status==='invite')t='In attesa che la sfida venga accettata';else if(['voting','coin','tiebreak'].includes(G.status))t='Si sceglie il tempo…';else t=E(G.status);
 if(G.status==='active'&&posAt(HIST.length).inCheck())t+=' · <em class="cchk">Scacco!</em>';
 const fl=firstLeft();if(fl!=null&&now()>=Date.parse(G.turn_since))t+=` <span class="cfirstw">${turn===mc?'Fai la prima mossa':'Prima mossa'} entro <b id="cfirst">${Math.max(0,Math.ceil(fl/1000))}s</b> · il tempo parte dopo</span>`;
 if(pre)t+=` <span class="cprew">Pre-mossa pronta ${pre.from}→${pre.to} <small>(Esc o tasto destro per annullare)</small></span>`;
 b.innerHTML=`<small class="muted">${kind}</small><p>${t}</p>${G.status==='over'&&G.ranked&&G.elo&&G.elo.w?`<small class="muted">ELO: ${E(W)} ${G.elo.w.delta>=0?'+':''}${G.elo.w.delta} · ${E(B)} ${G.elo.b.delta>=0?'+':''}${G.elo.b.delta}${G.elo.repeat?` · vittoria n° ${G.elo.repeat+1} di fila contro la stessa persona (×${G.elo.factor})`:''}</small>`:''}`}
function drawActs(){const b=q('#cact');if(!b)return;const mc=myColor();if(!mc){b.innerHTML=G.status==='over'?'<button class="btn sm" id="cana">🔎 Analizza con Stockfish</button>':'';bindAna();return}
 const n=HIST.length,c=posAt(n),mat=material(c).diff*(mc==='w'?1:-1),turn=c.turn();
 if(G.status==='active'||['voting','coin','tiebreak'].includes(G.status)){
  const canAbort=n<2,offer=G.draw_offer&&G.draw_offer!==me.id,mine=G.draw_offer===me.id;
  let drawOk=true,drawWhy='';if(G.ranked&&G.mode==='live'){const w=clockMs('w'),bb=clockMs('b');if(w>=300000||bb>=300000){drawOk=false;drawWhy='Nelle ranked la patta si chiede solo quando a tutti e due restano meno di 5 minuti'}}
  else if(G.ranked&&n<80){drawOk=false;drawWhy='Nelle ranked per corrispondenza la patta si chiede dopo 40 mosse'}
  const resOk=!G.ranked||mat<=-6;
  b.innerHTML=G.status!=='active'?(canAbort?'<button class="btn ghost sm" id="cabort">Annulla partita</button>':''):`${offer?`<div class="coffer">🤝 ${E(nameOf(mc==='w'?G.black_did:G.white_did))} propone la patta <button class="btn sm" id="cdacc">Accetta</button><button class="btn ghost sm" id="cddec">No</button></div>`:''}
   ${canAbort?'<button class="btn ghost sm" id="cabort">Annulla partita</button>':''}
   <button class="btn ghost sm" id="cdraw" ${drawOk&&!mine?'':'disabled'} title="${E(drawWhy)}">${mine?'Patta proposta…':'½ Proponi patta'}</button>
   <button class="btn ghost sm" id="cres" ${resOk?'':'disabled'} title="${resOk?'':'Nelle ranked puoi arrenderti solo quando sei sotto di almeno 6 punti di materiale'}">🏳️ Arrenditi</button>
   ${!resOk||!drawOk?`<p class="muted tiny">${!resOk?`Resa: nelle ranked solo se sei sotto di 6 punti di materiale (ora ${mat>0?'+':''}${mat}). `:''}${!drawOk&&!canAbort?E(drawWhy)+'.':''}</p>`:''}`;
  const act=(id,fn)=>{const x=q('#'+id,b);if(x)x.onclick=fn};
  act('cabort',async()=>{if(!confirm('Annullare la partita? Non conta per l\'ELO.'))return;try{apply(await rpc('chess_abort',{p_id:G.id}))}catch(e){toast(errMsg(e),true)}});
  act('cdraw',async()=>{try{apply(await rpc('chess_draw',{p_id:G.id,p_action:'offer'}));toast('Patta proposta')}catch(e){toast(errMsg(e),true)}});
  act('cdacc',async()=>{try{apply(await rpc('chess_draw',{p_id:G.id,p_action:'accept'}))}catch(e){toast(errMsg(e),true)}});
  act('cddec',async()=>{try{apply(await rpc('chess_draw',{p_id:G.id,p_action:'decline'}))}catch(e){toast(errMsg(e),true)}});
  act('cres',async()=>{if(!confirm('Vuoi davvero arrenderti?'))return;try{apply(await rpc('chess_resign',{p_id:G.id}))}catch(e){toast(errMsg(e),true)}});
 }else if(G.status==='over'||G.status==='aborted'){const opp=G.challenger===me.id?G.opponent_did:G.challenger_did;
  b.innerHTML=`${G.status==='over'?'<button class="btn sm" id="cana">🔎 Analizza con Stockfish</button>':''}<button class="btn ghost sm" id="crev">↻ Rivincita</button>`;
  q('#crev',b).onclick=async()=>{try{const g=await rpc('chess_challenge',{p_did:opp,p_mode:G.mode,p_ranked:G.ranked});pingInvite(opp,g.id);toast('Rivincita inviata a '+nameOf(opp));openGame(g.id)}catch(e){toast(errMsg(e),true)}};bindAna()}
 else b.innerHTML=''}

/* ---------- finestre sopra la scacchiera: voto, moneta, spareggio, inizio, risultato ---------- */
let ovSig='';
function drawOverlay(){const o=q('#cover');if(!o)return;const st=G.status,mid=me&&me.id,other=G.challenger===mid?G.opponent:G.challenger,oDid=G.challenger===mid?G.opponent_did:G.challenger_did;
 const dl=(t,tot)=>`<div class="cdl"><i data-dl="${Date.parse(t)}" data-tot="${tot}"></i><b></b></div>`;
 let h='',sig=st+JSON.stringify([G.vote,G.coin,G.tiebreak,G.turn_since]);
 if(!isPlayer()&&st!=='invite'&&st!=='link'){if(['voting','coin','tiebreak'].includes(st))h='<div class="cmodal"><h3>Stanno scegliendo il tempo…</h3></div>'}
 else if(st==='link'||(st==='invite'&&!G.opponent)){const mine=G.challenger===mid;
  if(mine)h=`<div class="cmodal"><h3>Link di sfida pronto</h3><p class="muted">Aspetto che qualcuno apra il tuo link e accetti. Vale 24 ore.</p><p class="clinkurl" id="clinkurl">${E(linkUrl(G.id))}</p><button class="btn sm" data-x="copy">Copia link</button> <button class="btn ghost sm" data-x="cancel">Annulla sfida</button></div>`;
  else h=`<div class="cmodal"><h3>${E(nameOf(G.challenger_did))} ti sfida a scacchi!</h3><p class="muted">${G.mode==='live'?'⏱️ Dal vivo':'✉️ Per corrispondenza'} · ${G.ranked?'🏆 Ranked':'🤝 Amichevole'}</p>${mid?'<button class="btn sm" data-x="claim">Accetta</button> <button class="btn ghost sm" data-x="nclaim">Rifiuta</button>':'<button class="btn sm" data-x="login">Accedi con Discord</button>'}</div>`}
 else if(st==='invite')h=`<div class="cmodal"><h3>${G.challenger===mid?'Sfida inviata':'Ti hanno sfidato!'}</h3><p class="muted">${G.challenger===mid?`Aspetto che ${E(nameOf(oDid))} accetti…`:`${E(nameOf(oDid))} vuole giocare.`}</p>${G.challenger===mid?'<button class="btn ghost sm" data-x="cancel">Annulla sfida</button>':'<button class="btn sm" data-x="acc">Accetta</button> <button class="btn ghost sm" data-x="dec">Rifiuta</button>'}</div>`;
 else if(st==='voting'&&!(G.vote||{}).dl)h=`<div class="cmodal"><p class="label">Sfida accettata</p><h3>Aspetto ${E(nameOf(oDid))}…</h3><p class="muted small">Il voto del tempo (5 secondi) parte appena siete qui tutti e due.</p></div>`;
 else if(st==='voting'){const v=G.vote||{},mine=v.v&&v.v[mid],r=+v.r||1,prev=v.prev||{};
  h=`<div class="cmodal cvote"><p class="label">${r===2?'Secondo voto':'Voto del tempo'}</p><h3>${r===2?'Non eravate d\'accordo: rivotate!':'Quanto tempo?'}</h3>
   ${r===2?`<p class="muted small">${prev[mid]||prev[other]?`Tu: <b>${E(tcName(prev[mid]))}</b> · ${E(nameOf(oDid))}: <b>${E(tcName(prev[other]))}</b>.`:'Nessuno ha votato in tempo.'} Se non vi accordate decide ${G.ranked?'testa o croce':'testa o croce o un minigioco'}.</p>`:'<p class="muted small">Avete 5 secondi. Se scegliete uguale si parte subito.</p>'}
   <div class="ctcs">${TCS.map(([k,n,d])=>`<button data-tc="${k}" class="${mine===k?'on':''}" ${mine?'disabled':''}><b>${n}</b><small>${d}</small></button>`).join('')}</div>
   ${mine?`<p class="small">Hai votato <b>${E(tcName(mine))}</b>. Aspetto ${E(nameOf(oDid))}…</p>`:''}${dl(v.dl,5000)}</div>`;sig+=mine}
 else if(st==='coin'){const c=G.coin||{},res=c.res,mine=c.picks&&c.picks[mid];
  if(!res)h=`<div class="cmodal"><p class="label">Testa o croce</p><h3>${c.for==='minigame'?'Avete scelto minigiochi diversi':'Ancora in disaccordo!'}</h3><p class="muted small">Chi sceglie per primo si prende il lato. Chi vince decide ${c.for==='minigame'?'il minigioco':'il tempo'}.</p>
   <div class="ccoinpick"><button data-coin="testa">${coinFace('testa')}<b>Testa</b></button><button data-coin="croce">${coinFace('croce')}<b>Croce</b></button></div>${dl(c.dl,8000)}</div>`;
  else{const wm=c.winner===mid;h=`<div class="cmodal"><p class="label">Testa o croce</p><div class="ccoin flip-${res}" id="ccoin"><div class="f t">${coinFace('testa')}</div><div class="f c">${coinFace('croce')}</div></div>
   <h3 class="cres" style="animation-delay:2.4s">Esce ${res.toUpperCase()}!</h3><p class="cres small" style="animation-delay:2.6s">${mine?`Tu avevi <b>${E(mine)}</b>${c.first===mid?' (hai scelto per primo)':''}. `:''}${wm?'Hai vinto tu':'Vince '+E(nameOf(oDid))}: ${c.for==='minigame'?'si gioca a '+E((TB_GAMES[(G.tiebreak.games||{})[c.winner]]||['?'])[0]):'si gioca '+E(tcName((G.vote.last||{})[c.winner]||'10+0'))}.</p></div>`;
   if(ovSig!==sig)SND.coin()}}
 else if(st==='tiebreak'){const t=G.tiebreak||{};
  if(t.stage==='how'){const mine=t.how&&t.how[mid];h=`<div class="cmodal"><p class="label">Amichevole</p><h3>Come decidete il tempo?</h3><p class="muted small">Se tutti e due scegliete il minigioco, vi sfidate lì. Altrimenti testa o croce.</p>
   <div class="ctcs two"><button data-how="coin" class="${mine==='coin'?'on':''}" ${mine?'disabled':''}><b>🪙 Testa o croce</b></button><button data-how="minigame" class="${mine==='minigame'?'on':''}" ${mine?'disabled':''}><b>🎮 Sfida a un minigioco</b></button></div>${dl(t.dl,8000)}</div>`;sig+=mine}
  else if(t.stage==='pick'){const mine=t.games&&t.games[mid];h=`<div class="cmodal"><p class="label">Spareggio</p><h3>Quale minigioco?</h3><p class="muted small">Se scegliete giochi diversi decide testa o croce. I punteggi valgono anche nelle classifiche dei minigiochi!</p>
   <div class="ctbg">${Object.entries(TB_GAMES).map(([k,[n,d,i]])=>`<button data-tbg="${k}" class="${mine===k?'on':''}" ${mine?'disabled':''}><span>${i}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>${dl(t.dl,12000)}</div>`;sig+=mine}
  else if(t.stage==='play'){const g=TB_GAMES[t.game]||['?','',''],res=t.res||{},mine=res[mid],his=res[other];
   h=`<div class="cmodal"><p class="label">Spareggio · ${E(g[2])} ${E(g[0])}</p><h3>${E(g[1])}</h3>
    <p class="small">Tu: ${mine?'<b>fatto ✓</b>':'da giocare'} · ${E(nameOf(oDid))}: ${his?'<b>fatto ✓</b>':'sta giocando…'}</p>
    ${mine?'<p class="muted small">Aspetto l\'altro…</p>':`<a class="btn sm" target="_blank" rel="noopener" href="/giochi?duello=${G.id}&gioco=${t.game}">Gioca ora →</a><p class="muted tiny">Si apre in un'altra scheda: quando finisci torna qui. Hai 10 minuti.</p>`}${dl(t.dl,600000)}</div>`}
  else h='<div class="cmodal"><h3>Spareggio finito</h3></div>'}
 else if(st==='active'&&G.coin&&G.coin.res&&now()<Date.parse(G.coin.at)+3800&&!(G.moves||[]).length){const c=G.coin,res=c.res,mine=c.picks&&c.picks[mid],wm=c.winner===mid;sig='coinres'+res;
  h=`<div class="cmodal"><p class="label">Testa o croce</p><div class="ccoin flip-${res}"><div class="f t">${coinFace('testa')}</div><div class="f c">${coinFace('croce')}</div></div><h3 class="cres" style="animation-delay:2.3s">Esce ${res.toUpperCase()}!</h3><p class="cres small" style="animation-delay:2.5s">${mine?`Tu avevi <b>${E(mine)}</b>${c.first===mid?' (hai scelto per primo)':''}. `:''}${wm?'Hai vinto tu':'Vince '+E(nameOf(oDid))}: si gioca <b>${E(tcName((G.vote.last||{})[c.winner]||'10+0'))}</b>.</p></div>`;if(ovSig!==sig)SND.coin()}
 else if(st==='active'&&now()<Date.parse(G.turn_since)){const tc=G.tc_base?`${G.tc_base/60}${G.tc_inc?' | '+G.tc_inc:' minuti'}`:'';
  h=`<div class="cmodal"><p class="label">Si parte!</p><h3 class="cbig" data-start>${Math.ceil((Date.parse(G.turn_since)-now())/1000)}</h3>${G.tiebreak&&G.tiebreak.winner?`<p class="small">🎮 Spareggio a ${E((TB_GAMES[G.tiebreak.game]||['?'])[0])} vinto da <b>${G.tiebreak.winner===mid?'te':E(nameOf(oDid))}</b>${G.tiebreak.res?` (${Object.entries(G.tiebreak.res).map(([u,r])=>(u===mid?'tu ':E(nameOf(oDid))+' ')+(G.tiebreak.game==='reaction'?r.s+' ms':G.tiebreak.game==='snake'||G.tiebreak.game==='flappy'?Math.round(r.d/100)/10+' s':r.s)).join(' · ')})`:''}</p>`:''}<p class="small">${tc?'Tempo: <b>'+E(tc)+'</b> · ':''}${myColor()?`Hai il <b>${myColor()==='w'?'bianco':'nero'}</b>`:''}</p></div>`}
 else if(G.status==='over'&&isPlayer()&&HIST.length&&ovSig.startsWith('active')){h='';}
 if(sig===ovSig&&!!h===!o.hidden)return;ovSig=sig;
 o.hidden=!h;o.innerHTML=h;
 const on=(sel,fn)=>qa(sel,o).forEach(b=>b.onclick=()=>fn(b));
 on('[data-tc]',async b=>{qa('[data-tc]',o).forEach(x=>x.disabled=true);b.classList.add('on');try{apply(await rpc('chess_vote',{p_id:G.id,p_tc:b.dataset.tc}))}catch(e){toast(errMsg(e),true);poll()}});
 on('[data-coin]',async b=>{qa('[data-coin]',o).forEach(x=>x.disabled=true);try{apply(await rpc('chess_coin_pick',{p_id:G.id,p_side:b.dataset.coin}))}catch(e){toast(errMsg(e),true);poll()}});
 on('[data-how]',async b=>{try{apply(await rpc('chess_tiebreak',{p_id:G.id,p_what:'how',p_value:b.dataset.how}))}catch(e){toast(errMsg(e),true);poll()}});
 on('[data-tbg]',async b=>{try{apply(await rpc('chess_tiebreak',{p_id:G.id,p_what:'game',p_value:b.dataset.tbg}))}catch(e){toast(errMsg(e),true);poll()}});
 on('[data-x]',async b=>{try{const x=b.dataset.x;if(x==='copy'){copyLink(G.id);return}if(x==='login'){A.login();return}if(x==='nclaim'){history.replaceState(null,'','/scacchi');lobby();return}if(x==='claim'){apply(await rpc('chess_claim_link',{p_id:G.id}));return}apply(x==='cancel'?await rpc('chess_cancel',{p_id:G.id}):await rpc('chess_respond',{p_id:G.id,p_accept:x==='acc'}))}catch(e){toast(errMsg(e),true);poll()}})}
const tcName=k=>(TCS.find(t=>t[0]===k)||[0,k||'—'])[1];
function coinFace(s){return s==='testa'?'<span class="cface t"><img src="assets/icon-192.webp" alt=""></span>':`<span class="cface c">${PZ.svg('w','k')}</span>`}

/* ---------- chat ---------- */
async function loadChat(quiet){if(!me||!G)return;const {data}=await A.sb.from('chess_chat').select('*').eq('game_id',G.id).order('id').limit(300);const L=data||[];if(quiet&&L.length===chat.length)return;
 const roomNow=myRoom();if(quiet&&L.length>chat.length&&!chatMuted){const nw=L.slice(chat.length);if(nw.some(m=>m.user_id!==me.id&&(m.room||'p')===roomNow))SND.tick()}if(quiet&&L.length>chat.length)chatPing(L.slice(chat.length));chat=L;renderChat()}
function addChat(m){if(chat.some(x=>x.id===m.id))return;chat.push(m);renderChat();chatPing([m]);if(!chatMuted&&m.user_id!==me.id&&(m.room||'p')===myRoom())SND.tick()}
/* PATCH 5.1: stanze della chat. 'p' = con i giocatori, 's' = solo spettatori */
function myRoom(){if(isPlayer())return'p';if(!specTalk())return's';return chatRoom}
function renderChat(){const b=q('#cmsgs');if(!b||!me||!G)return;const pl=isPlayer(),room=myRoom(),talk=specTalk();
 const h=q('#cchath');if(h)h.textContent=pl?'Chat della partita':room==='s'?'Chat degli spettatori':'Chat con i giocatori';
 const tb=q('#ctabs');if(tb){tb.hidden=pl||!talk;if(!pl&&talk){tb.innerHTML=`<button class="chip${room==='p'?' on':''}" data-room="p">💬 Con i giocatori</button><button class="chip${room==='s'?' on':''}" data-room="s">👀 Spettatori</button>`;qa('[data-room]',tb).forEach(x=>x.onclick=()=>{chatRoom=x.dataset.room;renderChat()})}}
 const tk=q('#ctalk');if(tk){if(pl&&!G.ranked&&['active','voting','coin','tiebreak'].includes(G.status)){const off=!!(G.spec_talk_off||{})[me.id];
   tk.innerHTML=`<button class="chip${off?'':' on'}" id="cstalk" title="Puoi decidere da solo: se lo spegni gli spettatori scrivono solo nella loro chat">${off?'🔇 Gli spettatori non possono scriverci':'👀 Gli spettatori possono scriverci'}</button>${!off&&!talk?'<small class="muted tiny"> (l\'avversario li ha già silenziati)</small>':''}`;
   q('#cstalk').onclick=async()=>{try{apply(await rpc('chess_spec_talk',{p_id:G.id,p_off:!off}))}catch(e){toast(errMsg(e),true)}}}
  else if(pl&&G.ranked)tk.innerHTML='<small class="muted tiny">Ranked: gli spettatori hanno una chat tutta loro.</small>';
  else if(!pl&&G.ranked)tk.innerHTML='<small class="muted tiny">Nelle ranked gli spettatori non scrivono ai giocatori.</small>';else tk.innerHTML=''}
 const inp=q('#cin');if(inp)inp.placeholder=pl?'Scrivi…':room==='s'?'Scrivi agli altri spettatori…':'Scrivi ai giocatori…';
 if(chatMuted){b.innerHTML='<p class="muted small">Chat silenziata: non vedi i messaggi.</p>';return}
 const players=[G.challenger,G.opponent];
 b.innerHTML=chat.filter(m=>(m.room||'p')===room).map(m=>`<p class="${m.user_id===me.id?'mine':''}${players.includes(m.user_id)?'':' spec'}"><b>${players.includes(m.user_id)?'':'👀 '}${E(m.user_id===me.id?'Tu':nameOf(m.discord_id))}</b> ${E(m.body)}</p>`).join('')||`<p class="muted small">${pl?'Scrivi qualcosa al tuo avversario 👋':'Nessun messaggio ancora.'}</p>`;b.scrollTop=b.scrollHeight}

/* ---------- PATCH 5.1: chi sta guardando + sostituzioni (amichevoli) ---------- */
function drawWatch(){const b=q('#cwatch');if(!b)return;const W=(G.watchers||[]).filter(Boolean),pl=isPlayer(),act=G.status==='active';
 const subs=G.subs||[],used=+((G.subs_used||{})[myDid]||0),canSub=act&&!G.ranked&&me;
 const name=d=>E(nameOf(d));let h='';
 /* richieste in sospeso */
 subs.forEach(r=>{if(r.by_spec&&r.player===myDid&&pl)h+=`<div class="coffer csub">🔄 <b>${name(r.spec)}</b> vuole giocare al tuo posto <button class="btn sm" data-sa="${r.id}">Accetta</button><button class="btn ghost sm" data-sd="${r.id}">No</button></div>`;
  else if(!r.by_spec&&r.spec===myDid)h+=`<div class="coffer csub">🔄 <b>${name(r.player)}</b> ti offre il suo posto in partita <button class="btn sm" data-sa="${r.id}">Gioca</button><button class="btn ghost sm" data-sd="${r.id}">No</button></div>`;
  else if((r.by_spec&&r.spec===myDid)||(!r.by_spec&&r.player===myDid))h+=`<p class="muted small">⏳ Richiesta di sostituzione inviata a ${name(r.by_spec?r.player:r.spec)}…</p>`});
 const wt=q('.cptab[data-ptab="watch"]'),wn=q('#cptn');if(wt){wt.hidden=!W.length&&!h;if(wn){wn.hidden=!W.length;wn.textContent=W.length}}
 if(!W.length&&!h){b.innerHTML='';if(panelTab==='watch')setPanelTab('mosse');if(panelTab!=='watch')b.hidden=true;return}
 const pend=d=>subs.some(r=>(r.spec===myDid&&r.player===d)||(r.player===myDid&&r.spec===d));
 b.innerHTML=`<h4>👀 Stanno guardando <span class="cwn">${W.length}</span></h4>${h}<div class="cwl">${W.map(d=>`<div class="cwr">${av(d)}<span>${name(d)}${d===myDid?' <small class="muted">(tu)</small>':''}</span>${canSub&&pl&&d!==myDid&&!pend(d)?`<button class="chip" data-offer="${E(d)}" title="La partita continua dalla stessa posizione con lo stesso tempo">Fai giocare al mio posto</button>`:''}</div>`).join('')||'<p class="muted small">Nessuno</p>'}</div>
  ${canSub&&!pl&&W.includes(myDid)?`<div class="csubq"><small class="muted">Sostituisci un giocatore (te ne restano ${Math.max(0,2-used)} su 2):</small>${[G.white_did,G.black_did].map(d=>`<button class="chip" data-ask="${E(d)}" ${used>=2||subs.some(r=>r.spec===myDid)?'disabled':''}>Chiedi di sostituire ${name(d)}</button>`).join('')}</div>`:''}`;
 const go=(fn)=>async x=>{try{const r=await fn();if(r&&r.id)apply(r);else poll()}catch(e){toast(errMsg(e),true)}};
 qa('[data-offer]',b).forEach(x=>x.onclick=()=>go(()=>rpc('chess_sub_request',{p_id:G.id,p_did:x.dataset.offer}))().then(()=>toast('Proposta inviata')));
 qa('[data-ask]',b).forEach(x=>x.onclick=()=>go(()=>rpc('chess_sub_request',{p_id:G.id,p_did:x.dataset.ask}))().then(()=>toast('Richiesta inviata')));
 qa('[data-sa]',b).forEach(x=>x.onclick=()=>go(()=>rpc('chess_sub_answer',{p_req:+x.dataset.sa,p_accept:true}))());
 qa('[data-sd]',b).forEach(x=>x.onclick=()=>go(()=>rpc('chess_sub_answer',{p_req:+x.dataset.sd,p_accept:false}))())}

/* ---------- PATCH 5.1: musica lofi senza YouTube (brani CC0 nel sito, in ordine casuale, infinita) ---------- */
const LOFI=[['autumn','Autumn','HoliznaCC0'],['clouds','Clouds','HoliznaCC0'],['creature-comforts','Creature Comforts','HoliznaCC0'],['foggy-headed','Foggy Headed','HoliznaCC0'],['glad-to-be-stuck-inside','Glad To Be Stuck Inside','HoliznaCC0'],['morning-coffee','Morning Coffee','HoliznaCC0'],['new-shoes','New Shoes','HoliznaCC0'],['plants','Plants','HoliznaCC0'],['ramen','Ramen','HoliznaCC0'],['vintage','Vintage','HoliznaCC0'],['wifi-trasherino','WiFi Trasherino','Sudocolon']];
let lofiA=null,lofiQ=[],lofiCur=null;
const lofiVol=()=>{const v=parseFloat(localStorage.chess_lofi_vol);return isNaN(v)?.5:v};
function lofiNext(){if(!lofiQ.length){lofiQ=LOFI.map((_,i)=>i).sort(()=>Math.random()-.5);if(lofiCur!=null&&lofiQ[0]===lofiCur)lofiQ.push(lofiQ.shift())}
 lofiCur=lofiQ.shift();const t=LOFI[lofiCur];if(!lofiA){lofiA=new Audio();lofiA.preload='none';lofiA.onended=lofiNext;lofiA.onerror=()=>setTimeout(lofiNext,800)}
 lofiA.src='assets/lofi/'+t[0]+'.mp3';lofiA.volume=lofiVol();lofiA.play().catch(()=>{});lofiUI()}
function lofiUI(){const d=q('#clofip');if(!d)return;const t=lofiCur!=null?LOFI[lofiCur]:null;q('.ltrack',d).innerHTML=t?`<b>${E(t[1])}</b><small>${E(t[2])} · CC0</small>`:'';
 q('[data-l="pp"]',d).textContent=lofiA&&!lofiA.paused?'⏸':'▶';const v=lofiVol();q('.cvico',d).textContent=v===0?'🔇':v<.34?'🔈':v<.67?'🔉':'🔊';paintRange(q('.crange',d),v)}
function showLofi(play){if(fast){toast('Spegni la modalità veloce per la lofi');return}let d=q('#clofip');
 if(!d){d=document.createElement('div');d.id='clofip';d.innerHTML=`<div class="lhead"><span>🎧 Lofi · musica infinita</span><button aria-label="Chiudi" data-l="x">×</button></div>
  <div class="ltrack"></div><div class="lctl"><button data-l="pp" title="Play / pausa">▶</button><button data-l="nx" title="Prossimo brano">⏭</button>
  <div class="cvolw"><button class="cvico" data-l="mu" title="Muto"></button><input type="range" class="crange" min="0" max="1" step=".05" value="${lofiVol()}" aria-label="Volume lofi"></div></div>
  <small class="muted tiny">Brani CC0 (pubblico dominio) · <a href="assets/lofi/LICENZE.md" target="_blank" rel="noopener">licenze</a></small>`;document.body.appendChild(d);
  q('[data-l="x"]',d).onclick=()=>hideLofi();q('[data-l="nx"]',d).onclick=()=>lofiNext();
  q('[data-l="pp"]',d).onclick=()=>{if(!lofiA||lofiCur==null){lofiNext();return}lofiA.paused?lofiA.play().catch(()=>{}):lofiA.pause();setTimeout(lofiUI,50)};
  let lastV=lofiVol()||.5;q('[data-l="mu"]',d).onclick=()=>{const v=lofiVol();if(v>0)lastV=v;const nv=v>0?0:lastV;localStorage.chess_lofi_vol=nv;q('.crange',d).value=nv;if(lofiA)lofiA.volume=nv;lofiUI()};
  q('.crange',d).oninput=e=>{localStorage.chess_lofi_vol=e.target.value;if(lofiA)lofiA.volume=+e.target.value;lofiUI()}}
 const b=q('#clofi');if(b)b.classList.add('on');localStorage.chess_lofi='1';
 if(play!==false&&(!lofiA||lofiA.paused))lofiA&&lofiCur!=null?lofiA.play().catch(()=>{}):lofiNext();lofiUI()}
function toggleLofi(){if(q('#clofip')){hideLofi();return}showLofi(true)}
function hideLofi(keepPref){const d=q('#clofip');if(d)d.remove();if(lofiA)lofiA.pause();const b=q('#clofi');if(b)b.classList.remove('on');if(!keepPref)localStorage.chess_lofi='0'}

/* ---------- ANALISI (Stockfish nel browser) ---------- */
let SF=null;
function bindAna(){const b=q('#cana');if(b)b.onclick=runAnalysis}
const winPct=cp=>50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
const evCp=e=>e==null?0:e.mate!=null?(e.mate>0?10000-e.mate*10:-10000-e.mate*10):e.cp;
const CLS={geniale:['!!','#1baaa6','Geniale'],grande:['!','#5c8bb0','Grande mossa'],migliore:['★','#22c55e','Miglior mossa'],buona:['✓','#77915f','Buona'],
 imprecisione:['?!','#f7c045','Imprecisione'],errore:['?','#e6912c','Errore'],mancata:['✕','#ff7769','Mossa mancata'],blunder:['??','#fa412d','Blunder'],libro:['📖','#a88865','Da manuale']};
function clsIco(j){if(!analysis||!analysis.data[j])return'';const c=CLS[analysis.data[j].c];return c?`<i class="mcls" style="background:${c[1]}" title="${c[2]}">${c[0]}</i>`:''}
function bestArrow(){if(!analysis||pvMode||ply<1)return null;const a=analysis.data[ply-1];if(!a||!a.b||a.c==='migliore'||a.c==='geniale'||a.c==='grande'||a.c==='libro')return null;return[a.b.slice(0,2),a.b.slice(2,4)]}
function engine(){if(SF)return SF;const w=new Worker('assets/vendor/stockfish/stockfish-19-lite-single.js');let cb=null;
 w.onmessage=e=>{const l=String(e.data||'');if(cb)cb(l)};const send=c=>w.postMessage(c);
 SF={w,send,on:f=>cb=f};send('uci');send('setoption name MultiPV value 2');send('isready');return SF}
function evalPos(fen,depth){return new Promise(res=>{const S=engine();let info={},info2={};S.on(l=>{
  if(l.startsWith('info')&&l.includes(' pv ')){const mp=+(l.match(/multipv (\d+)/)||[0,1])[1],sc=l.match(/score (cp|mate) (-?\d+)/),pv=l.split(' pv ')[1];
   if(sc){const o={[sc[1]]:+sc[2],pv};if(mp===1)info=o;else info2=o}}
  else if(l.startsWith('bestmove')){res({best:l.split(' ')[1],e:info,e2:info2})}});
 S.send('position fen '+fen);S.send('go depth '+depth)})}
function isSacrifice(cAfter,m){/* il pezzo appena mosso può essere mangiato perdendo materiale? */
 if(m.piece==='p'||m.piece==='k')return false;const opp=cAfter.moves({verbose:true}).filter(x=>x.to===m.to);if(!opp.length)return false;
 const cheapest=Math.min(...opp.map(x=>VAL[x.piece]||0)),v=VAL[m.piece]+(0);const gained=m.captured?VAL[m.captured]:0;
 const defended=(()=>{const c2=new Chess(cAfter.fen());const t=opp[0];try{c2.move(t)}catch(e){return false}return c2.moves({verbose:true}).some(x=>x.to===m.to)})();
 return v-gained>=2&&(!defended||cheapest<v)}
async function runAnalysis(){if(TK.on){toast('Chiudi il Thinking per analizzare la partita',true);return}const box=q('#canal');box.hidden=false;const b=q('#cana');if(b)b.disabled=true;
 const n=HIST.length,depth=n>90?10:12;box.innerHTML=`<h4>Analisi di Stockfish</h4><div class="cprog"><i style="width:0"></i></div><p class="muted small" id="caprog">Stockfish gira sul tuo computer: ci vuole un po'…</p>`;
 const c=new Chess(G.start_fen),fens=[c.fen()];HIST.forEach(m=>{c.move(m.san);fens.push(c.fen())});
 const ev=[];for(let i=0;i<fens.length;i++){const cc=new Chess(fens[i]);if(cc.isGameOver()){ev.push({best:null,e:cc.isCheckmate()?{mate:0}:{cp:0},e2:{}});continue}
  ev.push(await evalPos(fens[i],depth));const p=Math.round((i+1)/fens.length*100);q('.cprog i',box).style.width=p+'%';q('#caprog',box).textContent=`Mossa ${i}/${n} · ${p}%`}
 /* valutazioni dal punto di vista del bianco */
 const W=i=>{const e=ev[i].e,side=new Chess(fens[i]).turn();if(e.mate===0)return side==='w'?-10000:10000;const v=evCp(e);return side==='w'?v:-v};
 const data=[];let accS={w:[],b:[]};
 for(let i=0;i<n;i++){const m=HIST[i],side=m.color,before=W(i),after=W(i+1),sgn=side==='w'?1:-1,wb=winPct(before*sgn),wa=winPct(after*sgn),loss=Math.max(0,wb-wa);
  const best=ev[i].best,isBest=best&&best===m.from+m.to+(m.promotion||'');let cls;
  const second=ev[i].e2&&(ev[i].e2.cp!=null||ev[i].e2.mate!=null)?winPct(evCp(ev[i].e2)):null,firstW=winPct(evCp(ev[i].e));
  if(i<6&&loss<3)cls='libro';
  else if(isBest||loss<1){const sac=isSacrifice(new Chess(fens[i+1]),m);
   if(sac&&wa>=50&&wb<97)cls='geniale';else if(isBest&&second!=null&&firstW-second>=15&&wa>=40)cls='grande';else cls='migliore'}
  else if(loss<5)cls='buona';
  else{const prev=data[i-1];const missed=prev&&['errore','blunder','mancata'].includes(prev.c)&&wb>=65;
   cls=missed&&loss>=10?'mancata':loss<10?'imprecisione':loss<20?'errore':'blunder'}
  const acc=Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*loss)-3.1669));accS[side].push(acc);
  data.push({c:cls,b:best||null,e:after,pv:isBest?null:(ev[i].e.pv||'').split(' ').slice(0,8).join(' ')})}
 const avg=L=>L.length?Math.round(L.reduce((a,b)=>a+b,0)/L.length*10)/10:null;
 analysis={data,acc_w:avg(accS.w),acc_b:avg(accS.b),ev:fens.map((f,i)=>W(i))};
 drawMoves();drawBoard();drawAnal();
 if(me&&(isPlayer()||true))A.sb.rpc('chess_save_analysis',{p_id:G.id,p_data:data,p_acc_w:analysis.acc_w,p_acc_b:analysis.acc_b,p_depth:depth}).then(()=>{},()=>{})}
async function loadSavedAnalysis(){if(!G||G.status!=='over')return;const {data}=await A.sb.from('chess_analysis').select('*').eq('game_id',G.id).order('created_at',{ascending:false}).limit(1);
 if(data&&data[0]&&Array.isArray(data[0].data)){const d=data[0].data;analysis={data:d,acc_w:+data[0].acc_w,acc_b:+data[0].acc_b,ev:[0,...d.map(x=>x.e)]};q('#canal').hidden=false;drawMoves();drawBoard();drawAnal()}}
function drawAnal(){const box=q('#canal'),bar=q('#ceval'),vb=q('#cverd');if(!box||!analysis){if(bar)bar.hidden=true;if(vb)vb.hidden=true;return}box.hidden=false;bar.hidden=false;
 const e=pvMode?pvMode.e:(analysis.ev[ply]||0),pct=Math.max(3,Math.min(97,winPct(e)));q('i',bar).style.height=(100-pct)+'%';
 q('b',bar).textContent=Math.abs(e)>=9000?'M':(e>0?'+':'')+(e/100).toFixed(1);bar.classList.toggle('flip',flip);
 const cnt=s=>{const o={};analysis.data.forEach((d,i)=>{if((i%2===0)===(s==='w'))o[d.c]=(o[d.c]||0)+1});return o},cw=cnt('w'),cb=cnt('b');
 const a=ply>0?analysis.data[ply-1]:null,m=HIST[ply-1];
 box.innerHTML=`<h4>Analisi di Stockfish</h4><div class="cacc"><div><b>${analysis.acc_w??'–'}%</b><small>${E(nameOf(G.white_did))}</small></div><span>Precisione</span><div><b>${analysis.acc_b??'–'}%</b><small>${E(nameOf(G.black_did))}</small></div></div>
  <table class="ctab">${Object.entries(CLS).map(([k,[i,c,n]])=>`<tr><td>${cw[k]||0}</td><td><i class="mcls" style="background:${c}">${i}</i> ${n}</td><td>${cb[k]||0}</td></tr>`).join('')}</table>`;
 /* PATCH 5.1: il giudizio della mossa e "meglio era" stanno nel riquadro delle mosse, sotto la lista */
 const vh=`${a&&m?`<div class="cnow"><p><i class="mcls" style="background:${CLS[a.c][1]}">${CLS[a.c][0]}</i> <b>${E(m.san)}</b> è ${E(CLS[a.c][2].toLowerCase())}</p>
   ${a.b&&!['migliore','geniale','grande','libro'].includes(a.c)?`<p class="small">Meglio era <b class="cbest">${E(sanOf(ply-1,a.b))}</b> (freccia verde).</p><button class="chip" id="cpv">${pvMode?'⏹ Torna alla partita':'▶ Guarda perché: continuazione di Stockfish'}</button>${pvMode?`<div class="cpvnav"><button data-pv="-1">◀</button><span>${pvMode.i}/${pvMode.L.length}</span><button data-pv="1">▶</button></div><p class="muted tiny">${E(pvMode.sans.slice(0,pvMode.i).join(' '))}</p>`:''}`:''}</div>`:'<p class="muted small">Scorri le mosse con ◀ ▶ (o le frecce della tastiera) per vedere il giudizio di ogni mossa.</p>'}`;
 if(vb){vb.hidden=false;vb.innerHTML=vh}else box.insertAdjacentHTML('beforeend',vh);const host=vb||box;
 const pv=q('#cpv',host);if(pv)pv.onclick=()=>{if(pvMode){pvMode=null}else{const L=(a.pv||a.b).split(' ').filter(Boolean),c=posAt(ply-1),sans=[];const t=new Chess(c.fen());for(const u of L){try{sans.push(t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch(e){break}}
  pvMode={L:L.slice(0,sans.length),sans,i:0,base:ply-1,c,last:null,e:analysis.ev[ply-1]};stepPv(1)}drawBoard();drawAnal()};
 qa('[data-pv]',host).forEach(x=>x.onclick=()=>{stepPv(+x.dataset.pv);drawBoard();drawAnal()})}
function stepPv(d){const p=pvMode;p.i=Math.max(0,Math.min(p.L.length,p.i+d));const c=posAt(p.base);let last=null;for(let i=0;i<p.i;i++){const u=p.L[i];last=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}p.c=c;p.last=last;if(last)last.captured?SND.capture(1):SND.move()}
function sanOf(i,u){try{return posAt(i).move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san}catch(e){return u}}


async function handleSfidaLink(id){
 try{await A.loadMembers()}catch(e){}
 const show=async(kind,g)=>{await lobby();linkModal(kind,g||{id})};
 let g=null;
 try{const r=await A.sb.from('chess_games').select('id,mode,ranked,status,challenger,opponent,challenger_did,opponent_did,created_at').eq('id',id).maybeSingle();g=r.data}catch(e){}
 if(!g){await show('missing');return}
 const expired=g.status==='expired'||((g.status==='link'||(g.status==='invite'&&!g.opponent))&&Date.now()-Date.parse(g.created_at)>24*3600*1000);
 if(expired){await show('expired',g);return}
 if(g.status==='cancelled'){await show('cancelled',g);return}
 const open=g.status==='link'||(g.status==='invite'&&!g.opponent);
 if(!open){if(me&&(g.challenger===me.id||g.opponent===me.id)){await openGame(g.id);return}await show('used',g);return}
 if(me&&g.challenger===me.id){await openGame(g.id);return}
 if(!me){await show('login',g);return}
 await show('accept',g)}
function linkModal(kind,g){

 const old=document.getElementById('clinkm');if(old)old.remove();
 const n=E(g&&g.challenger_did?nameOf(g.challenger_did):'Un membro'); /* escape: il nickname arriva dall'esterno */
 const meta=g?`${g.mode==='live'?'⏱️ Dal vivo':'✉️ Per corrispondenza'} · ${g.ranked?'🏆 Ranked':'🤝 Amichevole'}`:'';
 const msg={
  login:{h:`${n} ti sfida a scacchi!`,p:E(meta)+'<br>Accedi con Discord per accettare. Poi torni qui, sullo stesso link.',ok:'Accedi con Discord',no:''},
  accept:{h:`${n} ti sfida a scacchi!`,p:E(meta)+'<br>Il link vale 24 ore.',ok:'Accetta',no:'Rifiuta'},
  expired:{h:'Questo link è scaduto',p:'I link di sfida valgono 24 ore. Chiedi un link nuovo a chi ti ha sfidato.',ok:'',no:'Vai alla lobby'},
  cancelled:{h:'Questa sfida è stata annullata',p:'Chi ha creato il link lo ha ritirato.',ok:'',no:'Vai alla lobby'},
  used:{h:'Questa sfida è già stata accettata',p:'Qualcun altro ha già aperto questo link e ha accettato.',ok:'',no:'Vai alla lobby'},
  missing:{h:'Questo link non è valido',p:'Controlla di averlo copiato per intero, oppure chiedine uno nuovo.',ok:'',no:'Vai alla lobby'}
 }[kind];
 const d=document.createElement('div');d.id='clinkm';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.innerHTML=`<div class="ci"><button class="x" aria-label="Chiudi" title="Chiudi">×</button><div class="ck">♟️</div><h3>${msg.h}</h3><p>${msg.p}</p><div class="cb">${msg.ok?`<button class="ok">${msg.ok}</button>`:''}${msg.no?`<button class="no">${msg.no}</button>`:''}</div><p class="er" role="alert"></p></div>`;
 document.body.appendChild(d);
 const close=()=>{d.remove();if(kind!=='accept'&&kind!=='login'){history.replaceState(null,'','/scacchi')}};
 const goLobby=()=>{d.remove();history.replaceState(null,'','/scacchi')};
 d.querySelector('.x').onclick=kind==='login'||kind==='accept'?()=>d.remove():goLobby;
 const no=d.querySelector('.no');if(no)no.onclick=goLobby;
 const ok=d.querySelector('.ok'),er=d.querySelector('.er');
 if(ok&&kind==='login')ok.onclick=()=>A.login();
 if(ok&&kind==='accept')ok.onclick=async()=>{ok.disabled=true;if(no)no.disabled=true;er.textContent='';
  try{const r=await rpc('chess_claim_link',{p_id:g.id});d.remove();await openGame((r&&r.id)||g.id)}catch(e){er.textContent='⚠️ '+errMsg(e);ok.disabled=false;if(no)no.disabled=false}};
 try{window.STASKYS_CSND&&kind==='accept'&&window.STASKYS_CSND.notify()}catch(e){}
 const focus=d.querySelector('.ok')||d.querySelector('.no');if(focus)focus.focus()}
/* ---------- avvio ---------- */
A.ready.then(async()=>{me=A.user||null;myDid=me?A.profile(me).discord:'';if(A.sb&&me)A.loadMembers();else if(A.sb)A.loadMembers();
 if(!A.sb){root.innerHTML='<p class="muted">Scacchi in arrivo: il database non è collegato.</p>';return}
 try{if(me)A.sb.rpc('king_tick').then(()=>{},()=>{})}catch(e){}
 const sid=P.get('sfida');if(isSfidaId(sid)){await handleSfidaLink(sid);return}const gid=P.get('g');if(gid){await openGame(gid);if(G&&G.status==='over')loadSavedAnalysis()}else lobby()});

