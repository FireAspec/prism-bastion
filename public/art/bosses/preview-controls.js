/* Offline phase-art rehearsal: no game logic, external assets, or network. */
(() => {
  'use strict';
  const cards = [...document.querySelectorAll('main .card')];
  const wave = Number(document.body.dataset.bossWave);
  if (cards.length !== 4 || !Number.isInteger(wave) || wave < 2) return;
  const stages = cards.map(card => ({
    image: card.querySelector('img'), label: card.querySelector('.phase').textContent,
    name: card.querySelector('.desc').textContent
  }));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const panel = make('section', '', 'phase-rehearsal');
  panel.setAttribute('aria-label', 'Предпросмотр фаз');
  const style = make('style', `
    .phase-rehearsal{max-width:1140px;margin:0 auto 24px;padding:20px;background:#152b39;border:1px solid #3b6070;border-radius:18px}
    .phase-rehearsal h2{margin:0 0 8px;font-size:22px}.phase-rehearsal p{margin:7px 0}
    .phase-rehearsal .warning{color:#ffcc91;font-weight:700}
    .phase-rehearsal .stage{position:relative;display:grid;place-items:center;min-height:220px;max-width:320px;margin:10px auto;background:radial-gradient(circle,#285464,#102433 75%);border-radius:16px;overflow:hidden}
    .phase-rehearsal .stage img{grid-area:1/1;width:100%;height:240px;object-fit:contain}
    .phase-rehearsal .controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .phase-rehearsal button{background:#213f4e;border:1px solid #76a1ae;color:#f0f7f3;padding:9px 13px;border-radius:9px;cursor:pointer;font:inherit}
    .phase-rehearsal button[aria-pressed=true]{background:#72502f;border-color:#ffd19b}
    .phase-rehearsal button:focus-visible{outline:3px solid #ffe0ad;outline-offset:3px}
    .phase-rehearsal button:disabled{opacity:.45;cursor:default}
    .phase-rehearsal .ticks{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}
  `);
  document.head.append(style);
  const heading = make('h2', 'Переходы фаз');
  const warning = make('p', 'Предупреждение · волна ' + (wave - 1) + ' → босс на волне ' + wave, 'warning');
  const note = make('p', 'Репетиция облика: пороги, смена изображений и предупреждение. Не симуляция боя.');
  const scene = make('div', '', 'stage');
  const live = make('p', ''); live.setAttribute('role','status'); live.setAttribute('aria-live','polite');
  const ticks = make('div', '', 'ticks');
  const controls = make('div', '', 'controls');
  const play = make('button','Воспроизвести'); const reset = make('button','Сначала');
  const speed1 = make('button','1×'); const speed3 = make('button','3×');
  const manual = stages.map((s,i) => make('button',i===0?'Появление':s.label));
  [...manual,play,reset,speed1,speed3].forEach(b=>b.type='button');
  let index=0, speed=1, timer=null, running=false, animations=[];
  const cancelAnimations=()=>{animations.forEach(a=>a.cancel());animations=[]};
  const stop=()=>{if(timer!==null)clearTimeout(timer);timer=null;running=false;play.textContent='Воспроизвести'};
  const display=(next,animate=true)=>{
    cancelAnimations();
    const previous=scene.lastElementChild;
    const stage=stages[next];
    const img=stage.image.cloneNode(true);
    img.removeAttribute('id');
    scene.replaceChildren(img);
    if(previous&&animate&&!reduce.matches&&typeof img.animate==='function'){
      previous.alt=''; previous.setAttribute('aria-hidden','true');
      scene.prepend(previous);
      const duration=420/speed;
      const old=previous.animate([{opacity:1},{opacity:0}],{duration,fill:'forwards'});
      const fresh=img.animate([{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'scale(1)'}],{duration,fill:'forwards'});
      animations=[old,fresh];
      old.onfinish=()=>previous.remove();
    }
    index=next;
    live.textContent=stage.label+' · '+stage.name;
    manual.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  };
  const schedule=()=>{
    if(!running)return;
    if(index===3){stop();return}
    timer=setTimeout(()=>{timer=null;display(index+1);schedule()},1400/speed);
  };
  const setSpeed=value=>{
    speed=value;speed1.setAttribute('aria-pressed',String(speed===1));speed3.setAttribute('aria-pressed',String(speed===3));
    if(running){if(timer!==null)clearTimeout(timer);timer=null;schedule()}
  };
  manual.forEach((button,i)=>{button.addEventListener('click',()=>{stop();display(i)});ticks.append(button)});
  play.addEventListener('click',()=>{if(running){stop();return}if(index===3)display(0,false);running=true;play.textContent='Пауза';schedule()});
  reset.addEventListener('click',()=>{stop();display(0,false)});
  speed1.addEventListener('click',()=>setSpeed(1));speed3.addEventListener('click',()=>setSpeed(3));
  if(typeof reduce.addEventListener==='function')reduce.addEventListener('change',()=>{if(reduce.matches)display(index,false)});
  addEventListener('pagehide',()=>{stop();cancelAnimations()},{once:true});
  controls.append(play,reset,speed1,speed3);
  panel.append(heading,warning,note,scene,live,ticks,controls);
  document.querySelector('main').before(panel);
  setSpeed(1);display(0,false);
})();
