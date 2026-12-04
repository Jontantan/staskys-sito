/* Staskys — look esclusivo del passaporto per il Gestore sito.
   Ispirato (non copiato) a Cyberpunk 2077: solo CSS e SVG disegnati qui.
   Niente sprite, loghi, font ufficiali o schermate dei giochi,
   e niente decorazioni copiate da Discord.
   Chi lo vede: il profilo di chi ha il ruolo Discord "Gestore sito" (quando c'è nei dati
   sincronizzati), oppure, finché il ruolo non esiste, l'account di Jonathan.
   Nessun altro può attivarlo da Personalizza o copiando un valore in site_profiles. */
(function(){
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const JONATHAN='760448374196404236';
const ROLE_RE=/gestore\s*sito/i;
const STYLES=[
 {id:'neon',t:'Distretto neon',sub:'Cyberpunk 2077',sw:['#0a0a08','#FCEE0A','#00F0FF']}
];
const IDS=new Set(STYLES.map(s=>s.id));
const DEFAULT='neon';
const LS='staskys_gestore_look';
const OLD=['expedition','sottosuolo','fontana','campo'];

/* Il badge "Gestore sito" della tabella site_roles NON basta da solo:
   il look parte dal ruolo Discord sincronizzato, con riserva sull'account di Jonathan. */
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

function strip(el){
 el.classList.remove('gs','gs-neon',...OLD.map(s=>'gs-'+s));
 el.removeAttribute('data-gs');
 qa('.gs-fx,.gs-mark,.gs-ui',el).forEach(n=>n.remove())}

function paint(u){
 const el=q('article.pass');
 if(!el)return;
 strip(el);
 if(!isGestore(u))return;
 const id=current(u);
 el.classList.add('gs','gs-'+id);
 el.setAttribute('data-gs',id);
 const fx=document.createElement('div');
 fx.className='gs-fx';fx.setAttribute('aria-hidden','true');fx.innerHTML=layers();
 el.prepend(fx);
 const stats=q('.pass-stats',el);
 if(stats){
  const box=document.createElement('div');
  box.className='gs-ui';box.setAttribute('aria-hidden','true');box.innerHTML=ui();
  stats.parentNode.insertBefore(box,stats)}
 const name=q('.pname',el);
 if(name&&!q('.gs-mark',el)){
  name.insertAdjacentHTML('afterend',`<span class="gs-mark" title="Look esclusivo Gestore sito · Distretto neon">${MARK}</span>`)}
}

window.STASKYS_GESTORE={STYLES,isGestore,paint,current,cleanId};
})();
