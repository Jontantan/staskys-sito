/* Staskys — FIX-04: "Come ti vedono in classifica" + righe cliccabili (apre il passaporto).
   Funziona in tutte le classifiche: basta che la riga abbia data-did="<ID Discord>".
   Look della riga = quello del passaporto principale (predefinito) oppure quello scelto apposta (site_profiles.lb_look).
   Gli stili pesanti delle decorazioni (fase3.css/update4.css, deco-fx.js…) si caricano solo se una riga ne ha davvero bisogno. */
(function(){
const A=window.STASKYS||{};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BANNERS=['aurora','sunset','ocean','sakura','circuit','galaxy','ember'];
const HEX=/^#[0-9a-f]{6}$/i,DID=/^(\d{5,25}|demo-[a-z0-9-]{1,20})$/;
const profUrl=did=>`profilo.html?${A.DEMO?'demo=1&':''}u=${encodeURIComponent(did)}`;
const MAXB=3;

/* ---- file extra caricati solo quando servono ---- */
let assetsP=null;
const css=h=>new Promise(r=>{if([...document.styleSheets].some(s=>s.href&&s.href.includes(h.split('?')[0])))return r();const l=document.createElement('link');l.rel='stylesheet';l.href=h;l.onload=l.onerror=()=>r();document.head.appendChild(l)});
const js=h=>new Promise(r=>{const s=document.createElement('script');s.src=h;s.onload=s.onerror=()=>r();document.head.appendChild(s)});
function assets(){if(assetsP)return assetsP;
 assetsP=(async()=>{
  await Promise.all([css('fase3.css?v=4'),css('update4.css?v=2')]);
  if(!window.STASKYS_BADGES)await js('badge-config.js?v=3');
  if(!window.STASKYS_DECO)await js('decorazioni-config.js?v=5');
  if(!(window.STASKYS_DECO&&window.STASKYS_DECO.frameHTML))await js('deco-fx.js?v=2');
  return window.STASKYS_DECO||null})();
 return assetsP}

/* ---- profili (tema, decorazioni, lb_look) ---- */
let pmap=null;
async function profiles(opt){
 if(opt&&opt.profiles)return opt.profiles;
 if(pmap)return pmap;
 const sb=(opt&&opt.sb)||A.sb;if(!sb)return null;
 pmap=(async()=>{
  const m=new Map();let r=await sb.from('site_profiles').select('discord_id,theme,equipped,lb_look').limit(5000);
  if(r.error)r=await sb.from('site_profiles').select('discord_id,theme,equipped').limit(5000); /* prima del FIX-04 la colonna non c'è */
  if(!r.error)(r.data||[]).forEach(x=>x.discord_id&&m.set(String(x.discord_id),x));
  return m})();
 return pmap}
async function bannerFn(opt){
 if(opt&&opt.bannerOf)return opt.bannerOf;
 try{
  if(A.loadMembers&&A.bannerOf){await A.loadMembers();return A.bannerOf}
  const SP=window.STASKYS_SP,sb=(opt&&opt.sb)||A.sb;
  if(SP&&sb){const m=await SP.load(sb);return d=>(m[String(d)]||{}).banner||''}
 }catch(e){}
 return()=>''}

/* ---- il look di una persona ---- */
const arr=v=>Array.isArray(v)?v:[];
function themeBanner(t,disc){const b=t&&t.banner;if(!b||b==='auto'||b==='discord')return disc?'discord':'none';return BANNERS.includes(b)?b:'none'}
/* pf = riga site_profiles; disc = URL del banner Discord (o ''); owned = elenco id sbloccati (o null = non controllare) */
function resolve(pf,disc,owned){
 if(!pf)return null;
 const lk=pf.lb_look&&typeof pf.lb_look==='object'?pf.lb_look:{},t=pf.theme||{},e=pf.equipped||{};
 let L;
 if(lk.mode==='custom'){
  const b=lk.banner;L={banner:b==='discord'?(disc?'discord':'none'):BANNERS.includes(b)?b:'none',frame:lk.frame||'',effect:lk.effect||'',badges:arr(lk.badges),accent:HEX.test(lk.accent||'')?lk.accent:''}}
 else L={banner:themeBanner(t,disc),frame:e.frame||'',effect:e.effect||'',badges:arr(e.badges),accent:HEX.test(t.accent||'')?t.accent:''};
 const ok=id=>!!id&&(!owned||owned.includes(id));
 L.frame=ok(L.frame)&&/^fr_[a-z0-9_]+$/.test(L.frame)?L.frame:'';
 L.effect=ok(L.effect)&&/^fx_[a-z0-9_]+$/.test(L.effect)?L.effect:'';
 L.badges=[...new Set(L.badges)].filter(id=>ok(id)&&/^b_[a-z0-9_]+$/.test(id)).slice(0,MAXB);
 return L}
const empty=L=>!L||(L.banner==='none'&&!L.frame&&!L.effect&&!L.badges.length&&!L.accent);

/* ---- disegno ---- */
function badgeHTML(id,D){const d=D&&D.byId&&D.byId[id];return d?`<span class="dbadge sm ${D.badgeCls(d)}" title="${E(d.nome)}">${E(d.icona||'★')}</span>`:''}
function apply(row,L,D,disc,opt){
 if(row.classList.contains('lbk')||!row.isConnected)return;
 row.classList.add('lbk');
 if(L.accent)row.style.setProperty('--c',L.accent);
 if(L.banner!=='none'){
  const i=document.createElement('i');i.className='lbk-ban '+(L.banner==='discord'?'ban-discord':'ban-'+L.banner);i.setAttribute('aria-hidden','true');
  if(L.banner==='discord'&&/^https:\/\//.test(disc||''))i.style.backgroundImage=`url("${String(disc).replace(/["\\\s]/g,'')}")`;
  row.insertBefore(i,row.firstChild);row.classList.add('has-ban')}
 const sel=(opt&&opt.sel)||{};
 const img=row.querySelector(sel.av||'img');
 if(L.frame&&img&&D&&D.frameHTML&&!img.closest('.lbav,.sav')){
  const w=document.createElement('span');w.className='lbav';
  w.innerHTML=`<span class="avwrap shape-round fr fr-${E(L.frame)}">${D.frameHTML(L.frame)}</span>`;
  const inner=w.firstChild,sz=Math.round(img.getBoundingClientRect().width)||32;
  w.style.width=w.style.height=sz+'px';inner.style.transform='scale('+(sz/112).toFixed(4)+')';
  img.parentNode.insertBefore(w,img);inner.insertBefore(img,inner.firstChild);img.classList.add('pass-av')}
 const nm=row.querySelector(sel.name||'.n,b');
 /* il nome è il primo testo dentro l'elemento; effetto e badge si attaccano subito dopo il nome (prima di serie/streak) */
 let anchor=nm&&[...nm.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());
 if((L.effect||L.badges.length)&&anchor){
  const s=document.createElement('span');s.className='lbname'+(L.effect?' fx '+L.effect:'');s.dataset.text=anchor.textContent.trim();s.textContent=anchor.textContent;nm.replaceChild(s,anchor);anchor=s;nm.classList.add('lbflex')}
 if(L.badges.length&&anchor&&D){
  const h=L.badges.map(id=>badgeHTML(id,D)).join('');
  if(h){const s=document.createElement('span');s.className='dbadges lbbad';s.innerHTML=h;anchor.after(s)}}
}
const label=nm=>{const t=nm&&[...nm.childNodes].map(n=>n.nodeType===3?n.textContent:n.classList&&n.classList.contains('fx')?n.textContent:'').join('').trim();return 'Apri il passaporto di '+(t||'questo membro')};
function linkify(row,did){
 if(row.querySelector(':scope>.lbl')||row.tagName==='A'||row.closest('a'))return;
 const a=document.createElement('a');a.className='lbl';a.href=profUrl(did);
 const nm=row.querySelector('.n,b');a.setAttribute('aria-label',label(nm));
 row.classList.add('lbk-r');row.appendChild(a)}

/* root = contenitore con righe [data-did]. opt: {sb, profiles, owned:(did)=>ids|null, sel:{row,av,name}, link:true/false, bannerOf} */
async function decorate(root,opt){
 opt=opt||{};if(!root)return;
 const rows=[...root.querySelectorAll(opt.row||'[data-did]')].filter(r=>DID.test(r.dataset.did||''));
 if(!rows.length)return;
 if(opt.link!==false)rows.forEach(r=>linkify(r,r.dataset.did));
 let pf=null;try{pf=await profiles(opt)}catch(e){}
 if(!pf)return;
 const bn=await bannerFn(opt);
 const jobs=rows.map(r=>{const did=r.dataset.did,disc=bn(did)||'';return[r,resolve(pf.get(did),disc,opt.owned?opt.owned(did):null),disc]}).filter(x=>!empty(x[1]));
 if(!jobs.length)return;
 const D=await assets();
 jobs.forEach(([r,L,disc])=>apply(r,L,D,disc,opt))}

/* aggiorna il nome letto dai lettori di schermo dopo che la pagina ha cambiato i nomi */
function relabel(root){(root||document).querySelectorAll('.lbl').forEach(a=>{const r=a.parentNode,nm=r.querySelector('.n,b');if(nm)a.setAttribute('aria-label',label(nm))})}

window.STASKYS_LB={decorate,resolve,empty,relabel,profUrl,assets,badgeHTML,MAXB,BANNERS,HEX,reset(){pmap=null}};
})();
