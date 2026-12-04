/* Staskys — cronologia ascolti, classifica (ultimi 90 giorni) e "titoli che lui ha votato alto e tu no".
   Privacy: cronologia e classifiche si vedono solo se la persona ha acceso «Sta ascoltando»
   (stessa regola RLS di MUSICA-02). Se le tabelle non ci sono ancora, le sezioni restano nascoste. */
(function(){
const A=window.STASKYS,E=A.E,q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const HIGH=8,ACT_N=25,TOP_N=8,PREVIEW_N=3;
let missing=false,did='';

const demoPlays=()=>{
 const t=Date.now(),ago=m=>new Date(t-m*60000).toISOString();
 const art='https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/e8/43/5f/e8435ffa-b6b9-b171-40ab-4ff3959ab661/886443919266.jpg/600x600bb.jpg';
 return[
  {track:'Get Lucky',artist:'Daft Punk feat. Pharrell Williams',album:'Random Access Memories',album_art_url:art,track_url:'https://open.spotify.com/track/69kOkLUCkxIZYexIgSG8rq',started_at:ago(4),ended_at:ago(0.2),listened_s:228,duration_s:248,skipped:false},
  {track:'Instant Crush',artist:'Daft Punk feat. Julian Casablancas',album:'Random Access Memories',album_art_url:art,started_at:ago(8),ended_at:ago(6),listened_s:95,duration_s:337,skipped:true},
  {track:'Blinding Lights',artist:'The Weeknd',album:'After Hours',started_at:ago(55),ended_at:ago(52),listened_s:200,duration_s:200,skipped:false},
  {track:'Nightcall',artist:'Kavinsky',album:'OutRun',started_at:ago(80),ended_at:ago(76),listened_s:120,duration_s:257,skipped:true},
  {track:'Get Lucky',artist:'Daft Punk feat. Pharrell Williams',album:'Random Access Memories',album_art_url:art,started_at:ago(200),ended_at:ago(196),listened_s:248,duration_s:248,skipped:false},
  {track:'One More Time',artist:'Daft Punk',album:'Discovery',started_at:ago(240),ended_at:ago(235),listened_s:320,duration_s:320,skipped:false},
  {track:'Until the Night',artist:'Lorien Testard; Alice Duport-Percier; Victor Borba',started_at:ago(300),ended_at:ago(296),listened_s:240,duration_s:240,skipped:false},
  {track:'Spider Dance',artist:'Toby Fox; Camellia',started_at:ago(360),ended_at:ago(356),listened_s:180,duration_s:180,skipped:false}
 ];
};
function splitArtists(s){
 s=String(s||'').replace(/\u00a0/g,' ').trim();
 if(!s)return[];
 const parts=s.split(/\s*;\s*|\s*,\s*|\s+[(\[]?\s*(?:feat\.?|ft\.?|featuring)\s*|\s+&\s+/i)
  .map(x=>x.replace(/^[(\[]|[)\]]$/g,'').trim())
  .filter(Boolean);
 const seen=new Set(),out=[];
 parts.forEach(p=>{const k=p.toLowerCase();if(seen.has(k))return;seen.add(k);out.push(p)});
 return out.length?out:[s];
}
function fmtArtists(s){return splitArtists(s).join(', ')}
function mergeArtists(rows){
 const map={};
 (rows||[]).forEach(r=>{
  const names=splitArtists(r&&r.artist);
  if(!names.length)return;
  const plays=+r.plays||0, time=+r.listened_s||0, tracks=+r.tracks||0;
  names.forEach(name=>{
   const k=name.toLowerCase();
   if(!map[k])map[k]={artist:name,plays:0,listened_s:0,tracks:0};
   map[k].plays+=plays;map[k].listened_s+=time;map[k].tracks+=tracks;
  });
 });
 return Object.values(map).sort((a,b)=>b.listened_s-a.listened_s||b.plays-a.plays);
}
const demoTops=plays=>{
 const tracks={},artistRows=[];
 plays.forEach(p=>{
  const k=(p.track+'|'+(p.artist||'')).toLowerCase();
  if(!tracks[k])tracks[k]={track:p.track,artist:p.artist,album:p.album,album_art_url:p.album_art_url,track_url:p.track_url,plays:0,listened_s:0,skips:0};
  tracks[k].plays++;tracks[k].listened_s+=p.listened_s;if(p.skipped)tracks[k].skips++;
  artistRows.push({artist:p.artist||'Artista sconosciuto',plays:1,listened_s:p.listened_s,tracks:1});
 });
 return{
  tracks:Object.values(tracks).sort((a,b)=>b.listened_s-a.listened_s||b.plays-a.plays),
  artists:mergeArtists(artistRows)
 };
};

const safeArt=u=>/^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com|is[0-9]-ssl\.mzstatic\.com)\/[^\s"'<>]+$/.test(String(u||''))?u:'';
const safeLink=u=>/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+$/.test(String(u||''))?u:'';
const fmtDur=s=>{s=Math.max(0,Math.round(+s||0));if(s>=3600)return Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min';if(s>=60)return Math.floor(s/60)+' min'+(s%60?(' '+s%60+' s'):'');return s+' s'};
const fmtWhen=iso=>{const t=Date.parse(iso);if(!t)return'';const d=(Date.now()-t)/1000;if(d<90)return'adesso';if(d<3600)return Math.floor(d/60)+' min fa';if(d<86400)return Math.floor(d/3600)+' h fa';return new Date(t).toLocaleDateString('it-IT',{day:'numeric',month:'short'})};
function hueOf(s){let h=0;String(s||'').split('').forEach(c=>h=(h*31+c.charCodeAt(0))>>>0);return[200,158,28,265,332,188][h%6]}
function initialOf(s){const t=String(s||'').trim();const ch=t?t[0].toUpperCase():'?';return /[A-Z0-9À-ÖØ-Ý]/.test(ch)?ch:'·'}
const artHTML=(url,fallback='🎧',name)=>{
 if(safeArt(url))return`<img src="${E(safeArt(url))}" alt="" loading="lazy">`;
 if(name)return`<span class="lh-av" style="--lh-h:${hueOf(name)}" aria-hidden="true">${E(initialOf(name))}</span>`;
 return`<i>${fallback}</i>`;
};

function seenKey(r){return r&&(r.status&&r.status!=='voglio')}
function high(r){return A.hasR(r)&&+r.rating>=HIGH}
function crossovers(them,me){
 const seen=arr=>{const s=new Set();(arr||[]).forEach(r=>{if(seenKey(r))s.add(r.kind+':'+r.media_id)});return s};
 const sMe=seen(me),sThem=seen(them);
 const themYou=(them||[]).filter(r=>high(r)&&!sMe.has(r.kind+':'+r.media_id)).sort((a,b)=>+b.rating-+a.rating);
 const youThem=(me||[]).filter(r=>high(r)&&!sThem.has(r.kind+':'+r.media_id)).sort((a,b)=>+b.rating-+a.rating);
 return{themYou,youThem};
}

function playLine(p){
 const link=safeLink(p.track_url);
 const when=fmtWhen(p.ended_at);
 const inner=`<span class="lh-art">${artHTML(p.album_art_url)}</span>
  <span class="lh-txt"><b>${E(p.track)}</b>${p.artist?`<small>${E(fmtArtists(p.artist))}</small>`:''}</span>
  ${when?`<time class="lh-when">${E(when)}</time>`:''}`;
 return`<li>${link?`<a href="${E(link)}" target="_blank" rel="noopener noreferrer">${inner}</a>`:`<div>${inner}</div>`}</li>`;
}
function rankLine(r,i,maxS,kind){
 const who=fmtArtists(r.artist);
 const label=kind==='artist'?E(who):`${E(r.track)}${who?` <small>${E(who)}</small>`:''}`;
 const pct=maxS?Math.max(6,Math.round(100*r.listened_s/maxS)):0;
 const thumb=kind==='artist'?artHTML('', '·', who||r.artist):artHTML(r.album_art_url,'🎧');
 return`<li><span class="lh-n">${i+1}</span><span class="lh-art sm">${thumb}</span>
  <span class="lh-txt"><b>${label}</b><small>${r.plays} ${r.plays===1?'ascolto':'ascolti'} · ${E(fmtDur(r.listened_s))}</small>
  <span class="lh-bar" aria-hidden="true"><i style="width:${pct}%"></i></span></span></li>`;
}
function crossList(rows,empty){
 if(!rows.length)return`<p class="muted small">${empty}</p>`;
 return`<ul class="lh-cross">${rows.slice(0,8).map(r=>`<li><span class="cv xs">${r.cover?`<img src="${E(A.thumb?A.thumb(r.cover):r.cover)}" alt="" loading="lazy">`:`<i>${E((A.KINDS[r.kind]||{}).icon||'')}</i>`}<b class="rbadge">${E(A.fmtR(r.rating))}</b></span>
  <span class="lh-txt"><b>${E(r.title)}</b><small>${E((A.KINDS[r.kind]||{}).t||r.kind)}${r.year?' · '+E(r.year):''}</small></span></li>`).join('')}</ul>`;
}

function paintListen(box,plays,tops,nick,isMe){
 if(!box)return;
 if(!plays||!plays.length){box.hidden=true;box.innerHTML='';return}
 const who=isMe?'hai ascoltato':`ha ascoltato ${E(nick)}`;
 const tracks=(tops&&tops.tracks)||[],artists=(tops&&tops.artists)||[];
 const maxT=tracks[0]?tracks[0].listened_s:0,maxA=artists[0]?artists[0].listened_s:0;
 const list=plays.slice(0,ACT_N),head=list.slice(0,PREVIEW_N),rest=list.slice(PREVIEW_N);
 box.hidden=false;
 box.innerHTML=`<section class="card lh-card" id="lhact">
   <div class="t10-head"><div><h3>Attività di ascolto</h3><p class="muted small">Cosa ${who} di recente. Ultimi 90 giorni, solo se «Sta ascoltando» è acceso.</p></div></div>
   <ol class="lh-list">${head.map(playLine).join('')}</ol>
   ${rest.length?`<details class="lh-more"><summary><span class="lh-more-open">Mostra tutto <span class="muted">(${list.length})</span></span><span class="lh-more-close">Mostra meno</span></summary><ol class="lh-list">${rest.map(playLine).join('')}</ol></details>`:''}
  </section>
  <section class="card lh-card" id="lhrank">
   <div class="t10-head"><div><h3>Classifica ascolti</h3><p class="muted small">Ultimi 90 giorni: brani e artisti più ascoltati, per tempo e numero di volte.</p></div>
    <div class="seg mini lh-seg" role="tablist" aria-label="Tipo di classifica">
     <button type="button" role="tab" aria-selected="true" data-lh="tracks" class="active">Brani</button>
     <button type="button" role="tab" aria-selected="false" data-lh="artists">Artisti</button>
    </div></div>
   <div class="lh-pane" data-lhpane="tracks">${tracks.length?`<ol class="lh-rank">${tracks.slice(0,TOP_N).map((r,i)=>rankLine(r,i,maxT,'track')).join('')}</ol>`:'<p class="muted small">Ancora nessun ascolto.</p>'}</div>
   <div class="lh-pane" data-lhpane="artists" hidden>${artists.length?`<ol class="lh-rank">${artists.slice(0,TOP_N).map((r,i)=>rankLine(r,i,maxA,'artist')).join('')}</ol>`:'<p class="muted small">Ancora nessun artista.</p>'}</div>
  </section>`;
 const rank=q('#lhrank',box);
 if(rank)qa('[data-lh]',rank).forEach(b=>b.onclick=()=>{
  qa('[data-lh]',rank).forEach(x=>{const on=x===b;x.classList.toggle('active',on);x.setAttribute('aria-selected',on?'true':'false')});
  qa('[data-lhpane]',rank).forEach(p=>p.hidden=p.getAttribute('data-lhpane')!==b.dataset.lh);
 });
}
function paintCross(box,them,me,nick,viewerOk){
 if(!box)return;
 if(!viewerOk){box.hidden=false;box.innerHTML=`<section class="card lh-card"><h3>Da scoprire insieme</h3><p class="muted small">Accedi con Discord e vota nel catalogo: qui vedi i titoli che ${E(nick)} ha votato alto e tu non hai ancora guardato, e viceversa.</p>${A.READY?'<button class="btn sm" id="lhlogin">Accedi con Discord</button>':''}</section>`;
  const b=q('#lhlogin',box);b&&(b.onclick=()=>A.login());return}
 const {themYou,youThem}=crossovers(them,me);
 if(!themYou.length&&!youThem.length){box.hidden=true;box.innerHTML='';return}
 box.hidden=false;
 box.innerHTML=`<section class="card lh-card" id="lhcross">
   <div class="t10-head"><div><h3>Da scoprire insieme</h3><p class="muted small">Titoli votati almeno ${HIGH} da uno dei due, che l'altro non ha ancora guardato (o ha solo in lista «voglio»).</p></div></div>
   <div class="lh-cols">
    <div><p class="label">Li ha votati alto ${E(nick)}, tu non li hai visti</p>${crossList(themYou,'Niente da consigliarti, per ora.')}</div>
    <div><p class="label">Li hai votati alto tu, ${E(nick)} non li ha visti</p>${crossList(youThem,'Niente da consigliargli, per ora.')}</div>
   </div>
  </section>`;
}

async function fetchPlays(d){
 if(A.DEMO)return demoPlays();
 if(!A.sb||missing||!/^\d{5,25}$/.test(d))return[];
 const {data,error}=await A.sb.from('listen_plays').select('track,artist,album,album_art_url,track_url,started_at,ended_at,listened_s,duration_s,skipped').eq('discord_id',d).order('ended_at',{ascending:false}).limit(40);
 if(error){if(/listen_plays|schema|relation|does not exist/i.test(error.message||''))missing=true;return[]}
 return data||[];
}
async function fetchTops(d){
 if(A.DEMO)return demoTops(demoPlays());
 if(!A.sb||missing||!/^\d{5,25}$/.test(d))return{tracks:[],artists:[]};
 const [t,a]=await Promise.all([
  A.sb.from('listen_top_tracks').select('track,artist,album,album_art_url,track_url,plays,listened_s,skips').eq('discord_id',d).order('listened_s',{ascending:false}).limit(12),
  A.sb.from('listen_top_artists').select('artist,plays,listened_s,tracks').eq('discord_id',d).order('listened_s',{ascending:false}).limit(12)
 ]);
 if((t.error&&/listen_top|schema|relation|does not exist/i.test(t.error.message||''))||(a.error&&/listen_top|schema|relation|does not exist/i.test(a.error.message||''))){missing=true;return{tracks:[],artists:[]}}
 return{tracks:t.data||[],artists:mergeArtists(a.data||[])};
}

async function mount(opts){
 opts=opts||{};
 did=opts.did||'';
 const nick=opts.nick||'questo membro',isMe=!!opts.isMe;
 const box=q('#nplisten'),cross=q('#npcross');
 try{
  const [plays,tops]=await Promise.all([fetchPlays(did),fetchTops(did)]);
  paintListen(box,plays,tops,nick,isMe);
 }catch(e){if(box){box.hidden=true;box.innerHTML=''}}
 if(isMe){if(cross){cross.hidden=true;cross.innerHTML=''}return}
 try{
  let them=opts.themRatings||[],me=opts.myRatings||[];
  if(!A.DEMO&&A.sb&&opts.themDid&&opts.meDid&&!missing){
   const {data,error}=await A.sb.rpc('rating_crossovers',{p_them:opts.themDid,p_me:opts.meDid,p_min:HIGH});
   if(!error&&Array.isArray(data)){
    them=data.filter(r=>r.direction==='them_you_missed');
    me=data.filter(r=>r.direction==='you_them_missed');
    paintCross(cross,them,me,nick,!!opts.meDid);
    return;
   }
  }
  paintCross(cross,them,me,nick,!!opts.viewerOk||!!opts.meDid||!!A.DEMO);
 }catch(e){if(cross){cross.hidden=true;cross.innerHTML=''}}
}

window.STASKYS_LISTEN={mount,crossovers,closeDemo:demoPlays,splitArtists,fmtArtists,mergeArtists,paintListen};
})();
