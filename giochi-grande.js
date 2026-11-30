/* Staskys — giochi grandi e nitidi.
   1) Ogni canvas dei giochi viene disegnato a risoluzione piena (devicePixelRatio × dimensione a schermo) invece di essere
      un'immagine piccola ingrandita: la logica dei giochi non cambia, si ridisegna soltanto con una scala.
   2) Quando inizi un gioco (tasto Gioca / cambio gioco) la scheda del gioco viene portata in vista, così sta tutta nello schermo. */
(function(){
const proto=window.HTMLCanvasElement&&HTMLCanvasElement.prototype;if(!proto)return;
const orig=proto.getContext,done=new WeakMap();
proto.getContext=function(type,opts){
  const c=orig.call(this,type,opts);
  try{
    if(type==='2d'&&c&&!done.has(this)&&this.closest&&this.closest('#gstage')&&!this.classList.contains('gconfetti')){
      const aw=this.width,ah=this.height,dpr=Math.min(window.devicePixelRatio||1,3),cw=this.getBoundingClientRect().width;
      let k=cw>0?Math.ceil(dpr*cw/aw):Math.max(1,Math.min(2,Math.ceil(dpr)));
      k=Math.max(1,Math.min(4,k));while(k>1&&aw*k>2600)k--;
      done.set(this,k);
      if(k>1){this.width=aw*k;this.height=ah*k;c.setTransform(k,0,0,k,0,0)}
    }
  }catch(e){}
  return c};
function focusCard(){
  const card=document.querySelector('.gcard');if(!card)return;
  const r=card.getBoundingClientRect(),nav=64;
  if(r.top<nav-4||r.bottom>innerHeight+4){
    const small=matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top:Math.max(0,scrollY+r.top-nav-8),behavior:small?'auto':'smooth'})}}
document.addEventListener('click',e=>{
  const d=e.target.closest&&e.target.closest('#gdesc');if(d){d.classList.toggle('open');return}
  if(e.target.closest&&(e.target.closest('#go')||e.target.closest('.gtab')))setTimeout(focusCard,60)});
})();
