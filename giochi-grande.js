/* Staskys — giochi: opzione "Ingrandisci gioco" + canvas nitidi (v2).
   1) Tasto "Ingrandisci gioco / Riduci gioco" nella barra dei punteggi: attiva html.gbig (vedi giochi-grande.css).
      La scelta resta in localStorage.giochi_big e vale per tutti i giochi e per le prossime visite.
   2) Ogni canvas dei giochi viene disegnato a risoluzione piena (devicePixelRatio × dimensione a schermo): la logica dei giochi
      non cambia, si ridisegna solo con una scala. La risoluzione è scelta già per la versione grande, così passare
      da piccolo a grande anche a partita in corso non sfoca né cancella il campo.
   3) Con il gioco grande, quando inizi un gioco la scheda viene portata in vista, così sta tutta nello schermo. */
(function(){
const root=document.documentElement,WIDE=matchMedia('(min-width:821px)');
const isBig=()=>{try{return localStorage.giochi_big==='1'}catch(e){return false}};
const setBig=on=>{try{localStorage.giochi_big=on?'1':'0'}catch(e){}root.classList.toggle('gbig',!!on)};
root.classList.toggle('gbig',isBig());

const proto=window.HTMLCanvasElement&&HTMLCanvasElement.prototype;
if(proto){
 const orig=proto.getContext,done=new WeakSet();
 proto.getContext=function(type,opts){
  const c=orig.call(this,type,opts);
  try{
   if(type==='2d'&&c&&!done.has(this)&&this.closest&&this.closest('#gstage')&&!this.classList.contains('gconfetti')){
    done.add(this);
    const aw=this.width,ah=this.height,dpr=Math.min(window.devicePixelRatio||1,3),cw=this.getBoundingClientRect().width;
    /* larghezza a schermo che il canvas può avere nella versione grande (stessa formula del CSS) */
    const gh=Math.max(260,Math.min(780,innerHeight-310)),big=Math.min(innerWidth-80,1040,gh*aw/ah);
    const target=Math.max(cw,WIDE.matches?big:0,1);
    let k=Math.max(1,Math.min(4,Math.ceil(dpr*target/aw)));while(k>1&&aw*k>2600)k--;
    if(k>1){this.width=aw*k;this.height=ah*k;c.setTransform(k,0,0,k,0,0)}
   }
  }catch(e){}
  return c}}

function focusCard(){
 if(!root.classList.contains('gbig'))return;
 const card=document.querySelector('.gcard');if(!card)return;
 const r=card.getBoundingClientRect(),nav=64;
 if(r.top<nav-4||r.bottom>innerHeight+4){
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:Math.max(0,scrollY+r.top-nav-8),behavior:still?'auto':'smooth'})}}

/* tasto nella barra punteggi (.ghud) di ogni gioco */
function label(b){b.textContent=root.classList.contains('gbig')?'Riduci gioco':'Ingrandisci gioco';b.setAttribute('aria-pressed',root.classList.contains('gbig')?'true':'false')}
function mount(){
 const st=document.getElementById('gstage');if(!st)return;
 const host=st.querySelector('.ghud');if(!host||host.querySelector('.gbtoggle'))return;
 const b=document.createElement('button');b.type='button';b.className='gbtoggle';b.id='gbtoggle';
 b.title='Ingrandisci il gioco a tutta larghezza (la classifica va sotto)';label(b);host.appendChild(b)}
let q=0;const sched=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;mount()})};
function init(){const st=document.getElementById('gstage');if(!st){setTimeout(init,100);return}
 new MutationObserver(sched).observe(st,{childList:true,subtree:true});mount()}
init();
document.addEventListener('click',e=>{
 const t=e.target.closest&&e.target.closest('#gbtoggle');
 if(t){setBig(!root.classList.contains('gbig'));document.querySelectorAll('.gbtoggle').forEach(label);window.dispatchEvent(new Event('resize'));setTimeout(focusCard,60);return}
 const d=e.target.closest&&e.target.closest('#gdesc');if(d&&root.classList.contains('gbig')){d.classList.toggle('open');return}
 if(e.target.closest&&(e.target.closest('#go')||e.target.closest('.gtab')))setTimeout(focusCard,60)});
})();
