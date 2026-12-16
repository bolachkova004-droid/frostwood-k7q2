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
  if(paused())finishSpeech();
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
    if(s.person){foundItems.push(`<button title="Показания официанта" aria-label="Показания официанта" data-review="waiter" style="background-image:url(art/face-waiter.webp);background-size:cover;background-position:center"></button>`);continue;}
    const full=['bag','switch','scarf'].includes(s.id);
    const art=full?s.id:actorArt(l.id);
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
  const npc=witness(id), p=npc||(spots&&resident(id));
  const room=npc?npc.room:id;
  const points=(spots||[]).filter(s=>!s.person).map((s,i)=>{
    const done=S.opened.includes(s.id);
    return `<button class="hs${done?' done':''}" style="left:${s.xy[0]}%;top:${s.xy[1]}%;--n:${i}" data-spot="${id}:${s.id}" aria-label="${esc(lbl(s))}" title="${esc(lbl(s))}"><i>${done?icon('check',15):i+1}</i></button>`;
  }).join('');
  return `<div class="scene${npc?' closeup':''}" data-scene="${room}" ${p?`data-actor="${p.id}"`:''}><img class="plate${spots&&p?' room-plate':''}" alt="${esc(alt||'')}" src="art/${npc?'portrait-'+npc.id:actorArt(room)}.webp" draggable="false" fetchpriority="high">${npc?'':sceneFigure(p,false)}<canvas class="life" aria-hidden="true"></canvas>${npc?'<button class="focus" data-zoom aria-pressed="false">'+icon('zoom',17)+'Крупнее</button>':''}${points}${spots?'<canvas class="lens" hidden aria-hidden="true"></canvas>':''}</div>`;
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
      <button class="faces" data-cast="0"><span><b>Герои дела</b><small>Познакомиться</small></span>${D.people.map(p=>picture('face-'+p.id)).join('')}${icon("right",17)}</button>
      <div class="lang" aria-label="Язык игры">${['en','ru'].map((lang,i)=>`<button aria-pressed="${S.lang===lang}" data-lang="${lang}">${i?'Русский':'English'} <small>${i?'детектив':D.level.replace('English ','')}</small></button>`).join('')}</div>
      <div class="meta">${icon("clock",15)} ${S.classic?esc(D.length):'7 сложных задач'} <b></b> ${RU()?'3 подозреваемых':'Перевод по нажатию на слово'}</div>
      <div class="intro">${block(D.intro.en,D.intro.ru)}</div>
      <div class="difficulty">Задачи <button data-hard aria-pressed="${!S.classic}">Детектив</button><button data-classic aria-pressed="${!!S.classic}">Классика</button></div>
      <button class="cta" data-start>${label} ${icon('right',22)}</button>

      ${S.started?`<button class="reset" data-reset>${icon('reset',16)} Начать заново</button>`:''}
    </div>
  </section><div class="series"><a href="${D.clock?'../empty-frame/':'../frostwood-k7q2/'}">${D.clock?'The Empty Frame':'Midnight at Frostwood'} ↗</a><a href="${D.clock?'../empty-frame/after-six/':'after-six/'}">After Six ↗</a></div>`;
}
function peek(n){
 const p=D.people[n];
 showModal(scene(p.id,null,displayName(p))+`<div class="info"><div class="kicker">${esc(pname(roomOf(p.room)))}</div>
 <div class="peekLabel"><h2 id="dialogueTitle">${esc(displayName(p))}</h2><small>${esc(p.role)}</small></div>
 ${block(p.intro,p.introRu)}
 <div class="peekList">${D.people.map((q,i)=>`<button aria-pressed="${n===i}" aria-label="${esc(displayName(q))}" data-cast="${i}">${picture('face-'+q.id)}</button>`).join('')}</div>
 <button class="cta" data-close>На обложку</button></div>`,'casePeek');
}
function focusShot(b){
 if(!b)return;
 const near=b.closest('.scene').classList.toggle('near');
 b.setAttribute('aria-pressed',String(near));
 b.innerHTML=icon('zoom',17)+(near?'Общий план':'Крупнее');
}
function tipLine(){
  const n=D.accuse.min-S.found.length;
  return `${thread()}${puzzleLink()}<div class="guide">${icon(n>0?'search':'accuse',19)}<span>${n>0?`Найдите ещё ${n} ${n===1?'улику':n<5?'улики':'улик'}, чтобы назвать виновного.`:'Улик достаточно. Откройте раздел «Виновный» и выберите три доказательства.'}</span></div>`;
}
const B=D.chapter;
const local=x=>x[RU()?1:0];
const paragraph=x=>block(...x);
const access=()=>talked(B.gate)||S.inquiry?.closed;
const stage=()=>S.inquiry?.closed?'solved':access()?'desk':'vista';
function chapterLead(){
 const i=D.trail.findIndex(k=>!talked(k));
 if(!inspected(B.start))return ['data-place="'+B.place+'"',B.help[0]];
 if(D.clock&&i===2&&!has('message'))return ['data-place="office"',B.help[3]];
 const id=D.trail[Math.max(0,i)];
 const p=D.people.find(x=>x.qs.some(q=>x.id+q.k===id));
 return ['data-person="'+p.id+'" data-topic="'+id+'"',B.help[i+1]||B.help.at(-1)];
}
function sky(){
 const state=stage(),action=state==='solved'?'Показать находки':state==='desk'?B.link:'Посмотреть за окно';
 return `<button class="horizon" data-go="${access()?'annex':'outlook'}">${scene('vista',null,local(B.district))}
 <span class="skytext"><span class="kicker">${local(B.district)}</span><b>${state==='vista'?B.lead:B.titleShort}</b></span>
 <span class="skyact">${action} ${icon('right',17)}</span></button>`
}
function locationLink(){
 if(S.done||!access()||view.name==='places')return '';
 return `<button class="choice excursion" data-go="annex">${icon(S.inquiry?.closed?'check':'search',21)}<span><small>${S.inquiry?.closed?'Расследовано':'Дополнительное расследование'}</small>${B.titleShort} · ${local(B.title)}</span>${icon('right',18)}</button>`
}
function outlook(){
 const [target,label]=access()?['data-go="annex"',S.inquiry?.closed?'Перечитать находки':B.link]:chapterLead();
 return header()+`<div class="subbar">${back('places','Все места')}<span>${local(B.district)}</span></div>
 <div class="inspect panorama"><div>${scene('vista',null,local(B.district))}</div>
 <div class="room-text"><div class="kicker">${local(B.district)}</div><h1>${B.titleShort}</h1>
 ${paragraph(B.panorama)}
 <button class="cta" ${target}>${label} ${icon('right',18)}</button>
 <button class="leave" data-go="places">К осмотру комнат</button></div></div>`
}
function annex(){
 if(!access())return outlook();
 const s=S.inquiry||{seen:[]};
 const ready=s.seen.length===3;
 const buttons=B.traces.map(([name],i)=>{
  const [x,y]=B.xy[i];
  return `<button class="pin" aria-label="${local(name)}" data-trace="${i}" style="left:${x}%;top:${y}%" aria-pressed="${s.seen.includes(i)}">${s.seen.includes(i)?icon('check',16):i+1}</button>`
 }).join('');
 const room=scene('annex',null,local(B.title)).replace('</canvas>','</canvas>'+buttons);
 return header()+`<div class="subbar">${back('places','Все места')}<span>${local(B.title)}</span><small>${s.seen.length} / 3</small></div>
 <div class="inspect sidecase"><div class="leftcase">${room}
 <div class="tracebar">${B.traces.map(([label],i)=>`<button data-trace="${i}" aria-current="${s.current===i}">${s.seen.includes(i)?'✓ ':i+1+' '}${local(label)}</button>`).join('')}</div>
 <div class="traceinfo" aria-live="polite">${s.current!=null?paragraph(B.traces[s.current][1]):paragraph(B.ready)}</div>
 </div><div class="room-text">
 <div class="kicker">${D.clock?'Мира Блэк · вокзал':'Музей · цокольный этаж'}</div><h1>${B.titleShort}</h1>
 ${s.closed?`<div class="exhibit">${paragraph(B.solved)}</div>
 <button class="choice" data-person="${B.follow}" data-topic="${B.follow}X"><span>${talked(B.follow+'X')?'К собеседнику':esc(local(B.ask))}</span>${icon('right',16)}</button>
 <button class="leave" data-go="places">Вернуться к делу</button>`:
 ready?`${paragraph(B.prompt)}<div class="choices">${B.options.map((o,i)=>`<button class="choice" data-deduce="${i}" aria-pressed="${s.wrong===i}"><span>${local(o)}</span>${icon('right',16)}</button>`).join('')}</div>
 <div role="status" class="rethink">${s.wrong!=null?paragraph(B.err[s.wrong]):''}</div>`:
 `<p class="hint-line">Осмотрите три предмета на столе. Нажмите на номер в сцене или на название под ней.</p>${s.current!=null?paragraph(B.ready):''}`}
 </div></div>`
}
function investigate(d){
 if(view.name!=='annex'||!access())return;
 const s=S.inquiry??={seen:[]};
 let target;
 if('trace' in d){
  const n=+d.trace;if(!B.traces[n])return;
  if(!s.seen.includes(n))s.seen.push(n);
  s.current=n;
  target='.traceinfo';snd('tap');
 }else if(!s.closed&&s.seen.length===3){
  const n=+d.deduce;
  if(!B.options[n])return;
  if(n===B.correct){
   s.closed=true;delete s.wrong;snd('found');haptic('success');target='.exhibit';
  }else{
   s.wrong=n;snd('bad');target='.rethink';
  }
 }else return;
 save();render(false);
 const box=app.querySelector(target);
 if(box){box.tabIndex=-1;box.focus({preventScroll:true});if('deduce' in d)box.scrollIntoView({block:'center'})}
}


function places(){
  const complete=D.places.filter(l=>l.spots.every(s=>S.opened.includes(s.id))).length;
  return header()+sky()+heading("Места",complete+" / "+D.places.length)+
    `<div class="rooms">${D.places.map((l,i)=>{
      const locked=l.needs&&!l.needs.every(has);
      const n=l.spots.filter(s=>S.opened.includes(s.id)).length;
      return `<button class="room${locked?' locked':''}" data-place="${l.id}" aria-disabled="${!!locked}">
        ${picture(actorArt(l.id))}<span class="shade"></span>
        <span class="room-id">${pad(i+1)}</span><span class="counter">${locked?icon('lock',17):n===l.spots.length?icon('check',17):icon('search',15)+' '+n+'/'+l.spots.length}</span>
        <span class="room-name">${esc(pname(l))}<small>${esc(locked?l.lockMsg:RU()?l.name:l.ru)}</small>${roomCast(l)}</span></button>`;
    }).join('')}</div>`+tipLine();
}
function place(id){
  const l=roomOf(id);
  return header()+`<div class="subbar">${back('places','Все места')}<span>${esc(pname(l))}</span><small>${l.spots.filter(i=>S.opened.includes(i.id)).length} / ${l.spots.length}</small></div>`+`<div class="inspect"><div class="visual">
    ${scene(l.id,l.spots,l.ru)}
    <div class="under-scene"><button data-points aria-pressed="false">${icon("eye",17)} Подсветка</button><span id="guidance">Ищите предметы</span><button class="lens-switch" data-lens aria-pressed="false">${icon('zoom',17)} Лупа</button></div></div>
    <div class="room-text"><h1>${esc(pname(l))}</h1>${RU()?'':`<div class="subtitle">${esc(l.ru)}</div>`}
      ${greet(resident(l.id))}${block(l.desc,l.descRu)}
      <div class="choices">${l.spots.filter(s=>!s.person).map((s,i)=>{
        const done=S.opened.includes(s.id);
        return `<button class="choice${done?' done':''}" data-spot="${id}:${s.id}"><span class="idx">${i+1}</span><span>${esc(lbl(s))}</span>${icon(done?'check':isPuzzle(s)?'lock':'right',17)}</button>`;
      }).join('')}</div></div></div>`;
}
/* A question stays open until it has been asked, unless a different response
   to the same decision has been chosen. Old interview IDs keep their meaning. */
const resident=room=>D.people.find(p=>p.room===room);
const displayName=p=>RU()?p.nameRu:p.name;
const talked=k=>S.asked.includes(k);
const inspected=sid=>S.opened.includes(sid);
const qLabel=q=>RU()?q.qRu:q.q;
const spotBy=sid=>D.places.flatMap(l=>l.spots).find(s=>s.id===sid);
const interviewKey=(p,q)=>p.id+q.k;
const isFollow=q=>!!(q.after||q.afterAny||q.needs||q.items);
function remaining(p,q){
  if(q.chapter&&!S.inquiry?.closed)return false;
  if(talked(interviewKey(p,q))||q.unless?.some(talked))return false;
  return !q.fork||!p.qs.some(o=>o.fork===q.fork&&talked(interviewKey(p,o)));
}
function canAsk(p,q){
  return remaining(p,q)&&(!q.needs||q.needs.every(has))&&(!q.items||q.items.every(inspected))
    &&(!q.after||q.after.every(talked))&&(!q.afterAny||q.afterAny.some(talked));
}
const available=p=>p.qs.filter(q=>canAsk(p,q));
const topicCount=qs=>new Set(qs.map(q=>q.fork||q.k)).size;
const openedTopics=p=>topicCount(available(p).filter(isFollow));
const allFollow=()=>D.people.reduce((sum,p)=>sum+openedTopics(p),0);
const askedCount=p=>p.qs.filter(q=>talked(p.id+q.k)).length;
const availableKeys=()=>new Set(D.people.flatMap(p=>available(p).map(q=>p.id+q.k)));
const newlyOpened=old=>D.people.flatMap(p=>available(p).filter(q=>!old.has(p.id+q.k)).map(q=>p.id+q.k));
const countLabel=n=>n===1?'1 новая тема':n<5?n+' новые темы':n+' новых тем';
const questionCount=n=>n===1?'1 вопрос':n<5?n+' вопроса':n+' вопросов';
const badge=n=>n?`<span class="fresh" aria-label="${countLabel(n)}">+${n}</span>`:'';
let speaking=null,session=null;
const actorArt=id=>resident(id)?'room-'+id:id;
const dialogueIcon=(size=18)=>icon('say',size);
icons.say='<path d="M4 3.5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4H4a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2Z"/><path d="M7 10.5h.2m4.7 0h.2m4.7 0h.2" stroke-width="2.6"/>';
icons.fast='<path d="m3 5 8 7-8 7m10-14 8 7-8 7"/>';
// The former one-line café encounter is now the waiter's first answer.
if(inspected('waiter')&&!talked('waiter1')&&has('waiter'))S.asked.push('waiter1');
function goPerson(pid,key=''){
  const p=witness(pid);
  if(!p||S.done)return;
  const from=view.name==='annex'?'annex':view.name==='outlook'?'outlook':view.name==='people'?'people':view.name==='notes'?'notes':'place';
  go('person',pid,{from,prompt:key});
}
function fromPerson(){
  if(['annex','outlook'].includes(view.from))return go(view.from);
  if(view.from==='people'||view.from==='notes')return go(view.from);
  go('place',witness(view.arg).room);
}
function roomCast(l){
  const p=resident(l.id);
  if(!p)return '';
  return `<span class="on-site">${picture('face-'+p.id)}${esc(displayName(p))}${badge(openedTopics(p))}</span>`;
}
function sceneFigure(p,portrait){
  if(!p)return '';
  const count=openedTopics(p);
  return `<button class="actor-hit" data-person="${p.id}" style="--at:${p.anchor}%;--high:${p.height}%;bottom:calc(var(--high) - 42%);height:42%;width:21%" aria-label="Поговорить · ${esc(displayName(p))}" title="${esc(displayName(p))}"><span style="top:-12%;right:-21%" class="speech-mark${count?' live':''}">${dialogueIcon(18)}</span></button>`;
}
function greet(p){
  if(!p)return '';
  const count=openedTopics(p),any=available(p),onSite=view.name==='place';
  const [,en,ru]=p.cues.find(([cond])=>!cond||(cond[0]==='?'?any.some(q=>q.k===cond.slice(1)):talked(cond.slice(1))));
  const line=onSite?`<span class="aside" lang="${S.lang}">${RU()?'«'+esc(ru)+'»':'“'+esc(en)+'”'}</span>`:'';
  const button=`<button class="choice meet" data-person="${p.id}"><span class="meet-top">${dialogueIcon(18)}<span>${esc(displayName(p))}</span><small>${count?countLabel(count):any.length?'Поговорить':'Диалог'}</small>${icon('right',16)}</span>${line}</button>`;
  if(!onSite||RU())return button;
  return `<div class="speech-box">${button}<button class="gloss-line" aria-label="Перевод реплики" aria-expanded="false" data-ru>${icon('language',16)}</button><p hidden class="ru">${esc(ru)}</p></div>`;
}
function people(){
  return header()+heading('Люди',String(D.people.length))+`<div class="cast">${D.people.map(p=>{
    const fresh=openedTopics(p),count=topicCount(available(p));
    return `<button class="person" data-person="${p.id}">${picture('face-'+p.id)}
      <span class="identify"><strong>${esc(displayName(p))}</strong><small>${esc(p.role)} · ${esc(pname(roomOf(p.room)))}</small>
      <span class="cast-status${fresh?' active':''}">${fresh?countLabel(fresh):count?questionCount(count):p.qs.some(q=>remaining(p,q))?'Ждём зацепок':'Разговор завершён'}</span></span>${icon('right',16)}</button>`;
  }).join('')}</div>`+tipLine();
}
function leadCards(keys,except=''){
  if(!keys?.length||S.done)return '';
  const links=[];
  for(const p of D.people){
    if(p.id===except)continue;
    const qs=available(p).filter(q=>keys.includes(p.id+q.k));
    if(!qs.length)continue;
    const q=qs[0];
    links.push(`<button class="choice follow" data-person="${p.id}" data-topic="${p.id+q.k}">
       ${picture('face-'+p.id)}<span><small>${esc(displayName(p))} · ${esc(pname(roomOf(p.room)))}</small>${esc(q.fork?(RU()?'Выбрать, как спросить':'Choose how to ask'):qLabel(q))}</span>${icon('right',16)}</button>`);
  }
  if(!links.length)return '';
  return `<div class="leads"><div class="label">${dialogueIcon(16)} ${links.length===1?'Новая тема':'Новые темы'}</div>${links.join('')}</div>`;
}
function answerFor(p,q){
  const before=S.asked.indexOf(q.alternate?.when);
  return before!==-1&&before<S.asked.indexOf(p.id+q.k)?{...q,...q.alternate}:q;
}
function dialogueHistory(p){
  return S.asked.map(k=>p.qs.find(q=>k===p.id+q.k)).filter(Boolean).map(q=>answerFor(p,q));
}
function utterance(q){
  return `<div class="bubble q">${esc(qLabel(q))}</div><div class="bubble a">${block(q.a,q.ru)}</div>`;
}
function caseTranscripts(){
  const people=D.people.filter(p=>askedCount(p));
  if(!people.length)return '';
  return `<section class="logbook"><h2>Разговоры <small>${S.asked.length}</small></h2>
    ${people.map(p=>`<details class="transcript"><summary>${esc(displayName(p))} · ${askedCount(p)}</summary>
      ${dialogueHistory(p).map(utterance).join('')}${S.done?'':greet(p)}</details>`).join('')}
  </section>`;
}
function liveLine(q,play){
  const en=!RU(),original=en?q.a:q.ru;
  const tokens=original.match(/(?:\{[^}]+\}|[^\s{}])+\s*/gu)||[original];
  const lines=[];
  for(let i=0;i<tokens.length;i+=5){
    const t=tokens.slice(i,i+5).join('');
    lines.push(`<span class="phrase" style="--delay:${Math.min(i*72,2910)}ms">${en?gloss(t):esc(t)}</span>`);
  }
  return `<div class="answer${play?' reading-out':''}">${q.beat?`<div class="beat">${esc(q.beat[en?0:1])}</div>`:''}
    <p class="txt" lang="${S.lang}">${lines.join('')}</p>
    ${en?`<button class="rub" data-ru aria-expanded="false">${icon('language',16)} Перевод</button><p class="ru" hidden>${esc(q.ru)}</p>`:''}
    ${play&&tokens.length>5?`<button class="skip" data-fast aria-label="Показать весь ответ" title="Показать весь ответ">${icon('fast',17)}</button>`:''}</div>`;
}
function followHint(p){
  const waiting=p.qs.filter(q=>remaining(p,q));
  if(!waiting.length)return '<p class="hint-line">Вы обсудили все доступные темы.</p>';
  const hints=[];
  for(const q of waiting){
    const missing=[...(q.needs||[]).filter(k=>!has(k)),...(q.items||[]).filter(k=>!inspected(k))];
    const missingKeys=[...(q.after||[]).filter(k=>!talked(k))];
    if(q.afterAny&&!q.afterAny.some(talked))missingKeys.push(...q.afterAny);
    const cost=missingKeys.length+missing.length;
    for(const k of missingKeys){
      const other=D.people.find(o=>o!==p&&available(o).some(a=>o.id+a.k===k));
      if(other)hints.push({cost,body:`<button data-person="${other.id}" data-topic="${k}">${dialogueIcon(17)} Поговорить · ${esc(displayName(other))} ${icon('right',16)}</button>`});
    }
    for(const k of missing){
      const room=D.places.find(l=>l.spots.some(s=>s.id===k||s.ev?.id===k));
      if(room&&(!room.needs||room.needs.every(has)))hints.push({cost,body:`<button data-place="${room.id}">${icon('search',17)} Осмотреть · ${esc(pname(room))} ${icon('right',16)}</button>`});
    }
  }
  const clue=hints.sort((a,b)=>a.cost-b.cost)[0];
  return clue?`<details class="next-hint"><summary>Как открыть следующую тему?</summary>${clue.body}</details>`:'<p class="hint-line">Сверьте показания других героев и осмотрите комнаты. Потом вернитесь к разговору.</p>';
}
function person(id){
  const p=witness(id),l=roomOf(p.room),history=dialogueHistory(p),last=history.at(-1);
  const recent=speaking&&last&&speaking.key===id+last.k;
  const next=available(p);
  const invited=q=>view.prompt===id+q.k||recent&&speaking.keys.includes(id+q.k);
  next.sort((a,b)=>Number(!!a.final)-Number(!!b.final)||Number(invited(b))-Number(invited(a))||Number(isFollow(b))-Number(isFollow(a)));
  // The two responses to a choice must stay together, even when another lead arrived last.
  for(const name of new Set(next.filter(q=>q.fork).map(q=>q.fork))){
    const first=next.findIndex(q=>q.fork===name);
    const rest=next.filter(q=>q.fork!==name);
    rest.splice(first,0,...next.filter(q=>q.fork===name));
    next.splice(0,next.length,...rest);
  }
  const backLabel=view.from==='annex'?local(B.title):view.from==='outlook'?'Панорама':view.from==='people'?'Все люди':view.from==='notes'?'Блокнот':pname(l);
  const conversation=last?`<div class="chat" aria-live="polite">
    <div class="bubble q">${esc(qLabel(last))}</div>
    <div class="bubble a">${pending?'<span class="dots" aria-label="Отвечает"><i></i><i></i><i></i></span>':liveLine(last,recent&&!paused())}</div>
    ${recent&&speaking.clue?`<div class="added">${icon('notes',16)} В блокноте · ${esc(speaking.clue.t)}</div>`:''}</div>`:block(p.intro,p.introRu);
  const shown=new Set();
  const options=next.map(q=>{
    const first=q.fork&&!shown.has(q.fork);
    if(q.fork)shown.add(q.fork);
    return `${first?'<div class="fork">Выберите одну из двух реплик</div>':''}<button class="choice${invited(q)?' invited':''}" data-ask="${id}:${q.k}">
      <span>${q.tone?`<small>${q.tone}</small>`:isFollow(q)?'<small>Новая тема</small>':''}${esc(qLabel(q))}</span>${icon('right',16)}</button>`;
  }).join('');
  return header()+`<div class="subbar dialogue-head"><button class="back" data-from>${icon('left',17)} ${esc(backLabel)}</button><span>${esc(displayName(p))}</span></div>
    <section class="interview"><div class="profile"><div class="photo">${scene(p.id,null,displayName(p))}</div>
    <div class="bio"><div class="speaker"><h1>${esc(displayName(p))}</h1><div class="subtitle">${esc(p.role)}</div></div>
      ${conversation}</div></div>
    <div class="replies"><div class="dossier"><div class="kicker">${esc(pname(l))}</div><h2>${esc(displayName(p))}</h2><p class="role">${esc(p.role)}</p></div>
    ${!pending&&last&&p.id+last.k===B.gate?locationLink():''}
    ${pending?'':`${recent?leadCards(speaking.keys,id):''}<div class="choices">${options}</div>
      ${!next.length?followHint(p):''}<button class="leave" data-place="${l.id}">${icon('search',16)} Продолжить осмотр · ${esc(pname(l))}</button>
      ${history.length>1?`<details class="transcript"><summary>Предыдущие ответы · ${history.length-1}</summary>${history.slice(0,-1).map(utterance).join('')}</details>`:''}`}</div></section>`;
}
function finishSpeech(){
  const box=app.querySelector('.reading-out');
  if(box){box.classList.remove('reading-out');box.querySelector('[data-fast]')?.remove();}
  const stage=app.querySelector('.speaking');if(stage)stage.classList.remove('speaking');
}
function ask(pid,k){
  if(pending||view.name!=='person'||view.arg!==pid||S.done)return;
  const p=witness(pid),q=p.qs.find(q=>q.k===k);
  if(!q||!canAsk(p,q))return;
  const before=availableKeys(),item=q.opens&&spotBy(q.opens),ev=q.ev||item?.ev;
  if(item&&!inspected(item.id))S.opened.push(item.id);
  S.asked.push(pid+k);tick(q.short?0:D.clock?.ask);
  const clue=ev&&!has(ev.id)?ev:null;
  if(clue)S.found.push(clue.id);
  save();snd('tap');
  const job=session={key:pid+k,keys:newlyOpened(before),clue};
  pending=job.key;speaking=null;view.prompt='';
  render(false);
  const follow=()=>{
    const el=$('.interview');
    if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start',behavior:paused()?'auto':'smooth'});
  };
  follow();
  setTimeout(()=>{
    if(job!==session)return;
    pending=null;speaking=job;render(false);follow();
    const line=answerFor(p,q),duration=Math.min(5800,Math.max(2600,plain(RU()?line.ru:line.a).length*43));
    respond(pid,duration,plain(RU()?line.ru:line.a));
    if(clue){snd('found');haptic('success');}
    else if(job.keys.length)haptic('light');
    setTimeout(()=>{if(job===session)finishSpeech();},duration);
  },paused()?0:q.beat?620:390);
}

function originalThread(){
 if(S.done)return '';
 const i=D.trail.findIndex(k=>!talked(k));
 if(i===0&&!inspected(D.clock?'notes':'ticket'))return '';
 const title=`<div class="kicker" style="margin:14px 0 7px">${esc(D.trailName)} · ${i<0?5:i} / 5</div>`;
 if(i<0)return title+'<div class="guide">Все ответы получены. В финале вы узнаете, чем закончилась эта история.</div>';
 const k=D.trail[i],p=D.people.find(o=>o.qs.some(q=>o.id+q.k===k));
 const q=p.qs.find(o=>p.id+o.k===k),ready=canAsk(p,q);
 const next=!ready&&D.clock&&i===2?'data-place="office"':`data-person="${p.id}" data-topic="${k}"`;
 return title+`<button class="choice follow" style="width:100%" ${next}>${picture('face-'+p.id)}<span><small>${ready?esc(displayName(p)):'Следующий шаг'}</small>${esc(ready?qLabel(q):D.hints[i])}</span>${icon('right',16)}</button>`
}
function thread(){return locationLink()+originalThread()}
function notes(){
  const entries=Object.entries(S.words);
  return header()+(S.done?back('end','К финалу'):'')+heading('Блокнот')+thread()+puzzleLink()+`<div class="notebook"><section>
    <h2>Улики <small>${S.found.length} / ${all}</small></h2>
    ${S.found.map((id,i)=>`<button data-review="${id}" class="entry"><b>${pad(i+1)}</b><span>${esc(evTitle(id))}</span>${icon('right',17)}</button>`).join('')||'<p class="hint-line">Осмотрите комнаты и поговорите с героями. Здесь появятся ваши находки.</p>'}
    </section>
    ${RU()&&!entries.length?'':`<section><h2>Словарь <small>${words()}</small></h2>
    ${entries.map(([w,t])=>`<div class="entry word"><b lang="en">${esc(w)}</b><span>${esc(t)}</span></div>`).join('')||'<p class="hint-line">Нажимайте на подчёркнутые слова. Они сохранятся здесь вместе с переводом.</p>'}</section>`}${caseTranscripts()}</div>`;
}
function accuse(){
  return header()+heading('Кто виновен?')+(access()&&!S.inquiry?.closed?locationLink():'')+`<p class="prompt">Выберите подозреваемого и три улики, которые доказывают его вину.</p>
    <div class="verdict"><section class="pick suspects"><h2>Подозреваемые</h2>
    ${D.people.filter(p=>!p.notSuspect).map(p=>`<label><input type="radio" name="s" value="${p.id}" ${selecting===p.id?'checked':''}>${picture('face-'+p.id)}<span><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small></span></label>`).join('')}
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
  if(mismatch)return fail('Проверьте связь с подозреваемым. Улика «'+evTitle(mismatch)+'» не доказывает его вину. Замените её.',true);
  S.done=true;save();go("end");snd('win');haptic('success');
}
function coda(){
 const story=x=>block(x.en,x.ru);
 const extra=D.trail.every(talked);
 const timing=!D.clock?'':late()?block('The clock has already struck twelve. The guests are still in the lobby. Ben is asleep upstairs.','Полночь уже пробила. Гости всё ещё в холле. Бен спит наверху.'):block('It’s '+clockStr()+'. The star is back in Holly’s hands. Upstairs, Ben has fallen asleep.','На часах '+clockStr()+'. Звезда снова в руках Холли. Наверху уснул Бен.');
 return timing+story(D.epilogue)+(S.inquiry?.closed?paragraph(B.payoff):story(extra?D.extra:D.normal))+
 (D.outcomes[S.decision]?story(D.outcomes[S.decision])+(talked(B.follow+'X')?paragraph(B.bonus[S.decision]):''):
 `<div class="choices"><div class="kicker">Последний выбор</div>${D.choice.map((x,i)=>`<button class="choice" data-decision="${i}"><span>${esc(RU()?x.ru:x.en)}</span>${icon('right',16)}</button>`).join('')}</div>`);
}
function end(){
  const stars=Math.max(1,3-Math.floor(S.mistakes/2)-(late()?1:0));
  return masthead()+`<section class="book finale"><div class="cover-art">
    ${scene(S.decision==null?'end':'ending'+S.decision,null,S.decision!=null?local(B.choice[S.decision]):D.clock?'Золотая звезда на ёлке':'«Синяя птица» вновь в галерее')}
    <div class="cover-name"><div class="stars" aria-label="${stars} из 3">${[0,1,2].map(n=>`<span style="--n:${n}">${n<stars?'★':'☆'}</span>`).join('')}</div>
    <h1>Дело закрыто</h1></div></div><div class="reading">
    ${D.clock?`<div class="kicker">${late()?'После полуночи':'Успели до полуночи'}</div>`:''}
    <div class="intro">${coda()}</div>
    <div class="stats"><span>Задачи <b>${challengeCount()}/${challengeTotal}</b></span><span>Улики <b>${S.found.length}/${all}</b></span><span>Ошибки <b>${S.mistakes}</b></span>${RU()?'':`<span>Слова <b>${words()}</b></span>`}</div>
    <a class="cta" href="${BOT}" data-bot>${esc(D.ctaText)} ${icon('right')}</a>
    <div class="end-actions"><button class="reset" data-go="notes">${icon('notes',17)} Блокнот</button>
    <button class="reset" data-reset>${icon('reset',17)} Сыграть заново</button></div>
    </div></section>`;
}
function render(animate=true) {
  clearTip();
  const {name,arg}=view;
  const pages={title:cover,places,annex,outlook,place,people,person,notes,accuse,end};
  const tab={annex:"places",outlook:"places",place:"places",person:"people"}[name]||name;
  document.body.dataset.view=name;
  app.className=animate?'enter':'';
  const near=!animate&&app.querySelector('.closeup.near');
  app.innerHTML=pages[name](arg);
  if(near)focusShot(app.querySelector('[data-zoom]'));
  nav.hidden=!S.started||S.done||name==='title'||name==='end';
  if(!nav.hidden) nav.innerHTML=Object.entries({places:'Места',people:'Люди',notes:'Блокнот',accuse:'Виновный'}).map(([id,t])=>{
    const ready=S.found.length>=D.accuse.min;
    return `<button data-go="${id}" ${id===tab?'aria-current="page"':''} ${id==='accuse'&&!ready?'disabled':''}>${icon(id==='accuse'&&!ready?'lock':id,20)}${t}${id==='people'?badge(allFollow()):''}</button>`;
  }).join('');
  if(lastPlus&&$('#clk')){
    const t=document.createElement("span");t.className='plus';t.textContent='+'+lastPlus+' мин';$('#clk').appendChild(t);
    lastPlus=0;setTimeout(()=>t.remove(),1300);
  }
  bindScene();
  animation.sync();tgBack();
}
function go(name,arg,entry={}){
  pending=null;speaking=null;session=null;
  if(modal)closeModal(false);
  view={name,arg,...entry};render();window.scrollTo(0,0);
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
  if(!S.classic)return advanced(room,s,practice);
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
function detail(l,s,added=false,leads=[]){
  const full=['bag','switch','scarf'].includes(s.id);
  // A magnified crop of the actual inspection target, except for newly uncovered objects.
  const [x,y]=s.xy;
  const art=s.id==='waiter'?scene('waiter',null,lbl(s)):full?scene(s.id,null,lbl(s)):`<div class="detail" style="--x:${Math.min(50,Math.max(0,x-25))}%;--y:${Math.min(68,Math.max(0,y-16))}%">${picture(actorArt(l.id))}</div>`;
  const count=l.spots.filter(i=>!S.opened.includes(i.id)).length;
  showModal(`${art}<div class="info">
    <div class="kicker">${esc(pname(l))}</div><h2 id="dialogueTitle">${esc(lbl(s))}</h2>
    ${block(s.text,s.ru)}
    ${!S.done&&s.id===(D.clock?'view':'window')?`<button class="choice excursion" data-go="outlook">${icon('eye',17)}${B.lead}${icon('right',16)}</button>`:''}
    ${s.ev?`<div class="evidence">${icon('notes',18)}<div><b>${added?'Добавлено в блокнот':'В блокноте'}</b>${esc(s.ev.t)}</div></div>`:''}
    ${leadCards(leads)}
    <button class="cta" ${view.name==='place'&&view.arg===l.id&&!count?'data-go="places"':'data-close'}>${view.name==='notes'?'К блокноту':view.name!=='place'||view.arg!==l.id?'Вернуться':count?'Продолжить осмотр':'Все места'} ${icon('right',18)}</button></div>`,full?'reveal':'');
}
function reveal(l,s) {
  const before=availableKeys();
  const added=s.ev&&!has(s.ev.id);
  if(!S.opened.includes(s.id)){
    S.opened.push(s.id);tick(D.clock?.spot);
    if(added)S.found.push(s.ev.id);
    save();render(false);
    lastFocus=app.querySelector('.choice[data-spot="'+l.id+':'+s.id+'"]');
  }
  detail(l,s,added,newlyOpened(before));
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
  if(view.name==='person')return fromPerson();
  if(S.done&&view.name==='notes')return go('end');
  go(({annex:'places',outlook:'places',place:'places',person:'people',people:'places',notes:'places',accuse:'places'})[view.name]||'title');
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
  if('trace' in d||'deduce' in d)return investigate(d);
  if('decision' in d&&S.done&&view.name==='end'&&S.decision==null){
    S.decision=+d.decision;save();snd('open');render();window.scrollTo(0,0);return
  }
  if('cast' in d)return peek(+d.cast);
  if('zoom' in d)return focusShot(b);
  if("close" in d)return closeModal();
  if('fast' in d)return finishSpeech();
  if('from' in d)return fromPerson();
  if(d.w)return showTip(b);
  if('ru' in d){
    if(b.closest('.answer'))finishSpeech();
    const ru=b.nextElementSibling;ru.hidden=!ru.hidden;
    b.setAttribute('aria-expanded',!ru.hidden);return;
  }
  if('hard' in d||'classic' in d){S.classic='classic' in d;save();render(false);return;}
  if(d.lang){S.lang=d.lang;save();snd('tap');render(false);return;}
  if('motion' in d){S.paused=!paused();save();updateTools();toast(paused()?'Анимация остановлена':'Анимация включена');return;}
  if('mute' in d){S.mute=!S.mute;save();updateTools();if(!S.mute)snd('tap');return;}
  if('start' in d){S.started=true;save();snd('open');return go(S.done?'end':'places');}
  if('reset' in d)return confirmReset();
  if('confirm' in d){
    const {lang,mute,paused:hold}=S;
    S=Object.assign(fresh(),{lang,mute,paused:hold,classic:S.classic});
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
  if(d.person){snd('tap');return goPerson(d.person,d.topic);}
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
  const title=s=>esc(!S.classic?hard[s.id][0]:puzzles[s.id]?.name||lbl(s));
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
  if(!S.classic)return advanced(l,s,practice);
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
// Challenge mode has its own persistent state. Practice never writes to the case.
const series=n=>Array.from({length:n},(_,i)=>i);
const diff=(a,b,w)=>Math.abs(a%w-b%w)+Math.abs(Math.floor(a/w)-Math.floor(b/w));
const turnGrid=(a,i)=>a.map((v,j)=>diff(i,j,4)<=1?1-v:v);
const snow=[13,23,11,16,10];
const slideSteps=[7,4,3,6,7,8,5,4,1,0,3,4,7,6,3,0,1,4,5,8];
function swapAt(a,i,j){[a[i],a[j]]=[a[j],a[i]];return a}
const hard={
 ticket:['Негатив на билете','Rebuild the museum photo. The pieces have been mixed up AND turned.','Восстановите фотографию музея. Фрагменты перепутаны и повёрнуты.',[5,7,2,8,4,1,6,0,3,1,2,3,2,1,3,1,2,3],
 ['Сначала соберите верхний ряд с небом. Одиночное нажатие поворачивает фрагмент.','При выборе «Обмен» рамка выделяет первый фрагмент. Сложите углы по силуэту здания.','Нажмите «Образец», чтобы свериться с целой фотографией. После проверки увидите число верно поставленных фрагментов.']],
 frame:['Время на тайнике','Your ticket says 17:05. The desk clock was 9 minutes fast when it printed the ticket. The door opened 18 minutes later. The lock clock is 6 minutes slow. Enter its time when the door opened.','На билете 17:05. При печати билета часы кассы спешили на 9 минут. Через 18 минут открылась дверь. Часы замка отстают на 6 минут. Что они показывали в момент открытия?',[],
 ['Приведите показания кассы к настоящему времени.','Билет напечатали в 16:56. Отсчитайте от этой минуты 18 минут вперёд.','Дверь открылась в 17:14. Для часов замка вычтите ещё 6 минут.']],
 cam:['Щиток камер','Turn the cables to power all 16 units from the top left. The bottom right must feed the monitor. No loose ends.','Проведите ток от верхнего левого входа ко всем 16 секциям и до экрана справа внизу. У проводов не должно остаться свободных концов.',[1,2,3,1,2,3,3,1,3,1,3,2,3,1,2,1],
 ['Начните с углов. Провода не могут уходить за край, кроме входа и выхода.','Верхний левый узел направьте влево, вправо и вниз. Верхний правый должен смотреть вниз и влево.','Слева в нижнем ряду сигнал идёт вверх и вправо. Все четыре провода центрального квадрата сверьте по соседям.']],
 drawer:['Код журнала','Four different digits. Each row gives two exact counts. First, correct digits in the right place. Second, correct digits in the wrong place.','Четыре разные цифры. Справа от каждой попытки два точных числа. Первое — сколько цифр на своём месте, второе — сколько есть в коде, но стоят не там.',[],
 ['В строках 5249 и 7142 две цифры на своих местах. Сравните их третьи позиции.','Если четвёрки нет, в 5249 подходят три цифры из 5, 2, 9. Но в 7142 тогда должны подойти ещё 7 или 1. Проверьте это по остальным строкам.','На третьем месте 4. В 9407 подходит только она. Строка 7142 даёт последнюю цифру 2, а 5249 — первую 5.']],
 receipt:['Пропавшие цены','Table 3 had two teas and two cakes. They paid with £10. Work out prices from the other bills. Enter the change in pence, using three digits.','За столиком 3 заказали два чая и два куска торта. Заплатили купюрой в 10 фунтов. Восстановите цены по другим чекам. Введите сдачу в пенсах тремя цифрами.',[],
 ['Цены одинаковы на всех чеках. Сложите первый и третий чеки.','Во втором чеке на один кофе больше, чем в первом и третьем вместе.','Кофе стоит 225 пенсов. Найдите стоимость чая и торта, затем вычтите их удвоенную сумму из 1000.']],
 tube:['Палитра реставратора','White sits just after red. Blue is three places to the right of gold. Green touches violet and comes after white. One tube is between white and violet. Red comes before gold.','Белый сразу за красным. Синий на три позиции правее золотого. Зелёный рядом с фиолетовым и правее белого. Между белым и фиолетовым один тюбик. Красный левее золотого.',[3,5,4,0,1,2],
 ['Обе пары «красный, белый» и «зелёный, фиолетовый» занимают по два соседних места.','До золотого обязаны поместиться красный и белый, а после него ещё три тюбика.','Золотой в третьей ячейке, синий в шестой. Посчитайте расстояние от белого до фиолетового.']],
 bag:['Двойная защёлка','Set the wheels to 7 · 1 · 4 · 8. Each wheel also turns the one to its right. The last wheel turns the FIRST wheel too. You have 12 clicks.','Выставьте 7 · 1 · 4 · 8. Каждый диск двигает и соседний справа. Последний двигает первый. Всего 12 щелчков.',[2,5,0,5,0],
 ['Запишите, сколько шагов не хватает каждому диску. После 9 идёт 0.','Дискам нужно 5, 6, 4 и 3 шага. Каждый щелчок даёт два шага. Понадобится ровно девять нажатий.','Попробуйте нажать на первый диск три раза. Доведите второй до 1, потом третий до 4, закончите четвёртым.']],
 box:['Шесть печатей','The snowflake is two places to the right of the key. The star comes just after the moon. The tree and moon have two symbols between them. The bell comes before the key.','Снежинка на две позиции правее ключа. Звезда сразу после луны. Между ёлкой и луной два знака. Колокол левее ключа.',[4,5,2,1,3,0],
 ['Рассмотрите луну и звезду как один блок. Мысленно оставьте одно свободное место между ключом и снежинкой.','Ключ не может быть первым. Если он второй, проверьте, где останется место для луны, звезды и ёлки.','Луна на втором месте. Ключ стоит четвёртым. Теперь найдите ёлку по расстоянию до луны.']],
 view:['Следы за окном','Walk on all 25 squares once, from H to S. Visit A, B, C, D, E in that order. Move up, down, left or right.','Пройдите от отеля H до сарая S через все 25 клеток ровно по разу. Буквы A, B, C, D, E посетите строго по порядку. Ходите по сторонам клеток.',[20],
 ['Зарезервируйте верхний ряд для финиша. В правый нижний угол придётся попасть сразу после B.','Из H два шага вправо, два вверх, один вправо. От A спускайтесь к B.','После B поверните вправо, сделайте три шага вверх, три влево. Теперь можно спуститься к C и D.']],
 oven:['Две партии','The kitchen clock is 8 minutes fast. It showed 23:38 when the second tray came out. There was a 10-minute break between trays. Both trays took the same time. Total baking time without the break was 40 minutes. When did the first tray go in? Use real time.','Часы кухни спешат на 8 минут. Они показывали 23:38, когда вынули второй противень. Между партиями перерыв 10 минут. На две равные партии без перерыва ушло 40 минут выпечки. Введите настоящее время начала первой партии.',[],
 ['Кухонные часы показывают более позднее время. Сначала найдите реальное время конца работы.','Второй противень вынули в 23:30. Сколько времени заняли обе партии вместе с перерывом?','От 23:30 отсчитайте назад 20 минут, потом перерыв и ещё одну партию.']],
 phone:['Памятка владельца','Four different digits A B C D. A is two more than B. B and C add up to five. D is A plus C. All four add up to seventeen.','Четыре разные цифры A B C D. Число A на два больше B. В сумме B и C дают пять. D равно A плюс C. Все четыре в сумме дают семнадцать.',[],
 ['Найдите D, заменив A выражением через B.','D = B + 2 + C. Поскольку B + C = 5, последняя цифра равна 7.','Из 17 вычтите 7 и сумму B с C. Это первая цифра. Вторая на два меньше.']],
 notes:['Страница рукописи','Slide a piece into the empty space. Finish the hotel picture with the gap in the bottom right corner.','Передвигайте фрагменты на свободное место. Соберите вид отеля. Пустая ячейка должна остаться внизу справа.',slideSteps.reduce((a,i)=>swapAt(a,a.indexOf(8),i),series(9)),
 ['Сначала соберите верхнюю полосу, потом левый край. Не пытайтесь поставить нижний ряд раньше верхнего.','Нажмите «Номера», чтобы увидеть порядок фрагментов. Пустая ячейка заменяет девятый.','После сброса ведите пустую клетку вверх, влево, вверх, влево, вниз, вниз, вправо, вверх, влево, вверх. Затем вправо, вниз, вправо, вниз, влево, влево, вверх, вправо, вниз, вправо.']],
 cocoa:['Ночная волна','Station A is at 92.4 FM. Station B is at 105.0 FM. Split the gap into three equal steps. The concert is two steps above A. This old dial shows 0.7 more than the true frequency. Enter all four digits on the dial.','Станции A и B вещают на 92,4 и 105,0 МГц. Разделите расстояние на три равных шага. Концерт на два шага выше A. Старая шкала завышает частоту на 0,7 МГц. Введите четыре цифры показаний шкалы.',[],
 ['Сначала найдите разность двух частот.','Один шаг равен 4,2 МГц. От A нужно пройти два шага.','Концерт идёт на 100,8 МГц. Добавьте погрешность шкалы. Запятую вводить не нужно.']],
 scarf:['Плетёный узор','Turn every stitch gold. Each tap flips one stitch and its neighbours above, below, left and right. No diagonals.','Сделайте все стежки золотыми. Нажатие меняет цвет самого стежка и его соседей сверху, снизу, слева и справа. Диагонали не затрагиваются.',[0,2,5,7,10,12,13].reduce(turnGrid,series(16).fill(1)),
 ['Два нажатия на один стежок отменяют друг друга. Порядок нажатий не имеет значения.','После сброса нажмите первый и третий стежки верхнего ряда. Теперь работайте со вторым рядом.','В каждом следующем ряду нажимайте только под тёмными стежками предыдущего ряда. Не возвращайтесь вверх.']]
};
function cameras(a){
 const net=series(16).map(()=>[]);
 net[0].push(3);net[15].push(1);
 for(const [x,y] of [[0,1],[0,4],[1,2],[2,3],[3,7],[4,5],[4,8],[5,9],[6,7],[6,10],[7,11],[8,12],[12,13],[13,14],[14,15]]){
   const d=y-x===4?2:1;net[x].push(d);net[y].push((d+2)%4);
 }
 const paths=net.map((p,i)=>p.map(n=>(n+a[i])%4)), on=new Set();
 if(paths[0].includes(3))on.add(0);
 for(const i of on)for(const d of paths[i]){
   const j=i+[-4,1,4,-1][d];
   if(diff(i,j,4)===1&&paths[j]?.includes((d+2)%4))on.add(j)
 }
 return {paths,on,done:on.size===16&&paths[15].includes(1)};
}
function advanced(l,s,practice=false){
 const id=s.id,[title,en,ru,init,hints]=hard[id];
 if(id==='frame'&&!practice&&!S.opened.includes('ticket')){
   showModal('<div class="info"><h2 id="dialogueTitle">'+title+'</h2><p class="hint">Часы кассы связаны с замком. Найдите билет на полу в галерее.</p><button class="cta" data-close>Вернуться к поиску</button></div>','puzzle');return;
 }
 const part=practice?null:S.expert?.[id];
 let a=[...(part?.a||init)],n=part?.n||0,pick=-1,mode=false,guide=false;
 const code={frame:'1708',receipt:'110',drawer:'5842',oven:'2240',phone:'5327',cocoa:'1015',bag:'7148',box:'204513',tube:'025431'}[id];
 const label={frame:'HH MM',receipt:'p',oven:'HH MM',phone:'A B C D',drawer:'PIN',cocoa:'FM'};
 const clue={drawer:'5249　 2 · 1<br>4210　 0 · 2<br>9407　 0 · 1<br>7142　 2 · 0<br>8014　 0 · 2',receipt:RU()?'Чай + кофе　410 p<br>Чай + торт + 3 кофе　1120 p<br>Кофе + торт　485 p':'Tea + coffee　410 p<br>Tea + cake + 3 coffees　1120 p<br>Coffee + cake　485 p',cocoa:'A　92.4　 ┃　 B　105.0',frame:'BELLWOOD　 17:05',phone:'A B C D　 ◆　 Σ 17',oven:'23:38　 ◷　 +08'};
 const entries=id==='tube'?(RU()?['Красный','Синий','Белый','Зелёный','Фиолетовый','Золотой']:['Red','Blue','White','Green','Violet','Gold']):(RU()?['Луна','Ёлка','Колокол','Снежинка','Звезда','Ключ']:['Moon','Tree','Bell','Snowflake','Star','Key']);
 showModal(`<div class="info"><div class="kicker">${practice?'Повтор':'Детектив'} · ${esc(pname(l))}</div><h2 id="dialogueTitle">${title}</h2><p class="txt" lang="${S.lang}">${RU()?ru:en}</p>
 ${RU()?'':'<button class="rub" data-ru aria-expanded="false">Перевод</button><p class="ru" hidden>'+ru+'</p>'}
 <div class="board expert"></div><p class="instruction"></p><div class="assist"><button data-phelp></button><button data-prestart>↺ Сбросить</button></div>
 <div class="hint" hidden></div><p class="feedback" aria-live="polite" hidden></p><button class="cta" data-check>Проверить ${icon('right',17)}</button></div>`,'puzzle');
 const q=k=>modal.querySelector(k),board=q('.board'),feed=q('.feedback'),hint=q('.hint');
 const key=(i,body,name,attrs='')=>`<button data-key="${i}" aria-label="${name}" ${attrs}>${body}</button>`;
 const grid=(count,fn)=>series(count).map(fn).join('');
 const emit=(msg)=>{feed.textContent=msg;feed.hidden=false;snd('bad')};
 function draw(){
  let html='',msg='';
  if(id==='ticket'||id==='notes'){
   const ticket=id==='ticket';
   html=`<div class="rowctrl">${ticket?key(10,mode?'Обмен ⇄':'Поворот ↻','Сменить режим'):key(10,mode?'Без номеров':'Номера','Показать номера')}${key(11,guide?'Скрыть':'Образец','Сверить фотографию')}</div>`+
   (guide?'<div class="modelpic"></div>':'<div class="postcard">'+grid(9,i=>{
     let v=a[i];return key(i,!ticket&&v===8?'':`<span style="background-position:${50*(v%3)}% ${50*Math.floor(v/3)}%;transform:rotate(${(a[i+9]||0)*90}deg)">${!ticket&&mode?'<b>'+(v+1)+'</b>':''}</span>`,'Фрагмент '+(i+1),'aria-pressed="'+(pick===i)+'"')
   })+'</div>');
   msg=guide?'Запомните детали и скройте образец.':ticket?(mode?'Выберите два фрагмента для обмена. Режим меняется кнопкой «Обмен».':'Нажмите на фрагмент для поворота. Кнопка «Поворот» переключит на обмен.'):'Нажмите на фрагмент рядом с пропуском.';
  }else if(id==='cam'){
   const c=cameras(a),ends=['30 0','60 30','30 60','0 30'];
   html='<div class="wiring">'+grid(16,i=>key(i,'<svg viewBox="0 0 60 60"><path d="'+c.paths[i].map(d=>'M30 30 L'+ends[d]).join(' ')+'" stroke="currentColor" stroke-width="6"/><circle cx="30" cy="30" r="6" fill="currentColor"/></svg>','Секция '+(i+1),c.on.has(i)?'class="powered"':''))+'</div>';
   msg='Поворачивайте секции. Подключено '+c.on.size+' из 16.';
  }else if(id==='scarf'){
   html='<div class="stitch">'+grid(16,i=>key(i,a[i]?'✦':'◇','Стежок '+(i+1),'aria-pressed="'+!!a[i]+'"'))+'</div>';msg='Золотых стежков '+a.filter(Boolean).length+' из 16.';
  }else if(id==='view'){
   html='<div class="snowfield">'+grid(25,i=>{
    const ix=a.indexOf(i),t=i===20?'H':i===4?'S':snow.includes(i)?'ABCDE'[snow.indexOf(i)]:ix>=0?ix+1:'·';
    return key(i,t,'Клетка '+(i+1),'class="'+(ix<0?'':ix===a.length-1?'here':'passed')+'"')
   })+'</div>';msg='Пройдено '+a.length+' из 25. Нажмите на последнюю клетку для отмены шага.';
  }else if(id==='box'||id==='tube'){
   html='<div class="sequ">'+a.map((v,i)=>key(i,'<small>'+(i+1)+'</small>'+(id==='tube'?'<i class="tube" style="--paint:'+['red','#347ceb','white','#47bc76','#ab50d5','gold'][v]+'"></i>':v<4?icon(['moon','tree','bell','snowflake'][v],34):v===4?'★':'⚿')+'<small>'+entries[v]+'</small>',entries[v],'aria-pressed="'+(pick===i)+'"')).join('')+'</div>';
   msg='Меняйте местами два предмета. Считайте слева направо по номерам.';
  }else if(id==='bag'){
   html='<div class="discs">'+grid(4,i=>key(i,a[i],'Диск '+(i+1)))+'</div>';msg='Осталось щелчков — '+(12-a[4])+'.';
  }else{
   let str=a.join('').padEnd(code.length,'–');
   if(['oven','frame','cocoa'].includes(id)){const cut=id==='cocoa'?3:2;str=str.slice(0,cut)+(cut===2?':':'.')+str.slice(cut)}
   html='<div class="slip">'+clue[id]+'</div><output>'+label[id]+'　'+str+'</output><div class="digits">'+grid(10,i=>key((i+1)%10,(i+1)%10,(i+1)%10))+key(10,'⌫','Стереть')+'</div>';
   msg=id==='receipt'?'Введите сдачу в пенсах.':id==='cocoa'?'Введите частоту с точностью до десятых.':id==='oven'||id==='frame'?'Введите время в 24-часовом формате.':'Введите четыре цифры.';
  }
  board.innerHTML=html;q('.instruction').textContent=msg;
  q('[data-phelp]').textContent=n===3?'Подсказки · 3/3':'Подсказка '+(n+1)+' из 3';
  hint.innerHTML=hints.slice(0,n).map(t=>'<p>'+t+'</p>').join('');hint.hidden=!n;
 }
 const persist=()=>{if(!practice){(S.expert??={})[id]={a,n};save()}};
 function solved(){
  if(id==='ticket'||id==='notes')return a.every((v,i)=>v===(i<9?i:0));
  if(id==='cam')return cameras(a).done;
  if(id==='scarf')return a.every(Boolean);
  if(id==='view')return a.length===25&&a[24]===4;
  return a.slice(0,code.length).join('')===code;
 }
 draw();
 q('.puzzle').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||!board.isConnected)return;
  const d=b.dataset;feed.hidden=true;
  if('check'in d){
   if(!solved()){
    if(!practice){S.mistakes++;save()}
    return emit(id==='ticket'?'На месте и верно повёрнуто '+series(9).filter(i=>a[i]===i&&!a[i+9]).length+' из 9.':'Пока не сходится. Проверьте записи или откройте подсказку.')
   }
   snd('open');haptic('success');if(practice)return puzzleBook(id);
   delete S.expert?.[id];return reveal(l,s)
  }
  if('phelp'in d){if(n===3){hint.hidden=!hint.hidden;return}n++}
  else if('prestart'in d){a=init.slice();pick=-1;guide=mode=false}
  else if('key'in d){
   const i=+d.key;
   if((id==='ticket'||id==='notes')&&i>8){if(i===11)guide=!guide;else mode=!mode;pick=-1}
   else if(id==='ticket'&&!mode)a[i+9]=(a[i+9]+1)%4;
   else if(['tube','box','ticket'].includes(id)){
    if(pick===-1)pick=i;else{swapAt(a,pick,i);if(id==='ticket')swapAt(a,9+pick,9+i);pick=-1}
   }else if(id==='notes'){if(diff(i,a.indexOf(8),3)===1)swapAt(a,i,a.indexOf(8));else return emit('Можно сдвинуть только соседнюю плитку.')}
   else if(id==='cam')a[i]=(a[i]+1)%4;
   else if(id==='scarf')a=turnGrid(a,i);
   else if(id==='view'){
    const last=a[a.length-1];
    if(last===i&&a.length>1)a.pop();
    else if(diff(last,i,5)!==1||a.includes(i))return emit('Выберите свободную клетку по соседству.')
    else if(snow.includes(i)&&snow.find(v=>!a.includes(v))!==i)return emit('Проверьте порядок букв.')
    else if(i===4&&a.length!==24)return emit('Ещё остались следы.')
    else a.push(i)
   }else if(id==='bag'){
    if(a[4]>=12)return emit('Попытка закончилась. Нажмите «Сбросить».');
    a[4]++;for(const j of [i,(i+1)%4])a[j]=(a[j]+1)%10;
   }else if(i===10)a.pop();else if(a.length<code.length)a.push(i);
   snd('tick');haptic('light')
  }else return;
  draw();persist();if(d.key!=null)board.querySelector('[data-key="'+d.key+'"]')?.focus({preventScroll:true})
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
    if(id==='vista'){
     if(D.clock){
      snow(0,0,768,512,215,2.7);lamps([[157,157],[663,223],[370,184]],77,.35);steam(335,197,36,64);
      glint(608,345,9,.5,.18);
     }else{
      clipped([139,0,768,0,768,512,45,438,136,400],()=>rain(100,0,668,505,133));
      lamps([[195,122],[581,243],[710,247],[619,125]],78,.39);
      for(const x of [234,372,440,573,607]){
       for(let i=0;i<17;i++){
        const f=rand(i+x),yy=300+f*72,xx=x+sin(t*1.72+i)*6;
        line(xx,yy,xx+4+rand(i)*13,yy,gold,.17+.14*sin(i+t*2.35),1.2);
       }
      }
     }
    }
    if(id==='annex'){
     if(D.clock){
      snow(327,57,211,183,68,1.8);snow(539,38,132,147,32,1.5);
      lamps([[113,251],[643,123],[534,155]],109,.32);
      glint(126,364,11,.5);glint(313,315,11,.8);glint(682,377,12);
     }else{
      lamps([[537,159],[422,46],[480,90]],90,.24);dust(117,51,393,292,52);
      glow(353,327,138,gold,.16+.035*sin(3*t));
      glint(184,353,12,.5);glint(707,386,10,.23)
     }
    }
    if(id==='ending0'){
      if(D.clock){snow(370,121,63,171,29,1.5);lamps([[480,93],[473,215],[75,222],[588,226]],83,.33);glint(557,412,11,.22)}
      else{dust(93,56,477,278,75);lamps([[363,198],[621,196]],70,.25);glow(138,162,183,gold,.19+.03*sin(t));glint(473,358,13)}
    }
    if(id==='ending1'){
      if(D.clock){snow(435,0,240,198,75,1.7);glow(621,107,143,gold,.29+.04*sin(t));stringLights([[335,41],[369,118],[339,135],[369,193],[402,203],[380,244],[358,212]]);lamps([[257,129]],104,.22)}
      else{rain(65,0,199,112,25);lamps([[579,78]],165,.21);dust(183,109,350,196,31);glint(561,448,11,.75)}
    }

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
      clipped([115,29,168,25,224,104,227,287,102,308,97,93],()=>snow(90,11,151,304,68,2.2));
      lamps([[410,139],[587,125],[49,226],[219,224]],89,.29);
      fire(504,328,75,72);
      stringLights([[700,88],[689,136],[721,122],[671,179],[694,165],[723,167],[677,199],[716,217],[736,234],[691,258],[657,274],[732,280],[673,318],[713,330],[748,324],[650,295]]);
      glint(230,440,13,.19);
    }
    if(id==='kitchen'){
      snow(281,65,57,131,31,1.8);lamps([[227,123],[470,127]],74,.3);
      glow(650,385,81,ember,.27+.12*sin(5*t));steam(104,387,46,87);
      glint(698,253,10,.7);
    }
    if(id==='office'){
      lamps([[161,173],[388,42]],117,.31);dust(51,171,234,212,31);
      const f=Math.pow(Math.max(0,cos(t*2)),3);
      clipped([382,361,425,366,402,391,353,387],()=>{
        ctx.fillStyle=rgba('102,199,223',f*.55);ctx.fillRect(344,352,110,48);
        line(389,372,411,375,ice,f*.91,2);line(383,377,403,380,ice,f*.78,1.4);
      });
      glow(391,372,72,ice,.33*f);glint(697,171,14,.88);glint(689,402,9,.5);glint(197,391,11);
    }
    if(id==='library'){
      snow(321,0,104,94,37,2.1);steam(590,291,39,92);steam(596,291,18,77);
      glow(679,271,69,gold,.4+.16*sin(4*t)+.06*cos(14*t));
      glint(144,346,10,.8);lamps([[529,132]],97,.29);dust(117,67,170,170,26);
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

    // Anatomical landmarks in local 390x573 cel coordinates.
  // Rest, attention and gesture are three independently rendered poses.
const portraits=(()=>{
const shots={...{"roomholly": [[6, 292, 248, 11, 5, -10, 310, 244, 10, 4, -8, 297, 266, 315, 262, 1, 0]], "roomnick": [[4, 383, 166, 11, 5, 0, 408, 163, 11, 5, -4, 386, 185, 413, 182, 1, 2]], "roomoscar": [[5, 447, 130, 13, 5, 3, 478, 128, 13, 5, -3, 452, 159, 478, 157, 1, 1]], "roomivy": [[1, 367, 157, 12, 5, 1, 394, 154, 12, 5, -7, 375, 183, 397, 181, 1, 1]]},
grey:[[2,365,121,22,9,-10,412,113,23,9,-6,377,174,421,168,1,0]],
park:[[1,364,143,24,10,5,411,142,25,10,-9,373,195,407,194,1,0]],
tom:[[0,380,112,22,9,-6,423,105,20,9,-9,397,159,432,149,1,2]],
waiter:[[3,375,97,21,8,-6,417,92,21,8,-7,385,143,421,137,1,2]],
oscar:[[5,360,116,22,9,3,402,114,22,9,-6,366,161,403,160,1,2]],
nick:[[4,363,124,21,10,-3,404,119,20,10,-4,366,159,409,154,1,3]],
ivy:[[1,377,123,22,9,-3,429,119,23,9,-8,391,177,429,173,1,1]],
holly:[[6,373,119,19,8,-10,417,111,21,8,-9,386,167,427,158,1,0]]
};
const ease=n=>n*n*(3-2*n);
const rgb=(c,k=1)=>'rgb('+c.map(v=>Math.round(v*k)).join(',')+')';

function prepare(img,key){
 const canvas=document.createElement('canvas');
 canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 // Sample local colours once, including the shadows behind the lenses.
 const swatch=document.createElement('canvas');
 swatch.width=canvas.width;swatch.height=canvas.height;
 const probe=swatch.getContext('2d',{willReadFrequently:true});
 if(!probe)return;
 probe.drawImage(img,0,0);
 function sample(x,y){
  const c=[0,0,0],bytes=probe.getImageData(Math.round(x)-1,Math.round(y)-1,3,3).data;
  for(let i=0;i<36;i++)if(i%4<3)c[i%4]+=bytes[i]/9;
  return c
 }
 const cast=shots[key].map(([id,...p])=>{
  const eyes=[];
  for(const i of [0,5]){
   const [x,y,w,h,deg]=p.slice(i,i+5),a=deg*Math.PI/180;
   if(w)eyes.push({x,y,w,h,a,shade:sample(x,y-h*.86),skin:sample(x,y+h*.94)})
  }
  const [x,y,r,b,gap,sag]=p.slice(10),w=Math.hypot(r-x,b-y),a=Math.atan2(b-y,r-x);
  const lip=w?sample((x+r)/2,(y+b)/2+sag+gap*.5+1.6):[];
  return {id,eyes,mouth:{x,y,w,a,gap,sag,lip}}
 });
 swatch.width=swatch.height=0;
 return {canvas,ctx,cast}
}

// Upper lid tracks a longer arc than the lower lid. A narrow edge carries the lashes.
function eyelid(c,{x,y,w,h,a,shade,skin},amount){
 c.save();c.translate(x,y);c.rotate(a);
 c.globalAlpha=Math.min(1,amount*5);
 const r=w*.56,line=h*(-.56+.86*amount),base=h*(.62-.32*amount);
 function arc(y,reverse=false){
  const k=reverse?-r:r;
  c.bezierCurveTo(-k*.54,y*1.333,k*.5,y*1.333,k,0)
 }
 if(shade[0]<skin[0]*.63||shade[0]>skin[0]*1.3)shade=skin.map(v=>v*.8);
 const grad=c.createLinearGradient(0,-h*.8,0,h*.5);
 grad.addColorStop(0,rgb(shade,.87));grad.addColorStop(.58,rgb(shade,1.08));grad.addColorStop(1,rgb(skin,.92));
 c.fillStyle=grad;c.beginPath();c.moveTo(-r,0);arc(-h*.83);arc(line,true);c.fill();
 c.fillStyle=rgb(skin,.93);c.beginPath();c.moveTo(-r,0);arc(base);arc(.72*h,true);c.fill();
 c.strokeStyle=rgb(shade,.32);c.lineWidth=Math.max(.95,h*.2);
 c.beginPath();c.moveTo(-r,0);arc(line);c.stroke();
 c.restore()
}
function syllable(c,{x,y,w,a,gap,sag,lip},amount,round){
 if(!w||amount<.01)return;
 c.save();c.translate(x,y);c.rotate(a);c.globalAlpha=Math.min(1,amount*3.2);
 const top=sag-gap*.5-amount*.024*w;
 const floor=sag+gap*.5+amount*w*(gap>=4?.092:.162);
 const span=.29-round*.115;
 function line(h,reverse=false){
  const left=reverse?1-span:span;
  c.bezierCurveTo(w*left,h*4/3,w*(1-left),h*4/3,reverse?0:w,0)
 }
 const red=c.createLinearGradient(0,floor-1,0,floor+w*.124);
 red.addColorStop(0,rgb(lip,.66));red.addColorStop(.52,rgb(lip,1.09));red.addColorStop(1,rgb(lip,.84));
 c.beginPath();c.moveTo(0,0);line(floor-.6);line(floor+w*.108,true);c.fillStyle=red;c.fill();
 c.beginPath();c.moveTo(0,0);line(top);line(floor,true);
 c.fillStyle='#280f15';c.fill();c.clip();
 const inner=c.createRadialGradient(w*.5,floor+.4,0,w*.5,floor,w*.26);
 inner.addColorStop(0,rgb(lip,.82));inner.addColorStop(1,'#180b10');
 c.fillStyle=inner;c.fillRect(0,top-5,w,w);
 const teeth=c.createLinearGradient(0,0,w,0);
 teeth.addColorStop(0,'#2b1019');teeth.addColorStop(.48,'#d7c2ae');teeth.addColorStop(1,'#2b1019');
 c.globalAlpha*=Math.max(0,.76-round*.55);
 c.beginPath();c.moveTo(0,0);line(top-.5);line(top+Math.min((floor-top)*.34,w*.06),true);c.fillStyle=teeth;c.fill();
 c.restore()
}

// Pulses follow written vowel groups and breaks in each language.
// Each cue has a short attack and a longer release. A line plays only once.
function cadence(text,id,start){
 const events=[];
 let t=start+65;
 const tempo=[.95,1.08,.98,1.06,1.09,1.04,1][id];
 for(const token of text.toLowerCase().match(/[aeiouy]+|[аяоёэеыиую]|[,;:—]|[.!?…]+/g)||[]){
  if(t>start+10500)break;
  if(/^[,;:—.!?…]/.test(token)){t+=/^[,;:—]/.test(token)?145:295;continue}
  const round=/[ouоуёю]/.test(token)?.86:.08;
  const length=(278+(events.length*37+token.charCodeAt(0))%88)*tempo;
  const peak=(/[aаэя]/.test(token)?.92:round>.5?.54:.69)*(events.length%3===1?.79:1);
  events.push({t,length,peak,round});t+=length*.87
 }
 return events
}

function paint(c,actor,time){
 const {face,host}=actor;
 if(!face)return;
 const phase=(time+face.id*.2)%(5.7+face.id*.24)-2.6;
 if(phase>=0&&phase<.28){
  const f=phase/.28;
  for(const eye of face.eyes)eyelid(c,eye,ease(Math.min(1,f/.36,(1-f)/.55)));
 }
 if(!host.classList.contains('speaking')||!host.cue)return;
 const cue=host.cue;
 cue.events??=cadence(cue.line,face.id,cue.began);
 const now=performance.now();
 let amount=0,round=0;
 for(const beat of cue.events){
  const f=(now-beat.t)/beat.length;
  if(f<0)break;
  if(f>=1)continue;
  const a=beat.peak*ease(Math.min(f/.4,(1-f)/.6));
  if(a>amount){amount=a;round=beat.round}
 }
 syllable(c,face.mouth,amount,round)
}
return {paint,prepare}
})();
  let star=null;
  function castScene(host){
    const p=witness(host.dataset.actor);
    if(!p)return;
    const close=host.classList.contains('closeup');
    const me=star={p,host,close,since:t};
    const plate=host.querySelector('.plate');
    const load=()=>{
      if(me!==star||!plate.naturalWidth)return;
      try{me.face=portraits.prepare(plate,close?p.id:'room'+p.id).cast[0]}catch{}
      draw();
    };
    if(plate.complete)load();else plate.addEventListener('load',load,{once:true});
  }
  function perform(){
    if(!paused())portraits.paint(ctx,star,t-star.since)
  }
  function draw(){
    if(!surface||!surface.isConnected)return;
    ctx.setTransform(surface.width/768,0,0,surface.height/512,0,0);
    ctx.clearRect(0,0,768,512);
    ctx.save();
    if(star?.close){lamps([[70,115],[699,175]],135,.14);dust(10,30,175,420,24);}else illustrate(id);ctx.restore();
    if(star)perform();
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
      observer?.disconnect();star=null;visible=true;surface=next;paintLens=surface?.lensFn||null;
      if(surface){
        ctx=surface.getContext('2d');id=surface.parentElement.dataset.scene;
        castScene(surface.parentElement);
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
  return {sync,draw,setLens(fn){if(surface)surface.lensFn=fn;paintLens=fn;fn?.();}};
})();
function respond(id,duration,line){
  const node=app.querySelector('.scene.closeup');
  if(!node||paused())return;
  node.classList.add('speaking');node.cue={began:performance.now(),duration,line};
  animation.draw();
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
    animation.setLens(examining?paint:null);animation.draw();
  });
  points.addEventListener('click',()=>{
    if(examining)toggle.click();
    points.setAttribute('aria-pressed',scene.classList.toggle('marked'));animation.draw();
  });
  base.addEventListener('load',paint);
  scene.addEventListener('pointermove',over);
  scene.addEventListener('pointerdown',e=>{
    over(e);if(examining)scene.setPointerCapture?.(e.pointerId);
  });
  for(const button of scene.querySelectorAll('.hs')){
    const associated=app.querySelector(`.choice[data-spot="${button.dataset.spot}"]`);
    for(const ev of ['mouseenter','focus'])associated.addEventListener(ev,()=>{button.classList.add('preview');animation.draw()});
    for(const ev of ['mouseleave','blur'])associated.addEventListener(ev,()=>{button.classList.remove('preview');animation.draw()});
  }
}

prefersStill.addEventListener?.('change',updateTools);
$('#tgbridge').addEventListener('load',connect);
connect();updateTools();render();
})();
