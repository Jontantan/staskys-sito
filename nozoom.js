/* Staskys — niente zoom da telefono SOLO nell'area di gioco (giochi e scacchiera) (v2).
   Prima il viewport bloccava lo zoom (user-scalable=no) su tutta la pagina, anche fuori dai giochi: ora la pagina si può
   ingrandire normalmente (accessibilità) e il blocco vale dentro #gstage e sulla scacchiera.
   Android/Chrome e iOS 13+: touch-action:pan-x pan-y sull'area di gioco (nozoom.css) toglie pizzico e doppio tocco.
   iOS più vecchi: qui si bloccano gesturestart/gesturechange e il pizzico con 2+ dita, ma solo se iniziano nell'area di gioco.
   Lo scorrimento con un dito non viene toccato. */
(function(){
 var pass={passive:false},AREA='#gstage,.gstage,.cbwrap';
 var inArea=function(t){return !!(t&&t.closest&&t.closest(AREA))};
 /* rimette il viewport "normale" se una versione vecchia della pagina lo aveva bloccato */
 var m=document.querySelector('meta[name=viewport]');
 if(m&&/user-scalable=no/.test(m.content))m.content='width=device-width,initial-scale=1';
 ['gesturestart','gesturechange','gestureend'].forEach(function(t){document.addEventListener(t,function(e){if(inArea(e.target)&&e.cancelable)e.preventDefault()},pass)});
 document.addEventListener('touchmove',function(e){if(e.touches&&e.touches.length>1&&e.cancelable&&inArea(e.target))e.preventDefault()},pass);
 var last=0;
 document.addEventListener('touchend',function(e){
  var now=Date.now(),t=e.target;
  if(now-last<350&&e.cancelable&&inArea(t)&&!(t.closest&&t.closest('button,a,input,select,textarea,label,canvas,[role=button],[contenteditable],.cbwrap')))e.preventDefault();
  last=now},pass);
})();
