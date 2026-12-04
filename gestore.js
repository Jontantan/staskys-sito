/* Staskys — look esclusivo del passaporto per il Gestore sito.
   Ispirato (non copiato) a Cyberpunk 2077: solo CSS e SVG disegnati qui.
   Niente sprite, loghi, font ufficiali o schermate dei giochi,
   e niente decorazioni copiate da Discord.
   Chi lo vede: il profilo di chi ha il ruolo Discord "Gestore sito" (quando c'è nei dati
   sincronizzati), oppure, finché il ruolo non esiste, l'account di Jonathan.
   Nessun altro può attivarlo da Personalizza o copiando un valore in site_profiles.
   Lo sfondo (foto o video) lo carica solo il Gestore; lo vedono tutti sul suo profilo. */
(function(){
const A=window.STASKYS,E=A.E,q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const JONATHAN='760448374196404236';
const ROLE_RE=/gestore\s*sito/i;
const STYLES=[
 {id:'neon',t:'Distretto neon',sub:'Cyberpunk 2077',sw:['#0a0a08','#FCEE0A','#00F0FF']}
];
const IDS=new Set(STYLES.map(s=>s.id));
const DEFAULT='neon';
const LS='staskys_gestore_look';
const LS_BG='staskys_gestore_bg';
const LS_AUD='staskys_gestore_bg_audio';
const OLD=['expedition','sottosuolo','fontana','campo'];
const BUCKET='gestore-bg';
const PUB=new RegExp('^https://otxtpwojvuyxksrsfpdl\\.supabase\\.co/storage/v1/object/public/gestore-bg/[^\\s"\'<>]{1,350}$');
const MAX=8*1024*1024;
const IMG_MIME=['image/jpeg','image/png','image/webp'];
const VID_MIME=['video/mp4','video/webm'];
const PENDING='Si attiva appena il database è aggiornato.';

function isGestore(u){
 if(!u||!u.did)return false;
 if((u.roleNames||[]).some(n=>ROLE_RE.test(String(n||''))))return true;
 if(ROLE_RE.test(String(u.role||'')))return true;
 return String(u.did)===JONATHAN}

function cleanId(v){v=String(v||'').toLowerCase();return IDS.has(v)?v:''}
function fromQuery(){
 try{const p=new URLSearchParams(location.search).get('gs');return cleanId(p)}catch(e){return ''}}
function fromStore(u){
 const a=cleanId(u&&u.gestoreLook);
 if(a)return a;
 try{return cleanId(localStorage.getItem(LS))}catch(e){return ''}}
function current(u){return fromQuery()||fromStore(u)||DEFAULT}

function safeUrl(u,allowBlob){
 u=String(u||'');
 if(allowBlob&&/^blob:/i.test(u)&&u.length<2000)return u;
 return PUB.test(u)?u:''}
function cleanBg(v,allowBlob){
 if(!v||typeof v!=='object')return null;
 const type=v.type==='video'?'video':v.type==='image'?'image':'';
 const url=safeUrl(v.url,!!allowBlob);
 if(!type||!url)return null;
 const poster=safeUrl(v.poster||'',!!allowBlob);
 const row=poster?{type,url,poster}:{type,url};
 if(v.hasAudio===true||v.hasAudio===false)row.hasAudio=v.hasAudio;
 return row}
function bgOf(u){
 const a=cleanBg(u&&u.gestoreBg,true);
 if(a)return a;
 try{return cleanBg(JSON.parse(localStorage.getItem(LS_BG)||'null'),true)}catch(e){return null}}
function pathOf(url){
 const s=String(url||''), m=s.match(/\/storage\/v1\/object\/public\/gestore-bg\/([^?#]+)/);
 return m?decodeURIComponent(m[1]):''}

const MARK=`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 16h5l3-7 2 14 3-7h7" fill="none" stroke="#FCEE0A" stroke-width="2.2" stroke-linecap="square"/></svg>`;

function dots(n,cls){return `<span class="${cls||'gs-bits'}">${Array.from({length:n},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</span>`}

function layers(){
 return `
  <div class="gs-scanlines"></div>
  <div class="gs-hex">${['1C','3A','F0','0A','7E','B2','FF','09','C4','E1','A0','5D','12','88','F7','2B'].map((h,i)=>`<em style="--i:${i}">${h}</em>`).join('')}</div>
  <div class="gs-signs"><span>夜</span><span>街</span><span>接続</span></div>
  ${dots(10,'gs-rain')}`}

function ui(){
 return `<div class="gs-hud gs-cut"><b>NETRUNNING</b><small>BREACH PROTOCOL</small></div>`}

function bgHTML(bg){
 if(!bg)return '';
 const url=E(bg.url), poster=bg.poster?E(bg.poster):'';
 if(bg.type==='video'){
  return `<div class="gs-userbg" aria-hidden="true">${poster?`<img class="gs-userbg-poster" src="${poster}" alt="">`:''}<video class="gs-userbg-vid" muted loop playsinline preload="metadata"${poster?` poster="${poster}"`:''} src="${url}"></video><i class="gs-userbg-dim"></i></div>`}
 return `<div class="gs-userbg" aria-hidden="true"><img src="${url}" alt=""><i class="gs-userbg-dim"></i></div>`}

function reduceOn(){return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}

function prefSound(){try{return localStorage.getItem(LS_AUD)==='on'}catch(e){return false}}
function setPrefSound(on){try{on?localStorage.setItem(LS_AUD,'on'):localStorage.setItem(LS_AUD,'off')}catch(e){}}

function scanAudio(buf){
 if(!buf)return false;
 const u=buf instanceof Uint8Array?buf:new Uint8Array(buf),n=u.length;
 const tags=['soun','mp4a','Opus','A_OPUS','A_VORBIS','vorbis','fLaC','ac-3','sowt','twos'];
 function find(str){
  const b=[];for(let k=0;k<str.length;k++)b.push(str.charCodeAt(k));
  outer:for(let i=0;i<=n-b.length;i++){for(let j=0;j<b.length;j++)if(u[i+j]!==b[j])continue outer;return true}
  return false}
 return tags.some(find)}

async function urlHasAudio(url){
 if(!url)return null;
 try{
  const blob=/^blob:/i.test(url);
  const opt=blob?{}:{mode:'cors',headers:{Range:'bytes=0-1048575'}};
  const r=await fetch(url,opt);
  if(!r.ok&&r.status!==206)return null;
  const buf=await r.arrayBuffer();
  return scanAudio(blob?buf.slice(0,1048576):buf)}catch(e){return null}}

function elHasAudio(v){
 if(!v)return null;
 if(typeof v.mozHasAudio==='boolean')return v.mozHasAudio;
 if(v.audioTracks&&typeof v.audioTracks.length==='number')return v.audioTracks.length>0;
 if(typeof v.webkitAudioDecodedByteCount==='number'&&v.webkitAudioDecodedByteCount>0)return true;
 return null}

const ICO_ON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9h4.2l5.3-4.2v14.4L7.7 15H3.5z" fill="currentColor"/><path d="M16 9.2c1.15.95 1.75 1.95 1.75 2.8s-.6 1.85-1.75 2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/><path d="M18.4 7c1.85 1.55 2.7 3.2 2.7 5s-.85 3.45-2.7 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>';
const ICO_OFF='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9h4.2l5.3-4.2v14.4L7.7 15H3.5z" fill="currentColor"/><path d="M16.2 9.2l5.2 5.6M21.4 9.2l-5.2 5.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>';

function syncBtn(btn,v){
 if(!btn||!v)return;
 const on=!v.muted;
 btn.setAttribute('aria-pressed',on?'true':'false');
 btn.setAttribute('aria-label',on?'Disattiva l\'audio dello sfondo':'Attiva l\'audio dello sfondo');
 btn.title=on?'Audio acceso':'Audio spento';
 btn.innerHTML=on?ICO_ON:ICO_OFF}

function applySound(el,v,wantOn){
 const wrap=q('.gs-userbg',el);
 if(reduceOn()&&wrap)wrap.classList.add('gs-bg-live');
 v.muted=!wantOn;
 const p=v.play();
 if(p&&p.catch)p.catch(()=>{v.muted=true;const q2=v.play();if(q2&&q2.catch)q2.catch(()=>{});syncBtn(q('.gs-snd',el),v)})
 syncBtn(q('.gs-snd',el),v)}

function onVis(){
 const el=q('article.pass');if(!el)return;
 const v=q('.gs-userbg-vid',el);if(!v)return;
 if(document.hidden){v.pause();return}
 const wrap=q('.gs-userbg',el);
 if(reduceOn()&&!(wrap&&wrap.classList.contains('gs-bg-live')))return;
 v.muted=!prefSound();
 const p=v.play();
 if(p&&p.catch)p.catch(()=>{v.muted=true;v.play().catch(()=>{});syncBtn(q('.gs-snd',el),v)});
 syncBtn(q('.gs-snd',el),v)}

function bindVis(){
 if(bindVis.on)return;bindVis.on=true;
 document.addEventListener('visibilitychange',onVis)}

function mountToggle(el,v){
 if(!el||!v)return;
 let btn=q('.gs-snd',el);
 if(!btn){
  btn=document.createElement('button');
  btn.type='button';
  btn.className='gs-snd';
  btn.addEventListener('click',()=>{
   const want=v.muted;
   setPrefSound(want);
   applySound(el,v,want);
   requestAnimationFrame(()=>syncBtn(btn,v))});
  const share=q('.pass-share',el)||q('#share',el),head=q('.pass-head',el);
  if(share)share.insertAdjacentElement('afterend',btn);
  else if(head)head.appendChild(btn);
  else el.appendChild(btn);
  el.classList.add('gs-hasaudio')}
 if(prefSound()&&!reduceOn()){
  v.muted=false;
  const p=v.play();
  if(p&&p.catch)p.catch(()=>{v.muted=true;v.play().catch(()=>{});syncBtn(btn,v)})}
 else v.muted=true;
 syncBtn(btn,v)}

async function bindAudio(el,bg){
 const v=q('.gs-userbg-vid',el);
 if(!v)return;
 bindVis();
 let known=bg&&(bg.hasAudio===true||bg.hasAudio===false)?bg.hasAudio:null;
 if(known==null)known=elHasAudio(v);
 if(known==null)known=await urlHasAudio(v.currentSrc||v.src);
 if(known===true){mountToggle(el,v);return}
 if(known===false)return;
 const tryEl=()=>{const h=elHasAudio(v);if(h===true)mountToggle(el,v);return h};
 v.addEventListener('loadedmetadata',tryEl);
 v.addEventListener('playing',tryEl);
 let n=0;
 const t=setInterval(async()=>{
  n++;
  const h=tryEl();
  if(h===true){clearInterval(t);return}
  if(h===false||n>8){
   clearInterval(t);
   if(q('.gs-snd',el))return;
   const again=await urlHasAudio(v.currentSrc||v.src);
   if(again===true)mountToggle(el,v)}},250)}

function strip(el){
 el.classList.remove('gs','gs-neon','gs-hasbg','gs-hasaudio',...OLD.map(s=>'gs-'+s));
 el.removeAttribute('data-gs');
 qa('.gs-fx,.gs-mark,.gs-ui,.gs-userbg,.gs-snd',el).forEach(n=>n.remove())}

function playBg(el,bg){
 const reduce=reduceOn();
 qa('.gs-userbg-vid',el).forEach(v=>{
  v.muted=true;
  if(reduce){v.pause();v.removeAttribute('autoplay');return}
  v.setAttribute('autoplay','');
  const p=v.play();if(p&&p.catch)p.catch(()=>{})});
 bindAudio(el,bg)}

function paint(u){
 const el=q('article.pass');
 if(!el)return;
 strip(el);
 if(!isGestore(u))return;
 const id=current(u);
 const bg=bgOf(u);
 el.classList.add('gs','gs-'+id);
 if(bg)el.classList.add('gs-hasbg');
 el.setAttribute('data-gs',id);
 const fx=document.createElement('div');
 fx.className='gs-fx';fx.setAttribute('aria-hidden','true');fx.innerHTML=layers();
 el.prepend(fx);
 if(bg){
  const wrap=document.createElement('div');
  wrap.innerHTML=bgHTML(bg);
  const node=wrap.firstElementChild;
  if(node)el.prepend(node);
  playBg(el,bg)}
 const stats=q('.pass-stats',el);
 if(stats){
  const box=document.createElement('div');
  box.className='gs-ui';box.setAttribute('aria-hidden','true');box.innerHTML=ui();
  stats.parentNode.insertBefore(box,stats)}
 const name=q('.pname',el);
 if(name&&!q('.gs-mark',el)){
  name.insertAdjacentHTML('afterend',`<span class="gs-mark" title="Look esclusivo Gestore sito · Distretto neon">${MARK}</span>`)}
}

function schemaErr(msg){return /gestore_bg|column|schema|bucket|not found|does not exist/i.test(String(msg||''))}

async function saveBg(obj){
 const row=obj?cleanBg(obj,false):null;
 if(obj&&!row)return {ok:false,message:'File non valido.'};
 if(A.DEMO){
  try{row?localStorage.setItem(LS_BG,JSON.stringify(row)):localStorage.removeItem(LS_BG)}catch(e){}
  return {ok:true,local:true}}
 if(!A.sb||!A.user)return {ok:false,message:'Accedi con Discord per salvare.'};
 const {error}=await A.sb.from('site_profiles').upsert({user_id:A.user.id,gestore_bg:row,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(error)return {ok:false,pending:schemaErr(error.message),message:schemaErr(error.message)?PENDING:'Non sono riuscito a salvare. Riprova.'};
 try{localStorage.removeItem(LS_BG)}catch(e){}
 return {ok:true}}

async function removeStored(url){
 const p=pathOf(url);
 if(!p||!A.sb||!A.user||!p.startsWith(A.user.id+'/'))return;
 try{await A.sb.storage.from(BUCKET).remove([p])}catch(e){}}

function extOf(file,type){
 const n=(file&&file.name||'').toLowerCase();
 if(type==='image'){if(n.endsWith('.png'))return'png';if(n.endsWith('.webp'))return'webp';return'jpg'}
 return n.endsWith('.webm')?'webm':'mp4'}

async function uploadBlob(blob,ext,mime){
 const path=`${A.user.id}/bg-${Date.now()}.${ext}`;
 const {error}=await A.sb.storage.from(BUCKET).upload(path,blob,{contentType:mime,upsert:false,cacheControl:'31536000'});
 if(error)throw new Error(schemaErr(error.message)?PENDING:('Caricamento non riuscito: '+(error.message||'riprova')));
 return A.sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}

function loadImage(src){return new Promise((ok,ko)=>{const img=new Image();img.onload=()=>ok(img);img.onerror=()=>ko(new Error('Questo file non è un\'immagine valida.'));img.src=src})}
function videoMeta(file){return new Promise((ok,ko)=>{const v=document.createElement('video'),url=URL.createObjectURL(file);v.preload='metadata';
 v.onloadedmetadata=()=>{const d={duration:v.duration,w:v.videoWidth,h:v.videoHeight};URL.revokeObjectURL(url);ok(d)};
 v.onerror=()=>{URL.revokeObjectURL(url);ko(new Error('Questo file non è un video valido.'))};
 v.src=url})}
function posterFromVideo(file){return new Promise((ok,ko)=>{const v=document.createElement('video'),url=URL.createObjectURL(file);v.muted=true;v.playsInline=true;v.preload='auto';
 const fail=()=>{URL.revokeObjectURL(url);ok(null)};
 v.onerror=fail;
 v.onloadeddata=()=>{try{v.currentTime=Math.min(0.12,Math.max(0,(v.duration||1)*0.05))}catch(e){fail()}};
 v.onseeked=()=>{try{const c=document.createElement('canvas');c.width=v.videoWidth||1280;c.height=v.videoHeight||720;c.getContext('2d').drawImage(v,0,0);c.toBlob(b=>{URL.revokeObjectURL(url);ok(b||null)},'image/webp',.82)}catch(e){fail()}};
 v.src=url})}

async function readFile(file,u,onPreview,onMsg){
 if(!file)return;
 if(!IMG_MIME.includes(file.type)&&!VID_MIME.includes(file.type))throw new Error('Usa un file PNG, JPG, WebP, MP4 o WebM.');
 if(file.size>MAX)throw new Error('Il file è troppo pesante: massimo 8 MB.');
 const prevStored=cleanBg(u.gestoreBg,false);
 const isVid=VID_MIME.includes(file.type);
 if(isVid){
  const meta=await videoMeta(file);
  if(!(meta.duration>0))throw new Error('Questo file non è un video valido.');
  if(meta.duration>15.5)throw new Error('Il video può durare al massimo 15 secondi.');
  const blobUrl=URL.createObjectURL(file);
  let warn=meta.duration<5?'Va bene, ma è più bello se dura almeno 5 secondi. ':'';
  if((meta.h||0)<1080)warn+='Consigliato 1080p, così non si sgrana.';
  onPreview({type:'video',url:blobUrl,poster:''});
  if(warn)onMsg(warn.trim());
  if(A.DEMO||!A.sb||!A.user){
   if(A.DEMO){u.gestoreBg={type:'video',url:blobUrl,poster:''};return {ok:true,local:true,warn}}
   return {ok:false,message:'Accedi con Discord per salvare.'}}
  onMsg('Caricamento del video…');
  const posterBlob=await posterFromVideo(file);
  const url=await uploadBlob(file,extOf(file,'video'),file.type);
  let poster='';
  if(posterBlob){try{poster=await uploadBlob(posterBlob,'webp','image/webp')}catch(e){poster=''}}
  const row=cleanBg({type:'video',url,poster},false);
  const r=await saveBg(row);
  if(!r.ok){if(url)removeStored(url);if(poster)removeStored(poster);return r}
  if(prevStored){removeStored(prevStored.url);if(prevStored.poster)removeStored(prevStored.poster)}
  u.gestoreBg=row;URL.revokeObjectURL(blobUrl);
  return {ok:true,warn}}
 const blobUrl=URL.createObjectURL(file);
 const img=await loadImage(blobUrl);
 let warn='';
 if(img.naturalWidth<1920||img.naturalHeight<1080)warn='Consigliato almeno 1920×1080, così si vede bene su tutto lo schermo.';
 onPreview({type:'image',url:blobUrl});
 if(warn)onMsg(warn);
 if(A.DEMO||!A.sb||!A.user){
  if(A.DEMO){u.gestoreBg={type:'image',url:blobUrl};return {ok:true,local:true,warn}}
  return {ok:false,message:'Accedi con Discord per salvare.'}}
 onMsg('Caricamento della foto…');
 const url=await uploadBlob(file,extOf(file,'image'),file.type);
 const row=cleanBg({type:'image',url},false);
 const r=await saveBg(row);
 if(!r.ok){if(url)removeStored(url);return r}
 if(prevStored){removeStored(prevStored.url);if(prevStored.poster)removeStored(prevStored.poster)}
 u.gestoreBg=row;URL.revokeObjectURL(blobUrl);
 return {ok:true,warn}}

function thumb(bg){
 if(!bg)return '';
 const src=bg.type==='video'?(bg.poster||bg.url):bg.url;
 if(bg.type==='video'&&!bg.poster)return `<video class="gsbg-th" src="${E(bg.url)}" muted playsinline></video>`;
 return `<img class="gsbg-th" src="${E(src)}" alt="">`}

function fillPicker(slot,u,rerender){
 if(!slot||!u||!u.isMe||!isGestore(u)){if(slot)slot.innerHTML='';return}
 const bg=bgOf(u);
 slot.innerHTML=`<p class="label">Sfondo del passaporto</p>
  <p class="muted small gsbg-help">Solo tu puoi caricarlo, e lo vedono tutti sul tuo profilo, sotto lo stile neon. Foto PNG, JPG o WebP almeno 1920×1080, oppure un video MP4 o WebM in 1080p, 5–15 secondi, sotto gli 8 MB, in loop. Se il video ha l'audio, parte in silenzio e chi apre il profilo può accenderlo o spegnerlo.</p>
  <div class="gsbg-box${bg?' has':''}">
   <div class="gsbg-prev" id="gsbgprev">${bg?thumb(bg):'<span>Nessuno sfondo</span>'}</div>
   <div class="gsbg-act">
    <label class="btn sm gsbg-pick">Scegli un file<input type="file" id="gsbgfile" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" hidden></label>
    ${bg?'<button type="button" class="btn ghost sm" id="gsbgdel">Rimuovi sfondo</button>':''}
   </div>
  </div>
  <p class="muted small" id="gsbgmsg"></p>`;
 const msg=q('#gsbgmsg',slot),file=q('#gsbgfile',slot),del=q('#gsbgdel',slot);
 const say=t=>{if(msg)msg.textContent=t||''};
 const preview=obj=>{
  u.gestoreBg=obj;if(typeof rerender==='function')rerender();
  const prev=q('#gsbgprev',slot);if(prev)prev.innerHTML=thumb(obj)};
 file&&(file.onchange=async()=>{
  const f=file.files&&file.files[0];file.value='';
  if(!f)return;
  say('Controllo il file…');
  try{
   const r=await readFile(f,u,preview,say);
   if(!r||!r.ok){say((r&&r.message)||'Non sono riuscito a caricare il file.');return}
   if(typeof rerender==='function')rerender();
   fillPicker(slot,u,rerender);
   const m=q('#gsbgmsg',slot);
   if(m)m.textContent=r.pending?PENDING:(r.warn||(r.local?'Anteprima sul dispositivo. Per salvarlo su tutti i dispositivi serve l\'aggiornamento del database.':'Sfondo salvato. Lo vedono tutti sul tuo profilo.'));
  }catch(err){say(err&&err.message||'Non sono riuscito a caricare il file.')}
 });
 del&&(del.onclick=async()=>{
  say('Tolgo lo sfondo…');
  const old=cleanBg(u.gestoreBg,false)||bgOf(u);
  const r=await saveBg(null);
  if(!r.ok){say(r.message||'Non sono riuscito a toglierlo.');return}
  if(old){removeStored(old.url);if(old.poster)removeStored(old.poster)}
  u.gestoreBg=null;
  try{localStorage.removeItem(LS_BG)}catch(e){}
  if(typeof rerender==='function')rerender();
  fillPicker(slot,u,rerender);
  const m=q('#gsbgmsg',slot);if(m)m.textContent='Sfondo rimosso: resta solo lo stile neon.';
 });
}

window.STASKYS_GESTORE={STYLES,isGestore,paint,current,cleanId,cleanBg,bgOf,fillPicker};
})();
