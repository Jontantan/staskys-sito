/* Staskys — niente zoom da telefono nelle pagine dei giochi.
   Android/Chrome: basta il viewport (maximum-scale=1, user-scalable=no) + touch-action (nozoom.css).
   iOS Safari ignora user-scalable per il pizzico: si blocca gesturestart/gesturechange e touchmove con 2+ dita.
   Il doppio tocco sugli elementi che non sono comandi (testo, sfondo) si blocca qui; sui bottoni/canvas ci pensa touch-action,
   così i tocchi veloci su tasti e giochi non si perdono. Lo scorrimento con un dito non viene toccato. */
(function(){
 var pass={passive:false};
 var m=document.querySelector('meta[name=viewport]');
 if(m&&!/user-scalable=no/.test(m.content))m.content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no';
 ['gesturestart','gesturechange','gestureend'].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault()},pass)});
 document.addEventListener('touchmove',function(e){if(e.touches&&e.touches.length>1&&e.cancelable)e.preventDefault()},pass);
 var last=0;
 document.addEventListener('touchend',function(e){
  var now=Date.now(),t=e.target;
  if(now-last<350&&e.cancelable&&!(t.closest&&t.closest('button,a,input,select,textarea,label,canvas,[role=button],[contenteditable],.cbwrap')))e.preventDefault();
  last=now},pass);
})();
