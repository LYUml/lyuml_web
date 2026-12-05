export {};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const requestedReduction=new URLSearchParams(location.search).get('motion')==='reduce';
const motionReduced=()=>reduced.matches||requestedReduction;
const applyMotionPreference=()=>{document.body.classList.toggle('is-reduced-motion',motionReduced());document.documentElement.dataset.kineticMotion=motionReduced()?'reduce':'full';};
applyMotionPreference();reduced.addEventListener('change',applyMotionPreference);
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const curve='cubic-bezier(.22,1,.36,1)';
const animations=new Set<Animation>();
function finite(el:Element,frames:Keyframe[],duration=700,delay=0){
 if(motionReduced())return;
 const a=el.animate(frames,{duration,delay,easing:curve,fill:'both'});animations.add(a);
 a.finished.then(()=>{a.cancel();animations.delete(a);}).catch(()=>animations.delete(a));return a;
}
const heading=document.querySelector<HTMLElement>('.hero h1');
if(heading){
 const band=heading.parentElement!;const measuring=document.createElement('canvas').getContext('2d')!;
 const fit=()=>{measuring.font='400 100px Anton';const text=heading.textContent!.toUpperCase();const units=(measuring.measureText(text).width-(text.length-1)*2.5)/100;heading.style.fontSize=`${Math.min(340,(band.clientWidth-32)/units)}px`;};
 const sizing=new ResizeObserver(fit);sizing.observe(band);document.fonts.load('100px Anton').then(fit);fit();
 if(!location.hash||location.hash==='#home'){
  finite(heading,[{transform:'translateY(110%) skewY(3deg)'},{transform:'translateY(0) skewY(0)'}],1050,80);
  document.querySelectorAll('.hero-introduction>div,.hero-bottom').forEach((el,i)=>finite(el,[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],750,200+i*75));
 }
}
const stage=document.querySelector<HTMLElement>('.line-field');
if(stage){
 const canvas=stage.querySelector<HTMLCanvasElement>('canvas')!,context=canvas.getContext('2d');
 if(context){
  let width=0,height=0,visible=true,frame=0,last=0,time=0,px=0,py=0,targetX=0,targetY=0,strength=0,targetStrength=0;
  let bounds:DOMRect;
  const samples = 32;
  const rows = Array.from({ length: samples + 1 }, (_, index) => {
   const fraction = index / samples;
   const phase = fraction * Math.PI;
   return { fraction, envelope: Math.sin(phase), sin: Math.sin(2 * phase), cos: Math.cos(2 * phase), pull: 0 };
  });
  let columns: { x: number; amplitude: number; phase: number }[] = [];
  function prepareColumns() {
   const count = width < 600 ? 43 : 89;
   columns = Array.from({ length: count }, (_, index) => {
    const fraction = (index + 0.5) / count;
    return { x: fraction * width, amplitude: Math.sin(fraction * Math.PI) * Math.min(width * 0.085, 125), phase: fraction * 5.2 };
   });
  }
  const draw = () => {
   if (!width || !height) return;
   const radius = Math.min(width * 0.2, 220);
   const interacting = strength > 0.001;
   for (const row of rows) {
    const distance = (row.fraction * height - py) / radius;
    row.pull = interacting ? Math.exp(-distance * distance) * strength * row.envelope * 54 : 0;
   }
   context.clearRect(0, 0, width, height);
   context.strokeStyle = '#f1eedc';
   context.lineWidth = 0.8;
   context.globalAlpha = 0.86;
   context.beginPath();
   for (const column of columns) {
    const phase = column.phase + time * 0.16;
    const sin = Math.sin(phase), cos = Math.cos(phase);
    const distance = (column.x - px) / radius;
    const pull = interacting ? Math.exp(-distance * distance) * (distance >= 0 ? 1 : -1) : 0;
    context.moveTo(column.x, 0);
    for (let i = 1; i < rows.length; i++) {
     const row = rows[i];
     const bend = (row.sin * cos + row.cos * sin) * column.amplitude * row.envelope ** 2;
     context.lineTo(column.x + bend + pull * row.pull, row.fraction * height);
    }
   }
   context.stroke();
  };
  const active=()=>visible&&!document.hidden&&!motionReduced();
  const tick = (now: number) => {
   frame = 0;
   if (!active()) return;
   const elapsed = Math.min((now - last) / 1000, 0.1);
   last = now;
   time += elapsed;
   const follow = -Math.expm1(-42 * elapsed);
   px += (targetX - px) * follow;
   py += (targetY - py) * follow;
   strength += (targetStrength - strength) * -Math.expm1(-(targetStrength ? 32 : 8) * elapsed);
   draw();
   frame = requestAnimationFrame(tick);
  };
  const sync=()=>{cancelAnimationFrame(frame);frame=0;if(active()){last=performance.now();frame=requestAnimationFrame(tick);canvas.dataset.state='running';}else{canvas.dataset.state='paused';if(width)draw();}};
  const size=()=>{const box=stage.getBoundingClientRect();bounds=box;width=box.width;height=box.height;prepareColumns();const dpr=Math.min(devicePixelRatio,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);context.setTransform(dpr,0,0,dpr,0,0);draw();stage.classList.add('is-ready');sync();};
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:0}).observe(stage);
  stage.addEventListener('pointerenter',()=>{bounds=stage.getBoundingClientRect();});
  stage.addEventListener('pointermove',event=>{if(motionReduced()||!fine.matches)return;targetX=event.clientX-bounds.left;targetY=event.clientY-bounds.top;if (!targetStrength) { px = targetX; py = targetY; } targetStrength=1;canvas.dataset.pointerActive='true';});
  stage.addEventListener('pointerleave',()=>{targetStrength=0;canvas.dataset.pointerActive='false';});
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
  window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 }
}
// Word-level clipping is limited to large display headings, never paragraph text.
const entrances=new WeakMap<Element,()=>void>();
const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);entrances.get(entry.target)?.();entrances.delete(entry.target);}},{threshold:.14,rootMargin:'0px 0px -4% 0px'});
function once(el:Element,run:()=>void){entrances.set(el,run);observer.observe(el);}
document.querySelectorAll('.section-heading h2,.skills-heading h3,.contact-section h2').forEach(title=>{
 const name=Array.from(title.childNodes).map(node=>node.nodeName==='BR'?' ':node.textContent).join('').replace(/\s+/g,' ').trim();title.setAttribute('aria-label',name);
 for(const node of Array.from(title.childNodes)){
  if(node.nodeType!==Node.TEXT_NODE)continue;
  const fragment=document.createDocumentFragment();
  (node.textContent??'').split(/(\s+)/).forEach(word=>{if(!word.trim()){fragment.append(document.createTextNode(word));return;}const clip=document.createElement('span');clip.className='heading-clip';clip.setAttribute('aria-hidden','true');const inside=document.createElement('span');inside.textContent=word;clip.append(inside);fragment.append(clip);});node.replaceWith(fragment);
 }
 once(title,()=>title.querySelectorAll('.heading-clip>span').forEach((word,i)=>finite(word,[{transform:'translateY(105%) rotate(2deg)'},{transform:'translateY(0) rotate(0)'}],800,i*55)));
});
document.querySelectorAll<HTMLDetailsElement>('.experience').forEach(details=>{
 details.addEventListener('toggle',()=>{if(!details.open)return;details.querySelectorAll('.work-category,h3,.supervisor,li,.experience-story p,.tags').forEach((el,i)=>finite(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],450,i*30));});
});
document.querySelectorAll('.award,.skill-group').forEach(el=>once(el,()=>finite(el,[{opacity:.2,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],650)));
const statement=document.querySelector('.statement');if(statement)once(statement,()=>statement.querySelectorAll('.reveal-word').forEach((el,i)=>finite(el,[{opacity:.15},{opacity:1}],650,i*70)));
// Local illustration loops are independently stopped when hidden or off screen.
type LoopGroup={animations:Animation[];visible:boolean};const groups=new Map<Element,LoopGroup>();
const loopsObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{const group=groups.get(entry.target);if(group)group.visible=entry.isIntersecting;});syncLoops();},{threshold:.05});
function loop(groupEl:Element,el:Element,keyframes:Keyframe[],duration:number,delay=0,easing='ease-in-out'){
 const a=el.animate(keyframes,{duration,delay,easing,iterations:Infinity});a.pause();
 let group=groups.get(groupEl);if(!group){group={animations:[],visible:false};groups.set(groupEl,group);loopsObserver.observe(groupEl);}group.animations.push(a);
}
function syncLoops(){groups.forEach(group=>group.animations.forEach(a=>{if(group.visible&&!document.hidden&&!motionReduced())a.play();else{a.pause();if(motionReduced())a.currentTime=0;}}));}
const music=document.querySelector('.music-wave');if(music){music.querySelectorAll('.sound-lines path').forEach((el,i)=>loop(music,el,[{transform:'scaleY(.4)',opacity:.45},{transform:'scaleY(1)',opacity:1},{transform:'scaleY(.4)',opacity:.45}],1000+i%7*170,i*33));}
const sport=document.querySelector('.sport-art'),route=sport?.querySelector<SVGPathElement>('.runner-route'),runner=sport?.querySelector('.runner-dot');
if(sport&&route&&runner){const length=route.getTotalLength();const frames=Array.from({length:97},(_,i)=>{const p=route.getPointAtLength(length*i/96);return {transform:`translate(${p.x}px,${p.y}px)`,offset:i/96};});loop(sport,runner,frames,8500,0,'linear');}
reduced.addEventListener('change',()=>{animations.forEach(a=>a.cancel());animations.clear();syncLoops();});document.addEventListener('visibilitychange',syncLoops);
