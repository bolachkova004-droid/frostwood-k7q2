(() => {
"use strict";
const D = JSON.parse(document.getElementById('case').textContent);
const BOT = "https://t.me/IrisSchoolGamesBot";
let tg = null;
const KEY = "case2-"+D.id;
let S = load();
function fresh(){ return {lang:S0lang(), started:false, found:[], opened:[], asked:[],paused:null, words:{}, mistakes:0, min:0, done:false, mute:false}; }
function S0lang(){ try{ const o=JSON.parse(localStorage.getItem(KEY)||"{}"); return o.lang||"en"; }catch(e){ return "en"; } }
function load(){ try{ return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)||"{}")); }catch(e){ return fresh(); } }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const RU = () => S.lang==="ru";
const plain = t => String(t).replace(/\{([^|}]+)\|[^}]+\}/g,"$1");
function has(id){ return S.found.includes(id); }
function allEv(){ const a=[]; for(const l of D.places) for(const h of l.spots) if(h.ev) a.push(h.ev); for(const p of D.people) for(const q of p.qs) if(q.ev) a.push(q.ev); return a; }
function evTitle(id){ const e=allEv().find(x=>x.id===id); return e?e.t:id; }
const TITLE = () => RU()? D.subtitle : D.title;

/* ---------- звук и вибрация ---------- */
let AC=null;
function snd(kind){
  if (S.mute) return;
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const seq = {tap:[[660,.04]], found:[[523,.09],[659,.09],[784,.18]], open:[[392,.07],[523,.07],[784,.2]], bad:[[180,.22]], win:[[523,.12],[659,.12],[784,.12],[1047,.35]], tick:[[1200,.03]]}[kind]||[];
    let t=AC.currentTime;
    for(const [f,d] of seq){ const o=AC.createOscillator(), g=AC.createGain(); o.type=kind==="bad"?"sawtooth":"triangle"; o.frequency.value=f; g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(kind==="bad"?.05:.12,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t+d+.02); t+=d*.8; }
  }catch(e){}
}
function haptic(t){ try{ tg&&tg.HapticFeedback&&(t==="light"?tg.HapticFeedback.impactOccurred("light"):tg.HapticFeedback.notificationOccurred(t)); }catch(e){} }

/* ---------- часы ---------- */
let lastPlus=0;
function tick(m){ if(!D.clock||!m) return; S.min += m; lastPlus=m; }
function clockStr(){ const [h,mm]=D.clock.start.split(":").map(Number); let t=h*60+mm+S.min; t%=1440; return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0"); }
function late(){ return D.clock && S.min >= D.clock.limit; }
function clockSvg(size){ const [h,mm]=D.clock.start.split(":").map(Number); const t=h*60+mm+S.min; const ma=(t%60)*6, ha=((t/60)%12)*30;
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="10" y1="10" x2="10" y2="5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" transform="rotate(${ha} 10 10)"/><line x1="10" y1="10" x2="10" y2="3.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" transform="rotate(${ma} 10 10)"/></svg>`; }


const app = $("#app"), nav = $("#nav");
const prefersStill = matchMedia("(prefers-reduced-motion: reduce)");
const paused = () => S.paused ?? prefersStill.matches;
const roomOf = id => D.places.find(a=>a.id===id);
const witness = id => D.people.find(a=>a.id===id);
const lbl = s => RU() ? s.labelRu||s.label : s.label;
const pname = l => RU() ? l.ru : l.name;
const pad = n => String(n).padStart(2,"0");
const words = () => Object.keys(S.words).length;
const all = allEv().length;
const motionState = { x: .5, y: .5, time: -Infinity };
let view={name:"title"}, selecting="", proof=[], modal=null, pending=null;
let lastFocus, tipTimer, toastTimer;
const icons = {
 emblem:'<path d="M12 1c-.6 7.6-3.4 10.4-11 11 7.6.6 10.4 3.4 11 11 .6-7.6 3.4-10.4 11-11C15.4 11.4 12.6 8.6 12 1Z"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="m4 4 2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 right:'<path d="M3 12h17m-6-6 6 6-6 6"/>',left:'<path d="M21 12H4m6-6-6 6 6 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>', check:'<path d="m4 12 5 5L20 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 eye:'<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 places:'<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"/>',
 people:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5q6 3 0 6m2 3q4 1 4 6"/>',
 notes:'<path d="M5 3h13a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5ZM3 8h4m-4 4h4m-4 4h4m4-8h5m-5 4h3"/>',
 accuse:'<path d="M12 3v18M4 6h16M8 21h8M5 6l-4 9h8L5 6zm14 0-4 9h8zM1 15q4 5 8 0m6 0q4 5 8 0"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
 pause:'<path stroke-width="3" d="M8 5v14m8-14v14"/>',play:'<path d="M6 4v16l13-8Z" fill="currentColor"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 1 6 6m-6 0 6-6"/>',
 language:'<path d="M2 6h11M8 3v3m3 0q-1 7-8 10m2-7q2 4 6 6m1 6 5-13 5 13m-8-4h6"/>',
 reset:'<path d="M3 4v6h6M4 10a8.6 8.6 0 1 1 1 7"/>',
 clue:'<path d="M3 6h7l2 2h9v12H3zm3-3h6l2 2h5"/>',
 zoom:'<circle cx="10" cy="10" r="7"/><path d="M6.5 10h7M10 6.5v7M15 15l6 6"/>'
};
function icon(k,size=20) {
  return `<svg width="${size}" height="${size}" class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
}
function tool(key,glyph,label) {
  return `<button class="tool" data-${key} title="${label}" aria-label="${label}">${icon(glyph,18)}</button>`;
}
function tools() {
  return tool('motion',paused()?'play':'pause',paused()?'Включить анимацию':'Остановить анимацию') +
    tool('mute',S.mute?'mute':'sound',S.mute?'Включить звук':'Выключить звук');
}
function updateTools(){
  document.documentElement.classList.toggle("still",paused());
  for(const node of document.querySelectorAll(".tools")) node.innerHTML=tools();
  animation.sync();
}
function toast(text) {
  const box=$("#toast");
  box.textContent=text; box.classList.add("on");
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.classList.remove("on"),2300);
}
function marker(word,translation) {
  return `<button class="g${S.words[word]?' seen':''}" data-w="${esc(word)}" data-tr="${esc(translation)}">${esc(word)}</button>`;
}
function gloss(t) {
  return String(t).split(/(\{[^|}]+\|[^}]+\})/g).map(s=>s[0]==='{' ? marker(...s.slice(1,-1).split('|')):esc(s)).join('');
}
function block(en,ru) {
  return RU()? `<p class="txt">${esc(ru||plain(en))}</p>`:
    `<p class="txt" lang="en">${gloss(en)}</p>`+(ru?`<button class="rub" data-ru aria-expanded="false">${icon("language",16)} Перевод</button><p class="ru" hidden>${esc(ru)}</p>`:"");
}
function showTip(el) {
  clearTip();
  if(!S.words[el.dataset.w]) snd("tick");
  S.words[el.dataset.w]=el.dataset.tr; save(); el.classList.add("seen");
  const t=document.createElement("div"); t.className="tip";t.setAttribute('role','status');
  t.textContent=el.dataset.w+" — "+el.dataset.tr;
  (modal||document.body).appendChild(t);
  const r=el.getBoundingClientRect();
  t.style.left=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+(r.width-t.offsetWidth)/2))+'px';
  t.style.top=(r.top>t.offsetHeight+12?r.top-t.offsetHeight-8:r.bottom+8)+'px';
  tipTimer=setTimeout(clearTip,2600);
}
function clearTip(){ clearTimeout(tipTimer);document.querySelector('.tip')?.remove(); }
function heading(title,sub=''){
  return `<div class="section-title"><h1>${esc(title)}</h1>${sub?`<span>${esc(sub)}</span>`:''}</div>`;
}
function masthead(){
  return `<div class="bar mast"><div class="brand">${icon("emblem",23)} Iris School</div><div class="tools">${tools()}</div></div>`;
}
function inventory(){
  const foundItems=[];
  for(const l of D.places)for(const s of l.spots){
    if(!S.opened.includes(s.id)||!s.ev&&s.id!=='ticket')continue;
    const full=['bag','switch','scarf'].includes(s.id);
    const art=full?s.id:l.id;
    const [x,y]=full?[50,50]:s.xy;
    const pos=(n,len)=>Math.max(0,Math.min(100,(n-50/len)*len/(len-1)));
    const width=full?2:4,height=width/1.5;
    foundItems.push(`<button title="${esc(lbl(s))}" aria-label="${esc(lbl(s))}" data-item="${l.id}:${s.id}" style="background-image:url(art/${art}.webp);background-size:${width*100}% auto;background-position:${pos(x,width)}% ${pos(y,height)}%"></button>`);
  }
  return `<div class="inventory">${foundItems.join('')}</div>`;
}
function header(){
  const urgent=D.clock&&D.clock.limit-S.min<=12;
  const status=D.clock?`<span class="time${urgent?' urgent':''}" id="clk">${clockSvg(17)} ${clockStr()}</span>`:'';
  return `<header class="bar"><button class="home" data-go="title" title="К обложке" aria-label="К обложке">${icon('emblem',23)}<span class="long-name">${esc(TITLE())}</span><span class="short-name">${D.clock?(RU()?'Фроствуд':'Frostwood'):(RU()?'Беллвуд':'Bellwood')}</span></button>
    ${inventory()}${status}<button class="count" data-go="notes" aria-label="Блокнот, улик ${S.found.length} из ${all}">${icon('clue',18)}<span id="total">${S.found.length}/${all}</span></button>
    <div class="tools">${tools()}</div></header>`;
}
const back=(where,name)=>`<button class="back" data-go="${where}">${icon('left',17)} ${name}</button>`;
function picture(id,cls=''){
  return `<img class="${cls}" src="art/${id}.webp" alt="" draggable="false">`;
}
function scene(id,spots,alt) {
  const npc=!!witness(id);
  const points=(spots||[]).map((s,i)=>{
    const done=S.opened.includes(s.id);
    return `<button class="hs${done?' done':''}" style="left:${s.xy[0]}%;top:${s.xy[1]}%;--n:${i}" data-spot="${id}:${s.id}" aria-label="${esc(lbl(s))}" title="${esc(lbl(s))}"><i>${done?icon('check',15):i+1}</i></button>`;
  }).join('');
  return `<div class="scene" data-scene="${id}"><img class="plate" alt="${esc(alt||'')}" src="art/${id}${npc?'-idle':''}.webp" draggable="false" fetchpriority="high">${npc?picture(id,"talk"):""}<canvas class="life" aria-hidden="true"></canvas>${points}${spots?'<canvas class="lens" hidden aria-hidden="true"></canvas>':''}</div>`;
}
function cover(){
  const label=S.done?"Посмотреть финал":S.started?"Продолжить дело":"Открыть дело";
  const gameTitle=RU()?esc(TITLE()):D.clock?'Midnight at <span>Frostwood</span>':'The Empty <span>Frame</span>';
  return `${masthead()}<section class="book">
    <div class="cover-art">${scene('title',null,D.clock?'Отель «Фроствуд» в заснеженных горах':'Музей Беллвуда под вечерним дождём')}
      <div class="cover-name"><div class="kicker">${esc(RU()?D.kickerRu:D.kicker)}</div><h1>${gameTitle}</h1>
      <div class="subtitle">${esc(RU()?D.title:D.subtitle)}</div></div>
    </div>
    <div class="reading">
      <div class="lang" aria-label="Язык игры">${['en','ru'].map((lang,i)=>`<button aria-pressed="${S.lang===lang}" data-lang="${lang}">${i?'Русский':'English'} <small>${i?'детектив':D.level.replace('English ','')}</small></button>`).join('')}</div>
      <div class="meta">${icon("clock",15)} ${esc(D.length)} <b></b> ${RU()?'3 подозреваемых':'Перевод по нажатию на слово'}</div>
      <div class="intro">${block(D.intro.en,D.intro.ru)}</div>
      <button class="cta" data-start>${label} ${icon('right',22)}</button>
      ${S.started?`<button class="reset" data-reset>${icon('reset',16)} Начать заново</button>`:''}
    </div>
  </section>`;
}
function tipLine(){
  const n=D.accuse.min-S.found.length;
  return `${puzzleLink()}<div class="guide">${icon(n>0?'search':'accuse',19)}<span>${n>0?`Найдите ещё ${n} ${n===1?'улику':n<5?'улики':'улик'}, чтобы назвать виновного.`:'Улик достаточно. Откройте раздел «Виновный» и выберите три доказательства.'}</span></div>`;
}
function places(){
  const complete=D.places.filter(l=>l.spots.every(s=>S.opened.includes(s.id))).length;
  return header()+heading("Места",complete+" / "+D.places.length)+
    `<div class="rooms">${D.places.map((l,i)=>{
      const locked=l.needs&&!l.needs.every(has);
      const n=l.spots.filter(s=>S.opened.includes(s.id)).length;
      return `<button class="room${locked?' locked':''}" data-place="${l.id}" aria-disabled="${!!locked}">
        ${picture(l.id)}<span class="shade"></span>
        <span class="room-id">${pad(i+1)}</span><span class="counter">${locked?icon('lock',17):n===l.spots.length?icon('check',17):icon('search',15)+' '+n+'/'+l.spots.length}</span>
        <span class="room-name">${esc(pname(l))}<small>${esc(locked?l.lockMsg:RU()?l.name:l.ru)}</small></span></button>`;
    }).join('')}</div>`+tipLine();
}
function place(id){
  const l=roomOf(id);
  return header()+`<div class="subbar">${back('places','Все места')}<span>${esc(pname(l))}</span><small>${l.spots.filter(i=>S.opened.includes(i.id)).length} / ${l.spots.length}</small></div>`+`<div class="inspect"><div class="visual">
    ${scene(l.id,l.spots,l.ru)}
    <div class="under-scene"><button data-points aria-pressed="false">${icon("eye",17)} Подсветка</button><span id="guidance">Ищите предметы</span><button class="lens-switch" data-lens aria-pressed="false">${icon('zoom',17)} Лупа</button></div></div>
    <div class="room-text"><h1>${esc(pname(l))}</h1>${RU()?'':`<div class="subtitle">${esc(l.ru)}</div>`}
      ${block(l.desc,l.descRu)}
      <div class="choices">${l.spots.map((s,i)=>{
        const done=S.opened.includes(s.id);
        return `<button class="choice${done?' done':''}" data-spot="${id}:${s.id}"><span class="idx">${i+1}</span><span>${esc(lbl(s))}</span>${icon(done?'check':isPuzzle(s)?'lock':'right',17)}</button>`;
      }).join('')}</div></div></div>`;
}
function people(){
  return header()+heading('Люди',String(D.people.length))+`<div class="cast">${D.people.map(p=>{
    const n=p.qs.filter(q=>S.asked.includes(p.id+q.k)).length;
    const available=p.qs.filter(q=>!q.needs||q.needs.every(has)).length;
    return `<button class="person" data-person="${p.id}">${picture(p.id)}
      <span class="identify"><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small></span>
      <span class="answered">${n}/${available}</span>${icon('right',16)}</button>`;
  }).join('')}</div>`+tipLine();
}
function person(id) {
  const p=witness(id);
  const asked=S.asked.map(k=>p.qs.find(q=>k===id+q.k)).filter(Boolean);
  const avail=p.qs.filter(q=>!S.asked.includes(p.id+q.k)&&(!q.needs||q.needs.every(has)));
  const hidden=p.qs.some(q=>q.needs&&!q.needs.every(has));
  const history=asked.map(q=>{
    const wait=pending===p.id+q.k;
    return `<div class="bubble q">${esc(RU()?q.qRu||q.q:q.q)}</div><div class="bubble a">${wait?'<span class="dots" aria-label="Отвечает"><i></i><i></i><i></i></span>':block(q.a,q.ru)}</div>`;
  });
  const conversation=history.length?`<div class="chat" aria-live="polite">${history[history.length-1]}</div>`:"";
  return header()+`<div class="subbar">${back('people','Все люди')}<span>${esc(p.name)}</span><small>${asked.length} / ${p.qs.length}</small></div>`+`<section class="interview"><div class="profile">
    <div class="photo">${scene(p.id,null,p.name)}</div>
    <div class="bio"><div class="speaker"><h1>${esc(p.name)}</h1><div class="subtitle">${esc(p.role)}</div></div>
    ${conversation||block(p.intro,p.introRu)}</div></div>
    <div class="replies"><div class="dossier"><div class="kicker">Собеседник · ${pad(D.people.indexOf(p)+1)}</div><h2>${esc(p.name)}</h2><p class="role">${esc(p.role)}</p>${asked.length?block(p.intro,p.introRu):''}</div><div class="choices">${pending?'':avail.map(q=>`<button class="choice" data-ask="${id}:${q.k}"><span>${esc(RU()?q.qRu||q.q:q.q)}</span>${icon('right',17)}</button>`).join('')}</div>
    ${hidden&&!pending?'<p class="hint-line">Когда найдёте больше улик, появятся новые вопросы.</p>':''}
    ${asked.length&&!avail.length&&!pending?back('people','К списку собеседников'):''}
    ${history.length>1?`<details class="transcript"><summary>Предыдущие ответы · ${history.length-1}</summary>${history.slice(0,-1).join('')}</details>`:''}</div></section>`;
}
function ask(pid,k) {
  if(pending||S.asked.includes(pid+k))return;
  const q=witness(pid).qs.find(q=>q.k===k);
  // Persist the answer and its evidence together, even if the webview is closed mid-reply.
  S.asked.push(pid+k); tick(D.clock?.ask);
  const added=q.ev&&!has(q.ev.id);
  if(added) S.found.push(q.ev.id);
  save();snd('tap');pending=pid+k;
  render(false);
  const latest=()=>{ const el=$('.interview'); if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start',behavior:paused()?'auto':'smooth'}); };
  latest();
  const ticket=S;
  setTimeout(()=>{
    if(ticket!==S)return;
    pending=null;
    if(view.name==='person'){
      render(false);
      if(view.arg===pid){ latest(); respond(pid); }
    }
    if(added) found(q.ev);
  },paused()?0:680);
}
function notes(){
  const entries=Object.entries(S.words);
  return header()+(S.done?back('end','К финалу'):'')+heading('Блокнот')+puzzleLink()+`<div class="notebook"><section>
    <h2>Улики <small>${S.found.length} / ${all}</small></h2>
    ${S.found.map((id,i)=>`<button data-review="${id}" class="entry"><b>${pad(i+1)}</b><span>${esc(evTitle(id))}</span>${icon('right',17)}</button>`).join('')||'<p class="hint-line">Осмотрите комнаты и поговорите с героями. Здесь появятся ваши находки.</p>'}
    </section>
    ${RU()&&!entries.length?'':`<section><h2>Словарь <small>${words()}</small></h2>
    ${entries.map(([w,t])=>`<div class="entry word"><b lang="en">${esc(w)}</b><span>${esc(t)}</span></div>`).join('')||'<p class="hint-line">Нажимайте на подчёркнутые слова. Они сохранятся здесь вместе с переводом.</p>'}</section>`}</div>`;
}
function accuse(){
  return header()+heading('Кто виновен?')+`<p class="prompt">Выберите подозреваемого и три улики, которые доказывают его вину.</p>
    <div class="verdict"><section class="pick suspects"><h2>Подозреваемые</h2>
    ${D.people.filter(p=>!p.notSuspect).map(p=>`<label><input type="radio" name="s" value="${p.id}" ${selecting===p.id?'checked':''}>${picture(p.id)}<span><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small></span></label>`).join('')}
    </section><section class="pick"><h2>Доказательства <small id="picked">${proof.length} / ${D.accuse.pick}</small></h2>
    ${S.found.map(id=>`<label><input type="checkbox" name="e" value="${id}" ${proof.includes(id)?'checked':''}><span>${esc(evTitle(id))}</span></label>`).join('')}
    <p id="ah" role="status" hidden></p>
    <button class="cta" data-judge>Обвинить ${icon('right')}</button></section></div>`;
}
app.addEventListener('change',e=>{
  if(view.name!=='accuse')return;
  if(e.target.name==='s')selecting=e.target.value;
  proof=[...app.querySelectorAll('input[name=e]:checked')].map(e=>e.value);
  $("#picked").textContent=proof.length+' / '+D.accuse.pick;
  $('#ah').hidden=true;
});
function judge(){
  const cfg=D.accuse;
  function fail(message,wrong=false){
    if(wrong){S.mistakes++;save();}
    const h=$("#ah"); h.hidden=false; h.textContent=message;
    snd('bad');haptic('error');
    h.scrollIntoView({block:'nearest'});
  }
  if(!selecting)return fail('Выберите подозреваемого.');
  if(proof.length!==cfg.pick)return fail('Отметьте ровно три улики.');
  if(selecting!==cfg.who)return fail(cfg.wrong[selecting]||'Перечитайте улики.',true);
  const mismatch=proof.find(id=>!cfg.proof.includes(id));
  if(mismatch)return fail('Подозреваемый выбран верно. Улика «'+evTitle(mismatch)+'» не доказывает его вину. Замените её.',true);
  S.done=true;save();go("end");snd('win');haptic('success');
}
function end(){
  const stars=Math.max(1,3-Math.floor(S.mistakes/2)-(late()?1:0));
  return masthead()+`<section class="book finale"><div class="cover-art">
    ${scene('end',null,D.clock?'Золотая звезда на ёлке':'«Синяя птица» вновь в галерее')}
    <div class="cover-name"><div class="stars" aria-label="${stars} из 3">${[0,1,2].map(n=>`<span style="--n:${n}">${n<stars?'★':'☆'}</span>`).join('')}</div>
    <h1>Дело закрыто</h1></div></div><div class="reading">
    ${D.clock?`<div class="kicker">${late()?'После полуночи':'Успели до полуночи'}</div>`:''}
    <div class="intro">${block(D.epilogue.en,D.epilogue.ru)}</div>
    <div class="stats"><span>Задачи <b>${challengeCount()}/${challengeTotal}</b></span><span>Улики <b>${S.found.length}/${all}</b></span><span>Ошибки <b>${S.mistakes}</b></span>${RU()?'':`<span>Слова <b>${words()}</b></span>`}</div>
    <a class="cta" href="${BOT}" data-bot>${esc(D.ctaText)} ${icon('right')}</a>
    <div class="end-actions"><button class="reset" data-go="notes">${icon('notes',17)} Блокнот</button>
    <button class="reset" data-reset>${icon('reset',17)} Сыграть заново</button></div>
    </div></section>`;
}
function render(animate=true) {
  clearTip();
  const {name,arg}=view;
  const pages={title:cover,places,place,people,person,notes,accuse,end};
  const tab={place:"places",person:"people"}[name]||name;
  document.body.dataset.view=name;
  app.className=animate?'enter':'';
  app.innerHTML=pages[name](arg);
  nav.hidden=!S.started||S.done||name==='title'||name==='end';
  if(!nav.hidden) nav.innerHTML=Object.entries({places:'Места',people:'Люди',notes:'Блокнот',accuse:'Виновный'}).map(([id,t])=>{
    const ready=S.found.length>=D.accuse.min;
    return `<button data-go="${id}" ${id===tab?'aria-current="page"':''} ${id==='accuse'&&!ready?'disabled':''}>${icon(id==='accuse'&&!ready?'lock':id,20)}${t}</button>`;
  }).join('');
  if(lastPlus&&$('#clk')){
    const t=document.createElement("span");t.className='plus';t.textContent='+'+lastPlus+' мин';$('#clk').appendChild(t);
    lastPlus=0;setTimeout(()=>t.remove(),1300);
  }
  bindScene();
  animation.sync();tgBack();
}
function go(name,arg){
  if(modal)closeModal(false);
  view={name,arg};render();window.scrollTo(0,0);
}
function showModal(html,kind=''){
  clearTip();
  if(!modal){
    lastFocus=document.activeElement;
    modal=document.createElement('div');modal.className='veil';
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','dialogueTitle');
    document.body.appendChild(modal);
    app.inert=true;nav.inert=true;
    document.body.classList.add('overlay');
  }
  modal.innerHTML=`<section class="sheet ${kind}">${tool('close','close','Закрыть')}${html}</section>`;
  modal.querySelector('[data-close]').focus({preventScroll:true});
  modal.scrollTop=0;animation.sync();tgBack();
}
function closeModal(focus=true){
  if(!modal)return;
  clearTip();modal.remove();modal=null;
  app.inert=false;nav.inert=false;
  document.body.classList.remove('overlay');
  if(focus&&lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  animation.sync();tgBack();
}
function confirmReset(){
  showModal(`<div class="info"><h2 id="dialogueTitle">Начать дело заново?</h2>
  <p class="txt">Улики, ответы и словарь этого дела будут удалены.</p>
  <button class="cta" data-confirm>Начать заново</button>
  <button class="reset" data-close>Отмена</button></div>`);
}
const LOCK_SVG=`<svg class="lock" viewBox="0 0 56 64"><path class="sh" d="M16 30 V20 a12 12 0 0 1 24 0 V30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><rect x="8" y="28" width="40" height="32" rx="7" fill="var(--accent)"/><circle cx="28" cy="42" r="4" fill="var(--paper)"/><rect x="26.5" y="44" width="3" height="8" rx="1.5" fill="var(--paper)"/></svg>`;

function askLock(room,s,practice=false){
  const L=RU()&&s.lock.ru?s.lock.ru:s.lock;
  showModal(`<div class="info challenge">${LOCK_SVG}<h2 id="dialogueTitle">Замок</h2>
    <p class="txt">${RU()?esc(L.q):gloss(L.q)}</p><div class="choices">${L.opts.map((o,i)=>`<button class="choice opt" data-answer="${i}">${esc(o)}</button>`).join('')}</div><p class="hint" role="status" hidden></p></div>`);
  const content=modal.querySelector('.challenge');
  content.addEventListener('click',e=>{
    const b=e.target.closest('.opt');if(!b||content.dataset.solved)return;
    if(+b.dataset.answer===L.a){
      content.dataset.solved=1;b.classList.add("good");
      content.querySelector('.lock').classList.add('open');
      snd('open');haptic('success');
      setTimeout(()=>{if(content.isConnected)practice?puzzleBook(s.id):reveal(room,s);},paused()?0:540);
    }else{
      if(!practice&&!b.classList.contains('bad')){S.mistakes++;save();}
      b.classList.add("bad");snd('bad');haptic('error');
      const h=content.querySelector('.hint');h.hidden=false;h.textContent=L.hint;
    }
  });
}
function found(ev){
  snd('found');haptic('success');
  if(!modal)toast("В блокноте — "+ev.t);
}
function detail(l,s,added=false){
  const full=['bag','switch','scarf'].includes(s.id);
  // A magnified crop of the actual inspection target, except for newly uncovered objects.
  const [x,y]=s.xy;
  const art=s.id==='waiter'?scene('waiter',null,lbl(s)):full?scene(s.id,null,lbl(s)):`<div class="detail" style="--x:${Math.min(50,Math.max(0,x-25))}%;--y:${Math.min(68,Math.max(0,y-16))}%">${picture(l.id)}</div>`;
  const count=l.spots.filter(i=>!S.opened.includes(i.id)).length;
  showModal(`${art}<div class="info">
    <div class="kicker">${esc(pname(l))}</div><h2 id="dialogueTitle">${esc(lbl(s))}</h2>
    ${block(s.text,s.ru)}
    ${s.ev?`<div class="evidence">${icon('notes',18)}<div><b>${added?'Добавлено в блокнот':'В блокноте'}</b>${esc(s.ev.t)}</div></div>`:''}
    <button class="cta" ${view.name==='place'&&view.arg===l.id&&!count?'data-go="places"':'data-close'}>${view.name==='notes'?'К блокноту':view.name!=='place'||view.arg!==l.id?'Вернуться':count?'Продолжить осмотр':'Все места'} ${icon('right',18)}</button></div>`,full?'reveal':'');
}
function reveal(l,s) {
  const added=s.ev&&!has(s.ev.id);
  if(!S.opened.includes(s.id)){
    S.opened.push(s.id);tick(D.clock?.spot);
    if(added)S.found.push(s.ev.id);
    save();render(false);
    lastFocus=app.querySelector('.choice[data-spot="'+l.id+':'+s.id+'"]');
  }
  detail(l,s,added);
  if(added)found(s.ev);
}
function review(id){
  for(const l of D.places){
    const s=l.spots.find(t=>t.ev?.id===id);
    if(s)return detail(l,s);
  }
  for(const p of D.people){
    const q=p.qs.find(t=>t.ev?.id===id);
    if(q)return showModal(`<div class="info"><h2 id="dialogueTitle">${esc(p.name)}</h2>${block(q.a,q.ru)}
        <button class="cta" data-close>К блокноту</button></div>`);
  }
}
function backAction(){
  if(modal)return closeModal();
  if(app.querySelector('.examining'))return $('[data-lens]').click();
  if(S.done&&view.name==='notes')return go('end');
  go(({place:'places',person:'people',people:'places',notes:'places',accuse:'places'})[view.name]||'title');
}
function tgBack(){
  try{
    if(!tg?.BackButton||!tg.initData||!tg.isVersionAtLeast('6.1'))return;
    if(modal||view.name!=='title')tg.BackButton.show();else tg.BackButton.hide();
  }catch{}
}
function connect(){
  if(tg||!window.Telegram?.WebApp)return;
  tg=window.Telegram.WebApp;
  try{
    tg.ready();tg.expand();
    if(tg.initData&&tg.isVersionAtLeast('6.1')){
      tg.BackButton.onClick(backAction);
      tgBack();
      if(tg.isVersionAtLeast('6.9'))tg.setHeaderColor(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
    }
  }catch{}
}
document.addEventListener("keydown",e=>{
  if(e.key==='Escape'&&(modal||$('.examining')))backAction();
  if(e.key==='Tab'&&modal){
    const b=modal.querySelectorAll('button:not([disabled])'),first=b[0],last=b[b.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});
document.addEventListener('click',e=>{
  if(e.target===modal)return closeModal();
  const b=e.target.closest("button,a");
  if(!b||b.disabled||(modal&&!modal.contains(b)))return;
  const d=b.dataset;
  if("close" in d)return closeModal();
  if(d.w)return showTip(b);
  if('ru' in d){
    const ru=b.nextElementSibling;ru.hidden=!ru.hidden;
    b.setAttribute('aria-expanded',!ru.hidden);return;
  }
  if(d.lang){S.lang=d.lang;save();snd('tap');render(false);return;}
  if('motion' in d){S.paused=!paused();save();updateTools();toast(paused()?'Анимация остановлена':'Анимация включена');return;}
  if('mute' in d){S.mute=!S.mute;save();updateTools();if(!S.mute)snd('tap');return;}
  if('start' in d){S.started=true;save();snd('open');return go(S.done?'end':'places');}
  if('reset' in d)return confirmReset();
  if('confirm' in d){
    const {lang,mute,paused:hold}=S;
    S=Object.assign(fresh(),{lang,mute,paused:hold});
    pending=null;proof=[];selecting='';lastPlus=0;save();return go('title');
  }
  if('judge' in d)return judge();
  if('bot' in d&&tg?.initData&&tg.openTelegramLink){
    try{tg.openTelegramLink(BOT);e.preventDefault();}catch{}return;
  }
  if(d.go){snd('tap');return go(d.go);}
  if(d.place){
    const l=roomOf(d.place);
    if(l.needs&&!l.needs.every(has)){toast(l.lockMsg);snd('bad');return;}
    snd('tap');return go('place',l.id);
  }
  if(d.spot){
    const [pid,sid]=d.spot.split(':'),l=roomOf(pid),s=l.spots.find(it=>it.id===sid);
    snd('tap');haptic('light');
    if(!S.opened.includes(s.id)){
      if(puzzles[s.id])return challenge(l,s);
      if(s.lock)return askLock(l,s);
    }
    return reveal(l,s);
  }
  if(d.person){snd('tap');return go('person',d.person);}
  if(d.ask)return ask(...d.ask.split(':'));
  if(d.item){const [id,sid]=d.item.split(':'),l=roomOf(id);return detail(l,l.spots.find(s=>s.id===sid));}
  if('puzzles' in d)return puzzleBook();
  if(d.replay){
    const [pid,sid]=d.replay.split(':'),l=roomOf(pid),s=l.spots.find(t=>t.id===sid);
    if(!S.done&&!S.opened.includes(s.id))return;
    if(s.lock)return askLock(l,s,true);
    return challenge(l,s,true);
  }
  if(d.review)return review(d.review);
});
const puzzles={
  box:{kind:'order',name:'Инкрустация на крышке',
    items:['moon','tree','bell','snowflake'],labels:['Луна','Ёлка','Колокол','Снежинка'],
    en:'The moon is first. The bell is immediately to the right of the tree. The snowflake is not next to the moon.',
    ru:'Луна стоит первой. Колокол находится сразу справа от ёлки. Снежинка не соседствует с луной.',
    help:'Для ёлки и колокола нужны два места подряд. Если занять ими третье и четвёртое, снежинка окажется рядом с луной.',answer:[0,1,2,3],start:[1,3,2,0]},
  view:{kind:'trail',name:'Следы за окном',
    en:'Start at the hotel. Follow every footprint once. Move one square at a time, never diagonally. Finish at the shed.',
    ru:'Начните у отеля. Пройдите по всем следам ровно по одному разу и дойдите до сарая. Двигайтесь по соседним клеткам без диагоналей.',
    help:'Не сворачивайте к сараю слишком рано. Сначала идите вверх два шага, затем вправо и вниз.',start:[12],answer:[12,8,4,5,9,13,14,15,11,7,6,2,3]},
  oven:{kind:'clock',name:'Механический таймер',
    en:'Nick took the cookies out at 11 p.m. They were in the oven for twenty minutes. Set the clock to the time he put them in.',
    ru:'Ник достал печенье в 11 вечера. Оно провело в духовке двадцать минут. Выставьте на часах время начала выпечки.',
    help:'Отнимите двадцать минут от одиннадцати. Длинная стрелка должна указывать на восьмёрку.',start:[9,10],answer:[10,40]},
  notes:{kind:'tiles',name:'Открытка из рукописи',
    en:'Turn the six pieces of the postcard to see which hotel Ivy is writing about.',
    ru:'Поверните шесть фрагментов открытки, чтобы узнать, о каком отеле пишет Айви.',
    help:'Ориентируйтесь по окнам. Совместите крышу отеля и линию гор.',start:[3,2,1,3,1,2],answer:[0,0,0,0,0,0]},
  cocoa:{kind:'radio',name:'Радиоприёмник Айви',
    en:'The concert is on the station exactly halfway between 94.0 and 101.0 FM. Tune the radio.',
    ru:'Концерт передают на частоте ровно посередине между 94,0 и 101,0 FM. Настройте приёмник.',
    help:'Между частотами 7 МГц. Прибавьте половину этого расстояния к 94,0.',start:[930],answer:[975]}
};

const isPuzzle=s=>!!(s.lock||puzzles[s.id]);
const challengeTotal=D.places.flatMap(l=>l.spots).filter(isPuzzle).length;
const challengeCount=()=>D.places.flatMap(l=>l.spots).filter(s=>isPuzzle(s)&&S.opened.includes(s.id)).length;
const marks = {
  tree:'<path d="M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4"/>',
  moon:'<path d="M19 16A9 9 0 0 1 9 4a9 9 0 1 0 10 12Z"/>',
  bell:'<path d="M10 4V3a2 2 0 0 1 4 0v1M4 17q2-3 2-7a6 6 0 1 1 12 0q0 4 2 7ZM10 20q2 3 4 0"/>',
  snowflake:[0,60,120].map(a=>`<path transform="rotate(${a} 12 12)" d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3"/>`).join(''),
  steps:'<g fill="currentColor" stroke="none" transform="rotate(18 12 12)"><ellipse cx="7" cy="8" rx="3" ry="5"/><rect x="4" y="14" width="6" height="3" rx="1"/><ellipse cx="16" cy="13" rx="3" ry="5"/><rect x="13" y="19" width="6" height="3" rx="1"/></g>'
};
Object.assign(icons,marks);
function circuit(rotations){
  // Contacts are N E S W. Walk both sides of each connected joint, accepting any working route.
  const sides=[[1,3],[2,3],[0,2],[1,2],[0,3],[0,1],[0,1],[1,3],[1,3]];
  const paths=sides.map((dirs,i)=>dirs.map(n=>(n+rotations[i])%4));
  const live=new Set();
  if(paths[0].includes(3))live.add(0);
  for(const i of live)for(const d of paths[i]){
    if((d===3&&i%3===0)||(d===1&&i%3===2))continue;
    const j=i+[-3,1,3,-1][d];
    if(paths[j]?.includes((d+2)%4))live.add(j);
  }
  return {paths, live, done:live.has(8)&&paths[8].includes(1)};
}
function puzzleLink(){
  return `<button class="progress-readout" data-puzzles>Головоломки · ${challengeCount()} из ${challengeTotal} ${icon('right',16)}</button>`;
}
function puzzleBook(won=''){
  const rows=D.places.flatMap(l=>l.spots.filter(isPuzzle).map(s=>({l,s})));
  const title=s=>esc(puzzles[s.id]?.name||lbl(s));
  const solved=won?rows.find(row=>row.s.id===won).s:null;
  showModal(`<div class="info"><h2 id="dialogueTitle">Головоломки</h2>
    ${solved?`<p class="success" role="status">${icon('check',18)} «${title(solved)}» — верно!</p>`:''}
    <p class="hint-line">${S.done?'После финала доступны все задачи.':'Повторите задания из уже осмотренных мест.'} Повторные попытки не влияют на результат.</p>
    <div class="choices practice">${rows.map(({l,s})=>{
      const canTry=S.done||S.opened.includes(s.id);
      return `<button class="choice" ${canTry?`data-replay="${l.id}:${s.id}"`:'disabled'}><span><small>${esc(pname(l))}</small>${canTry?title(s):'Ещё не открыто'}</span>${icon(canTry?'reset':'lock',17)}</button>`;
    }).join('')}</div></div>`);
}
function challenge(l,s,practice=false){
  const cfg=puzzles[s.id], kind=cfg.kind;
  let state=[...(practice?cfg.start:S.parts?.[s.id]||cfg.start)], prev=-1;
  const waiting=!practice&&cfg.item&&!S.opened.includes(cfg.item);
  const label=RU()?esc(cfg.ru):esc(cfg.en);
  showModal(`<div class="info"><div class="kicker">${esc(pname(l))}</div><h2 id="dialogueTitle">${cfg.name}</h2>
  <p class="txt" lang="${S.lang}">${label}</p>
  ${RU()?'':`<button class="rub" data-ru aria-expanded="false">${icon("language",16)} Перевод</button><p class="ru" hidden>${esc(cfg.ru)}</p>`}
  ${waiting?'<p class="hint">Сначала осмотрите пол в галерее. Там может быть подсказка.</p><button class="cta" data-close>Вернуться к поиску</button>':
    `<div class="board ${kind}"></div><p class="instruction"></p>
    <div class="assist"><button data-phelp>Подсказка</button><button data-prestart>${icon('reset',14)} Сбросить</button></div>
    <p class="hint" hidden>${cfg.help}</p>
    <p class="feedback" aria-live="polite" hidden></p>
    <button class="cta" data-check>Проверить ${icon('right',17)}</button>`}
    </div>`,'puzzle');
  if(waiting)return;
  const board=modal.querySelector('.board'),instruction=modal.querySelector('.instruction'),feed=modal.querySelector('.feedback');
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const key=(value,body,label,attrs='')=>`<button data-key="${value}" aria-label="${esc(label)}" ${attrs}>${body}</button>`;
  function machine(){
    switch(kind){
      case 'tiles':
        instruction.textContent='Нажмите на фрагмент, чтобы повернуть его на 90°.';
        return `<div class="postcard">${range(6,i=>key(i,`<span style="background-position:${50*(i%3)}% ${100*Math.floor(i/3)}%;transform:rotate(${state[i]*90}deg)"></span>`,'Повернуть фрагмент '+(i+1)))}</div>`;
      case 'order':
        instruction.textContent=prev<0?'Выберите два предмета, чтобы поменять их местами.':'Теперь выберите второй предмет.';
        return state.map((v,i)=>{
          const name=cfg.items[v],title=RU()?cfg.labels[v]:name;
          return key(i,(marks[name]?icon(name,38):`<i class="tube" style="--paint:${name}"></i>`)+`<small>${title}</small>`,title,`aria-pressed="${prev===i}"`);
        }).join('');
      case 'trail':
        instruction.textContent='Нажимайте на соседние следы. Нажмите на последний шаг, чтобы отменить его.';
        return `<div class="snowfield">${range(16,i=>{
          const index=state.indexOf(i);
          return cfg.answer.includes(i)?key(i,i===12?'Отель':i===3?'Сарай':index<0?icon('steps',21):index,
           'Клетка '+(Math.floor(i/4)+1)+', '+(i%4+1),`class="${index<0?'':index===state.length-1?'here':'passed'}"`):'<span></span>';
        })}</div>`;
      case 'clock':{
        const [h,m]=state;
        instruction.textContent='Нажимайте на кнопки под циферблатом.';
        return `<svg viewBox="0 0 160 160" aria-label="${pad(h)}:${pad(m)}"><circle cx="80" cy="80" r="77" fill="#e1cf9f" stroke="#997548" stroke-width="6"/><circle cx="80" cy="80" r="69" fill="none" stroke="#715338"/>
         ${range(12,i=>`<text x="${80+54*Math.sin(i*Math.PI/6)}" y="${85-54*Math.cos(i*Math.PI/6)}" text-anchor="middle" fill="#372718" font-size="15" font-weight="bold">${i||12}</text>`)}
        <path d="M80 80V43" stroke="#31251b" stroke-width="6" transform="rotate(${h*30+m/2} 80 80)"/><path d="M80 81V32" stroke="#882d1c" stroke-width="3" transform="rotate(${m*6} 80 80)"/><circle cx="80" cy="80" r="5" fill="#382616"/></svg>
        <div>${key(0,'+ 1 ч','Добавить час')}<output>${pad(h)}:${pad(m)}</output>${key(1,'+ 5 мин','Добавить 5 минут')}</div>`;}
      case 'wheels':
        instruction.textContent='Нажимайте на диски, чтобы менять цифры.';
        return `<div class="ticket-stub">BELLWOOD &nbsp; ◆ &nbsp; ${cfg.itemText}</div><div class="discs">${state.map((n,i)=>key(i,n,'Диск '+(i+1)+', цифра '+n)).join('')}</div>`;
      case 'till':
        instruction.textContent='Введите сумму в пенсах на клавиатуре кассы.';
        return `<div class="price-list">TEA · £1.85<br>CAKE · £2.60</div><output>${state.join('').padStart(3,'–')} p</output>
        <div class="digits">${range(10,i=>key((i+1)%10,(i+1)%10,String((i+1)%10)))}${key(10,'⌫','Удалить последнюю цифру')}</div>`;
      case 'wire':{
        const c=circuit(state),edge=['30 0','60 30','30 60','0 30'];
        instruction.textContent='Нажимайте на секции, чтобы поворачивать их. Свет показывает, куда дошёл сигнал.';
        return `<div class="wiring">${c.paths.map(([a,b],i)=>key(i,`<svg viewBox="0 0 60 60"><path d="M${edge[a]} L30 30 L${edge[b]}" fill="none" stroke-linejoin="round" stroke-width="6" stroke="currentColor"/><circle cx="30" cy="30" r="6" fill="currentColor"/></svg>`,'Секция '+(i+1),`class="${c.live.has(i)?'powered':''}"`)).join('')}</div>`;}
      case 'radio':{
        const v=state[0];
        instruction.textContent='Шаг настройки — 0,5 МГц.';
        return `<div class="tuner"><output>${(v/10).toFixed(1)} FM</output><div class="scale"><i style="left:${(v-900)/1.8}%"></i></div><div class="range">90<span>99</span>108</div><div class="knobs">${key(-1,'−','Уменьшить частоту')}<i style="transform:rotate(${v*2}deg)"></i>${key(1,'+','Увеличить частоту')}</div></div>`;}
    }
  }
  function draw(focus){
    board.innerHTML=machine();
    if(focus!=null)board.querySelector(`[data-key="${focus}"]`)?.focus({preventScroll:true});
  }
  function error(t){feed.hidden=false;feed.textContent=t;snd('bad');haptic('error');}
  function change(n){
    switch(kind){
      case 'tiles': case 'wire':state[n]=(state[n]+1)%4;break;
      case 'order':
        if(prev<0)prev=n;
        else{[state[prev],state[n]]=[state[n],state[prev]];prev=-1;}
        break;
      case 'wheels':state[n]=(state[n]+1)%10;break;
      case 'till':if(n===10)state.pop();else if(state.length<3)state.push(n);break;
      case 'clock':if(n)state[1]=(state[1]+5)%60;else state[0]=state[0]%12+1;break;
      case 'radio':state[0]=Math.max(900,Math.min(1080,state[0]+n*5));break;
      case 'trail':{
        const cur=state[state.length-1];
        if(n===cur&&state.length>1){state.pop();break;}
        const distance=Math.abs(cur%4-n%4)+Math.abs((cur>>2)-(n>>2));
        if(distance!==1||state.includes(n))return error('Выберите соседнюю клетку, на которой ещё не были.');
        if(n===3&&state.length!==cfg.answer.length-1)return error('Остались следы. Сначала пройдите по ним.');
        state.push(n);break;}
    }
    snd('tick');haptic('light');
  }
  draw();
  modal.querySelector('.puzzle').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||!board.isConnected)return;
    const data=b.dataset;feed.hidden=true;
    if('phelp' in data){const h=modal.querySelector('.hint');h.hidden=!h.hidden;return;}
    if('check' in data){
      const complete=kind==='wire'?circuit(state).done:kind==='trail'?state.length===cfg.answer.length&&state[state.length-1]===3:cfg.answer.every((n,i)=>state[i]===n);
      if(!complete){if(!practice){S.mistakes++;save();}return error('Пока не сходится. Проверьте условие или откройте подсказку.');}
      snd('open');haptic('success');
      if(practice)return puzzleBook(s.id);
      delete S.parts?.[s.id];return reveal(l,s);
    }
    if('prestart' in data){prev=-1;state=[...cfg.start];}
    else if('key' in data)change(+data.key);else return;
    if(!practice){(S.parts??={})[s.id]=state;save();}
    draw(data.key);
  });
}

/* Each setting is authored in the same 768 x 512 camera coordinates as its backdrop.
   One transparent canvas is active at a time. Never redraw the static room on the CPU. */
const animation=(()=>{
  let surface,ctx,id,raf,observer,visible=true,start=0,last=0;
  let t=0,paintLens=null;
  const {sin,cos,PI}=Math, tau=2*PI;
  const rand=i=>{const v=sin(i*143.73+21.4)*4154.37;return v-Math.floor(v);};
  const loop=n=>n-Math.floor(n);
  const gold='255,184,76',ice='211,238,255',ember='255,92,12';
  const rgba=(c,a)=>'rgba('+c+','+Math.max(0,Math.min(1,a))+')';
  function dot(x,y,r,c,a,ry=r){
    ctx.fillStyle=rgba(c,a);ctx.beginPath();ctx.ellipse(x,y,r,ry,0,0,tau);ctx.fill();
  }
  function line(x,y,xx,yy,c,a,w=1){
    ctx.lineWidth=w;ctx.strokeStyle=rgba(c,a);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
  }
  function glow(x,y,r,c,a){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,rgba(c,a));g.addColorStop(.4,rgba(c,.44*a));g.addColorStop(1,rgba(c,0));
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function clipped(points,draw){
    ctx.save();ctx.beginPath();
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();ctx.clip();draw();ctx.restore();
  }
  function rain(x,y,w,h,n){
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.save();ctx.clip();
    for(let i=0;i<n;i++){
      const depth=rand(i+58), len=7+22*depth;
      const yy=loop(rand(i)+t*(.53+depth*.72)*512/h)*(h+2*len)-len;
      const xx=x+loop(rand(i+29)-yy*.19/w+.01*sin(t))*w;
      line(xx,y+yy,xx-len*.18,y+yy+len,ice,.13+depth*.29,.55+depth*.85);
    }
    ctx.restore();
  }
  function snow(x,y,w,h,n,max=3){
    for(let i=0;i<n;i++){
      const depth=.15+.85*rand(i+128),phase=rand(i+5)*tau;
      const yy=loop(rand(i)+t*(12+depth*47)/h)*h;
      const xx=loop(rand(i+144)+(16*sin(phase+t*(depth+.24))-t*depth*17)/w)*w;
      const alpha=.32+.58*depth+.10*sin(phase+t*2);
      dot(x+xx,y+yy,depth*max,ice,alpha);
      if(depth>.88&&max>=3)dot(x+xx,y+yy,depth*max*1.6,ice,.14);
    }
  }
  function dust(x,y,w,h,n){
    for(let i=0;i<n;i++){
      const yy=loop(rand(100+i)-t*(4+8*rand(i))/h);
      const xx=loop(rand(i+9)+12*sin(i+t*.48)/w);
      dot(x+w*xx,y+h*yy,.55+rand(i+43)*1.6,'255,223,159',(.22+.5*rand(i))*sin(PI*yy)*(.7+.3*cos(t*1.4+i)));
    }
  }
  function steam(x,y,width=34,height=89) {
    for(let i=0;i<5;i++){
      const p=loop(t*.29+i*.20),a=sin(p*PI);
      ctx.beginPath();
      for(let j=0;j<=14;j++){
        const f=p+j*.013;
        ctx.lineTo(x+width*(.32*sin(f*9+t*1.1+i)+.15*cos(f*18-t-i)+.1*(i-2)),y-height*f);
      }
      ctx.lineWidth=2+5*p;ctx.lineCap="round";ctx.strokeStyle=rgba('240,229,212',.22*a);ctx.stroke();
    }
  }
  function lamps(pts,r=50,amount=.27) {
    for(const [x,y] of pts){
      const f=.7+.15*sin(t*4.1+x)+.11*cos(t*9.34+y)+.04*sin(20*t+y);
      glow(x,y,r,gold,f*amount);glow(x,y,r*.33,gold,f*amount);
    }
  }
  function glint(x,y,r,delay=0,speed=.33){
    const f=Math.pow(Math.max(0,cos((t*speed+delay)*tau)),12);
    if(f<.025)return;
    glow(x,y,2*r,gold,.34*f);dot(x,y,3,'255,255,225',f);
    ctx.save();ctx.translate(x,y);ctx.rotate(f*.29);
    for(let i=0;i<4;i++){
      ctx.rotate(PI/2);ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(0,r*f);ctx.lineTo(2,0);
      ctx.fillStyle=rgba('255,246,198',.9*f);ctx.fill();
    }ctx.restore();
  }
  function stringLights(pts){
    pts.forEach(([x,y],i)=>{
      const f=.5+.5*cos(t*(1.9+rand(i)*1.8)+i*2);
      glow(x,y,12+f*10,gold,.55*f);dot(x,y,1.3+1.9*f,'255,245,177',f);
      if(i%4===0)glint(x,y,11,.16*i,.21);
    });
  }
  function fire(x,y,w,h) {
    const f=.74+.15*sin(t*9)+.09*sin(t*15.3)+.09*sin(t*24);
    glow(x,y-h*.33,w*1.25,ember,.39*f);
    glow(x,y,w*.55,gold,.49*f);
    // Stagger the rising, narrowing tongues and the stream of embers above the logs.
    for(let i=0;i<14;i++){
      const p=loop(t*(.67+rand(i)*.83)+i*.237);
      const a=sin(p*PI),ox=x+(rand(i+31)-.5)*w*.92;
      const b=y-h*(p*.26),s=w*(.04+rand(i)*.11)*(1-p);
      const top=b-h*(.18+rand(100+i)*.76)*a;
      const drift=(sin(7*t+i)+.66*cos(t*3+i))*w*.086;
      const g=ctx.createLinearGradient(0,b,0,top-1);
      g.addColorStop(0,rgba('255,247,146',a*.8));g.addColorStop(.5,rgba('255,146,26',a*.73));g.addColorStop(1,rgba(ember,.11));
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(ox-s,b);
      ctx.bezierCurveTo(ox-2*s,b-23,ox+drift,top+14,ox+drift*1.8,top);
      ctx.bezierCurveTo(ox+drift*.7,top+21,ox+2*s,b-20,ox+s,b);ctx.fill();
      const e=loop(t*.52+rand(i));
      dot(ox+6*sin(8*e+i),y-h*e*1.32,1.2,'255,202,59',.86*sin(e*PI),2);
    }
  }
  function screen(x,y,w,h,seed){
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.fillStyle=rgba('68,209,224',.07+.05*sin(t*8+seed));ctx.fillRect(x,y,w,h);
    const yy=y+h*loop(t*.63+seed);
    for(let i=0;i<14;i++)line(x,yy-i,x+w,yy-i,ice,.18*(1-i/14));
    for(let i=0;i<h;i+=4)line(x,y+i,x+w,y+i,'5,18,24',.28);
    if(loop(.28*t+seed)<.083){
      for(let i=0;i<22;i++){
        const v=rand(i+Math.floor(t*22))*h;
        line(x,y+v,x+w,y+v,ice,rand(i)*.38,1.6);
      }
    }
    ctx.restore();
  }
    function burst(x,y,r,delay,color){
    const p=loop(t*.26+delay);
    if(p>.7)return;
    const d=r*(1-(1-p)**3);
    for(let i=0;i<36;i++){
      const a=i/36*tau+delay,k=rand(i+22)*.45+.55,dx=cos(a)*d*k,dy=sin(a)*d*k;
      line(x+dx*.84,y+dy*.84+36*p*p,x+dx,y+dy+36*p*p,color,1.2-p*1.7,1.8);
      dot(x+dx,y+dy+36*p*p,1.9,color,1-p*1.4);
    }
  }
  function illustrate(id){
    if(id==='title'){
      lamps([[102,381],[721,395],[400,338],[529,338]],106,.5);
      stringLights([[175,212],[234,296],[311,267],[412,280],[461,250],[491,255],[519,273],[549,300],[601,296],[669,315]]);
      glow(698,44,77,ice,.2+.06*cos(2*t));
      snow(0,0,768,512,244,3.8);
      for(let i=0;i<13;i++){
        const a=loop(rand(i)+t*.19);
        glow(768*loop(rand(i+2)-.08*t),512*a,7+4*rand(i),ice,.55*sin(a*PI));
      }
    }
    if(id==='lobby'){
      clipped([117,11,166,19,225,86,230,310,95,314,96,98],()=>snow(90,11,151,304,68,2.2));
      lamps([[408,134],[418,144],[578,123],[593,125],[219,225]],63,.26);
      fire(508,325,81,69);
      stringLights([[700,86],[689,133],[720,123],[671,172],[692,178],[726,168],[671,197],[713,213],[739,236],[693,259],[657,273],[730,282],[671,318],[706,330],[747,334],[644,297]]);
      glint(230,440,13,.19);
    }
    if(id==='kitchen'){
      snow(280,87,104,121,32,1.8);lamps([[217,147],[475,147]],74,.3);
      clipped([613,354,671,369,670,418,612,399],()=>fire(646,408,53,43));
      glow(647,396,87,ember,.25+.12*sin(5*t));steam(104,387,46,87);
      const a=t*tau/60;line(675,258,675+16*sin(a),258-16*cos(a),'94,11,12',.8,1.6);
      glint(648,284,11,.7);
    }
    if(id==='office'){
      lamps([[164,173],[375,32]],113,.29);dust(51,171,234,212,31);
      const f=Math.pow(Math.max(0,cos(t*2)),3);
      clipped([391,354,430,360,400,398,351,390],()=>{
        ctx.fillStyle=rgba('102,199,223',f*.55);ctx.fillRect(344,352,110,48);
        line(389,368,411,371,ice,f*.91,2);line(383,373,403,376,ice,f*.78,1.4);
      });
      glow(391,372,72,ice,.33*f);
      glint(691,184,14,.88);glint(683,406,9,.5);glint(197,391,11);
    }
    if(id==='library'){
      clipped([312,0,414,0,442,175,308,194,284,232,276,150],()=>snow(283,0,162,228,62,2.1));
      steam(589,294,39,103);steam(600,294,18,77);
      glow(679,271,69,gold,.4+.16*sin(4*t)+.06*cos(14*t));
      glint(144,346,10,.8);lamps([[529,132]],97,.29);
      dust(117,67,170,170,26);
    }
    if(id==='shed'){
      snow(621,45,112,129,40,1.9);dust(245,80,219,314,74);
      const recent=performance.now()-motionState.time<1800;
      const x=recent?motionState.x*768:369+133*sin(t*.88),y=recent?motionState.y*512:336+65*sin(t*1.5);
      const torch=ctx.createRadialGradient(x,y,22,x,y,249);
      torch.addColorStop(0,'rgba(255,244,196,.20)');torch.addColorStop(.52,'rgba(240,232,204,.05)');
      torch.addColorStop(1,'rgba(0,7,15,.43)');ctx.fillStyle=torch;ctx.fillRect(0,0,768,512);
      lamps([[335,63]],112,.46);
    }
    if(id==='scarf'||id==='end'){
      const finish=id==='end';
      const pts=finish?[[386,119],[290,95],[450,192],[328,200],[484,95]]:[[393,201],[313,58],[532,128],[496,352],[314,358],[163,207]];
      for(let i=0;i<pts.length;i++)glint(...pts[i],i===0?37:21,i*.173,.28);
      glow(...pts[0],153,gold,.29+.15*sin(t*3));
      if(finish){
        for(const x of [94,523]){
          clipped([x,401,x+8,137,x+53,55,x+99,60,x+157,131,x+160,421],()=>{
            snow(x,70,166,353,58,2);burst(x+84,182,89,x/800,x===94?gold:ice);
          });
        }
        stringLights([[331,264],[412,259],[314,338],[380,322],[436,390],[497,391],[383,430],[354,472],[521,437]]);
        lamps([[24,329],[44,322],[714,333],[730,319],[754,332]],53,.48);
      }
    }
    if(id==='holly'){
      fire(30,339,79,110);stringLights([[690,71],[723,104],[699,176],[750,220],[696,271],[732,305],[712,344]]);
      lamps([[161,13],[183,12]],58,.42);
    }
    if(id==='nick'){steam(37,194,33,118);fire(138,390,40,31);snow(503,54,49,172,26,1.9);}
    if(id==='ivy'){steam(84,419,27,65);lamps([[66,116]],115,.36);dust(42,123,136,203,26);glint(464,92,9);}
    if(id==='oscar'){lamps([[688,242]],115,.33);snow(106,0,145,192,42,1.6);burst(211,42,49,.33,gold);}
  }

  function draw(){
    if(!surface||!surface.isConnected)return;
    ctx.setTransform(surface.width/768,0,0,surface.height/512,0,0);
    ctx.clearRect(0,0,768,512);
    ctx.save();illustrate(id);ctx.restore();
    if(paintLens)paintLens();
  }
  function frame(now){
    if(!surface||!visible||document.hidden||paused())return;
    if(now-last>32){
      if(start)t+=Math.min(.075,(now-start)/1000);
      start=last=now;draw();
    }
    raf=requestAnimationFrame(frame);
  }
  function resume(){
    cancelAnimationFrame(raf);start=last=0;
    if(surface&&visible&&!document.hidden&&!paused())raf=requestAnimationFrame(frame);
  }
  function size(){
    if(!surface)return;
    const w=Math.min(1280,Math.max(360,Math.round(surface.clientWidth*Math.min(devicePixelRatio||1,2))));
    if(surface.width!==w){surface.width=w;surface.height=Math.round(w*2/3);}
    draw();
  }
  function sync(){
    const next=(modal||app).querySelector('canvas.life');
    if(next!==surface){
      observer?.disconnect();visible=true;surface=next;paintLens=surface?.lensFn||null;
      if(surface){
        ctx=surface.getContext('2d');id=surface.parentElement.dataset.scene;
        if('IntersectionObserver' in window){
          observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resume();});
          observer.observe(surface);
        }
        size();
      }
    }
    resume();
  }
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('resize',size);
  return {sync,setLens(fn){if(surface)surface.lensFn=fn;paintLens=fn;fn?.();}};
})();
function respond(id){
  const node=app.querySelector(`[data-scene="${id}"]`);
  if(!node||paused())return;
  node.classList.add('speaking');
  setTimeout(()=>node.classList.remove('speaking'),3400);
}
function bindScene(){
  const scene=app.querySelector('.visual .scene');
  if(!scene)return;
  const points=$('[data-points]'),toggle=$('[data-lens]'),guide=$('#guidance');
  const glass=scene.querySelector('.lens'), base=scene.querySelector('.plate'),life=scene.querySelector('.life');
  const x=glass.getContext('2d');
  glass.width=glass.height=296;
  let u=.5,v=.5,examining=false;
  const touch='ontouchstart' in window;
  function paint(){
    if(!base.naturalWidth||!examining)return;
    const rect=scene.getBoundingClientRect();
    const scale=2.25*rect.width/base.naturalWidth;
    const span=glass.clientWidth/scale;
    const size=glass.width;
    const centerX=Math.max(0,Math.min(base.naturalWidth-span,u*base.naturalWidth-span/2));
    const centerY=Math.max(0,Math.min(base.naturalHeight-span,v*base.naturalHeight-span/2));
    x.drawImage(base,centerX,centerY,span,span,0,0,size,size);
    const q=life.width/base.naturalWidth;
    x.drawImage(life,centerX*q,centerY*q,span*q,span*q,0,0,size,size);
    glass.style.left=Math.max(0,Math.min(rect.width-glass.clientWidth,u*rect.width-glass.clientWidth/2))+'px';
    glass.style.top=Math.max(0,Math.min(rect.height-glass.clientHeight,v*rect.height-glass.clientHeight/2))+'px';
  }
  function over(e){
    const r=scene.getBoundingClientRect();
    u=(e.clientX-r.left)/r.width;v=(e.clientY-r.top)/r.height;
    Object.assign(motionState,{x:u,y:v,time:performance.now()});
    if(examining)paint();
  }
  toggle.addEventListener('click',()=>{
    examining=!examining;glass.hidden=!examining;
    scene.classList.toggle('examining',examining);toggle.setAttribute('aria-pressed',examining);
    guide.textContent=examining?(touch?'Ведите пальцем':'Ведите лупой'):'Ищите предметы';
    animation.setLens(examining?paint:null);
  });
  points.addEventListener('click',()=>{
    if(examining)toggle.click();
    points.setAttribute('aria-pressed',scene.classList.toggle('marked'));
  });
  base.addEventListener('load',paint);
  scene.addEventListener('pointermove',over);
  scene.addEventListener('pointerdown',e=>{
    over(e);if(examining)scene.setPointerCapture?.(e.pointerId);
  });
  for(const button of scene.querySelectorAll('.hs')){
    const associated=app.querySelector(`.choice[data-spot="${button.dataset.spot}"]`);
    for(const ev of ['mouseenter','focus'])associated.addEventListener(ev,()=>button.classList.add('preview'));
    for(const ev of ['mouseleave','blur'])associated.addEventListener(ev,()=>button.classList.remove('preview'));
  }
}

prefersStill.addEventListener?.('change',updateTools);
$('#tgbridge').addEventListener('load',connect);
connect();updateTools();render();
})();
