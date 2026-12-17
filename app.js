'use strict';
const $=id=>document.getElementById(id);
const T=(fa,en)=>window.hpT?window.hpT(fa,en):fa;
const NS='http://www.w3.org/2000/svg';
const colors={running:'#168044',exited:'#bd3434',dead:'#bd3434',created:'#c7870e',paused:'#c7870e',restarting:'#c7870e',removing:'#c7870e',unknown:'#8a94a3',unhealthy:'#bd3434',starting:'#c7870e',active:'#346d9b',inactive:'#bd3434',failed:'#bd3434',activating:'#c7870e',deactivating:'#c7870e'};
const bindings=[],mapped=new Set();
let data=null,selected=null,zoom=1,svg=null,tableKey='',inFlight=false;
const key=(kind,name)=>kind+':'+name;
const labelState={running:'در حال اجرا',exited:'متوقف',dead:'از کار افتاده',created:'ایجاد شده',paused:'معلق',restarting:'در حال راه‌اندازی مجدد',removing:'در حال حذف',unknown:'نامشخص',active:'فعال',inactive:'غیرفعال',failed:'خطا',activating:'در حال فعال‌سازی',deactivating:'در حال غیرفعال‌سازی'};
function fresh(){return data&&Number.isFinite(Date.parse(data.collected_at))&&Date.now()-Date.parse(data.collected_at)<35000&&Date.now()-Date.parse(data.collected_at)>-300000}
function lookup(kind,name){
 if(!fresh())return null;
 const rows=kind==='docker'?data.docker:data.host;
 return Array.isArray(rows)?rows.find(r=>r.name===name)||null:null;
}
function effective(kind,row){if(!row)return 'unknown';if(kind==='docker'&&row.state==='running'&&['unhealthy','starting'].includes(row.health))return row.health;return row.state||'unknown'}
function bind(name,kind,rect,dot,targets){
 if(!rect)return;
 if(!dot){
  dot=document.createElementNS(NS,'circle');
  dot.setAttribute('cx',String(+rect.getAttribute('x')+ +rect.getAttribute('width')-12));
  dot.setAttribute('cy',String(+rect.getAttribute('y')+ +rect.getAttribute('height')/2));
  dot.setAttribute('r','6.5');dot.setAttribute('stroke-width','2');
  rect.parentNode.appendChild(dot);
 }
 const b={name,kind,rect,dot};bindings.push(b);mapped.add(key(kind,name));
 for(const el of [...targets,rect,dot]){
  if(!el)continue;
  el.dataset.service=name;el.addEventListener('click',e=>{e.stopPropagation();showDetail(kind,name)});
 }
 rect.setAttribute('tabindex','0');rect.setAttribute('role','button');rect.setAttribute('aria-label',name);
 rect.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showDetail(kind,name)}});
}
function labelBinding(id,kind,name){
 const path=svg.querySelector('#text'+id);if(!path)return;
 const dot=path.previousElementSibling,rect=dot?.previousElementSibling;
 if(dot?.localName!=='circle'||rect?.localName!=='rect')return;
 bind(name||path.getAttribute('aria-label'),kind,rect,dot,[path]);
}
function paint(){
 for(const b of bindings){
  const row=lookup(b.kind,b.name),state=effective(b.kind,row),color=colors[state]||colors.unknown;
  if(b.lastState===state)continue;b.lastState=state;
  b.dot.setAttribute('fill',state==='unknown'?'none':color);
  b.dot.classList.toggle('hp-live-dot',['running','active'].includes(state));
  b.dot.setAttribute('stroke',color);
  b.rect.setAttribute('stroke',color);
  b.rect.setAttribute('stroke-width',state==='unhealthy'||state==='failed'?'3':'1.8');
  b.rect.setAttribute('aria-label',b.name+' — '+(row?.state||'unknown'));
 }
}
function updateSummary(){
 const d=fresh()&&Array.isArray(data.docker)?data.docker:null;
 for(const [id,fn] of Object.entries({total:r=>r.length,running:r=>r.filter(x=>x.state==='running').length,stopped:r=>r.filter(x=>['exited','dead'].includes(x.state)).length,other:r=>r.filter(x=>!['running','exited','dead'].includes(x.state)).length,unhealthy:r=>r.filter(x=>x.health==='unhealthy').length}))$(id).textContent=d?fn(d):'—';
 $('fresh').textContent=fresh()?('آخرین نمونه: '+new Date(data.collected_at).toLocaleTimeString('fa-IR')+' | '+(d?'Docker متصل':'Docker نامشخص')+' | '+(Array.isArray(data.host)?'systemd متصل':'systemd نامشخص')):'داده تازه در دسترس نیست';
 $('fresh').style.color=d?'#536174':'#b45309';
}
function showDetail(kind,name){selected={kind,name};$('detail').classList.add('open');detail()}
function detail(){
 if(!selected)return;
 const {kind,name}=selected,r=lookup(kind,name);
 $('detail-name').textContent=name;
 $('detail-state').textContent=T('وضعیت اجرا: ','Runtime: ')+(window.hpLang==='en'?(r?.state||'unknown'):(labelState[r?.state]||r?.state||'نامشخص'))+' ('+(r?.state||'unknown')+')';
 $('detail-health').textContent=kind==='docker'?T('سلامت Docker: ','Docker health: ')+(r?.health==='not_reported'?'Healthcheck گزارش نشده':r?.health||'نامشخص')+' | '+(r?.status||''):T('وضعیت systemd: ','systemd state: ')+(r?.substate||'نامشخص');
 $('detail-project').textContent=kind==='docker'?T('پروژه Compose: ','Compose project: ')+(r?.project||'—')+T(' | سرویس: ',' | service: ')+(r?.service||'—'):T('محدوده: ','Scope: ')+(r?.scope||'—');
 $('detail-time').textContent=fresh()?'نمونه: '+new Date(data.collected_at).toLocaleString('fa-IR'):'اطلاعات قدیمی یا ناموجود؛ وضعیت قطعی نیست.';
}
function inventory(){
 const rows=fresh()?[...(Array.isArray(data.docker)?data.docker:[]).map(r=>({...r,kind:'docker'})),...(Array.isArray(data.host)?data.host:[]).map(r=>({...r,kind:'host'}))]:[];
 const q=$('unmapped-search').value.toLowerCase(), filtered=rows.filter(r=>r.name.toLowerCase().includes(q));
 $('inventory-count').textContent=rows.length;
 const k=JSON.stringify(filtered)+':'+mapped.size;if(k===tableKey)return;tableKey=k;
 const fragment=document.createDocumentFragment();
 for(const r of filtered){
  const tr=document.createElement('tr');
  for(const [i,t] of [r.name,r.state,r.kind==='docker'?r.health:r.substate,r.project||r.scope||'—',mapped.has(key(r.kind,r.name))?'Yes':'No'].entries()){
   const td=document.createElement('td');td.textContent=t||'—';
   if(i===1)td.style.color=colors[effective(r.kind,r)]||colors.unknown;
   tr.appendChild(td)
  }
  tr.addEventListener('click',()=>showDetail(r.kind,r.name));fragment.appendChild(tr)
 }
 $('inventory-body').replaceChildren(fragment);
}
function paintLinks(){
 if(!svg)return;
 for(const link of (data?.connections||[]).map(l=>fresh()?l:{...l,state:'unknown',traffic_observed:false})){
  for(const id of link.svg_ids||[]){
   const node=svg.getElementById(id);if(!node)continue;
   const cache=link.state+':'+link.traffic_observed;if(node.dataset.hpLinkState===cache)continue;node.dataset.hpLinkState=cache;
   const good=['reachable','connected'].includes(link.state);
   node.setAttribute('stroke',good?'#168044':link.state==='unreachable'?'#bd3434':'#8496ac');
   node.setAttribute('stroke-width',good?'6':'4');
   node.setAttribute('stroke-dasharray',good?'14 10':'6 10');
   node.classList.toggle('hp-flow',link.traffic_observed===true);
   node.style.cursor='pointer';
   let title=node.querySelector('title');if(!title){title=document.createElementNS(NS,'title');node.appendChild(title)}
   title.textContent=link.name+' · '+link.state+' · '+(link.traffic_observed?'TCP bytes increased':'No sampled traffic increase');
   node.onclick=e=>{e.stopPropagation();$('detail').classList.add('open');selected=null;$('detail-name').textContent=link.name;$('detail-state').textContent='Link: '+link.state;$('detail-health').textContent=link.source+' → '+link.target;$('detail-project').textContent=link.evidence||'';$('detail-time').textContent=link.traffic_observed?'افزایش واقعی بایت‌های TCP مشاهده شد':'جریان فعال داده در نمونه اثبات نشده است';};
  }
 }
}
function render(){paint();paintLinks();updateSummary();detail();inventory();document.dispatchEvent(new CustomEvent('hoopaad:status',{detail:data}))}
async function poll(){
 if(inFlight)return;inFlight=true;
 try{
  const r=await fetch('/rnd/api/status',{cache:'no-store',credentials:'same-origin'});
  if(r.status===401){location.replace('/rnd/');return}
  if(!r.ok)throw Error('API error');
  data=await r.json();window.hoopaadLatestStatus=data;render();
 }catch(e){if(!fresh())render();$('fresh').textContent='ارتباط با API برقرار نیست؛ آخرین نمونه معتبر تا ۳۵ ثانیه';}
 finally{inFlight=false}
}
const viewport=$('viewport'),canvas=$('canvas');
let baseW=0,baseH=0,tx=0,ty=0,frame=0,layoutW=0,layoutH=0;
function clampCamera(){
 const w=viewport.clientWidth,h=viewport.clientHeight,sw=baseW*zoom,sh=baseH*zoom;
 tx=sw<=w?(w-sw)/2:Math.min(0,Math.max(w-sw,tx));
 ty=sh<=h?(h-sh)/2:Math.min(0,Math.max(h-sh,ty));
}
function drawCamera(){
 if(frame)return;frame=requestAnimationFrame(()=>{frame=0;canvas.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+zoom+')'});
}
function layout(reset=false){
 if(!svg||!viewport.clientWidth||!viewport.clientHeight)return;
 const w=viewport.clientWidth,h=viewport.clientHeight,vb=svg.viewBox.baseVal;
 if(!vb.width||!vb.height)return;
 const cx=baseW?(layoutW/2-tx)/(baseW*zoom):.5,cy=baseH?(layoutH/2-ty)/(baseH*zoom):.5;
 const fit=Math.min(w/vb.width,h/vb.height);baseW=vb.width*fit;baseH=vb.height*fit;
 canvas.style.width=baseW+'px';canvas.style.height=baseH+'px';
 if(reset)zoom=1;
 tx=w/2-(reset?.5:cx)*baseW*zoom;ty=h/2-(reset?.5:cy)*baseH*zoom;
 layoutW=w;layoutH=h;clampCamera();drawCamera();
}
function setZoom(z,anchor){
 const old=zoom;zoom=Math.min(12,Math.max(1,z));
 const x=anchor?.x??viewport.clientWidth/2,y=anchor?.y??viewport.clientHeight/2;
 tx=x-(x-tx)*zoom/old;ty=y-(y-ty)*zoom/old;clampCamera();drawCamera();
}
const fingers=new Map();let moved=false,suppressClickUntil=0,gesture=null;
function resetGesture(){
 const pts=[...fingers.values()];if(!pts.length){gesture=null;return}
 const a=pts[0],b=pts[1];gesture={x:b?(a.x+b.x)/2:a.x,y:b?(a.y+b.y)/2:a.y,dist:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0,tx,ty,zoom};
}
viewport.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return;
 if(fingers.size>=2)return;
 if(!fingers.size)moved=false;
 const box=viewport.getBoundingClientRect();fingers.set(e.pointerId,{x:e.clientX-box.left,y:e.clientY-box.top});
 resetGesture();
});
viewport.addEventListener('pointermove',e=>{
 if(!fingers.has(e.pointerId)||!gesture)return;
 const box=viewport.getBoundingClientRect();fingers.set(e.pointerId,{x:e.clientX-box.left,y:e.clientY-box.top});
 const [a,b]=[...fingers.values()],x=b?(a.x+b.x)/2:a.x,y=b?(a.y+b.y)/2:a.y;
 const dist=b?Math.hypot(a.x-b.x,a.y-b.y):0;
 if(!moved&&Math.hypot(x-gesture.x,y-gesture.y)<3&&(!b||Math.abs(dist-gesture.dist)<3))return;
 moved=true;viewport.classList.add('is-moving');for(const id of fingers.keys())try{if(!viewport.hasPointerCapture(id))viewport.setPointerCapture(id)}catch{}
 zoom=b?Math.min(12,Math.max(1,gesture.zoom*dist/gesture.dist)):gesture.zoom;
 tx=x-(gesture.x-gesture.tx)*zoom/gesture.zoom;ty=y-(gesture.y-gesture.ty)*zoom/gesture.zoom;
 clampCamera();drawCamera();e.preventDefault();
},{passive:false});
function endPointer(e){
 if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);
 if(moved)suppressClickUntil=Date.now()+350;
 if(!fingers.size)viewport.classList.remove('is-moving');resetGesture();
}
window.addEventListener('pointerup',endPointer);window.addEventListener('pointercancel',endPointer);viewport.addEventListener('lostpointercapture',endPointer);
viewport.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.stopImmediatePropagation();e.preventDefault()}},true);
viewport.addEventListener('wheel',e=>{e.preventDefault();const b=viewport.getBoundingClientRect();if(e.ctrlKey||e.metaKey)setZoom(zoom*Math.exp(-e.deltaY*.004),{x:e.clientX-b.left,y:e.clientY-b.top});else{tx-=e.deltaX;ty-=e.deltaY;clampCamera();drawCamera()}},{passive:false});
new ResizeObserver(()=>{if(!fingers.size&&(viewport.clientWidth!==layoutW||viewport.clientHeight!==layoutH))layout()}).observe(viewport);
$('fit').onclick=()=>layout(true);
$('plus').onclick=()=>setZoom(zoom*1.35);$('minus').onclick=()=>setZoom(zoom/1.35);
$('close').onclick=()=>{$('detail').classList.remove('open');selected=null};
$('unmapped-search').oninput=inventory;
$('full').onclick=async()=>{document.body.classList.toggle('full-view');try{if(!document.fullscreenElement&&document.body.classList.contains('full-view')&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.fullscreenElement)await document.exitFullscreen()}catch(e){}};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('full-view')});
async function init(){
 poll();setInterval(poll,5000);setInterval(()=>{if(!fresh())render()},5000);
 const bindingsRequest=fetch('/rnd/api/bindings',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 try{
  const r=await fetch('/rnd/architecture.svg',{credentials:'same-origin',cache:'no-store'});
  if(r.status===401){location.replace('/rnd/');return}if(!r.ok)throw Error('SVG unavailable');
  const xml=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
  if(xml.querySelector('parsererror')||xml.documentElement.localName!=='svg')throw Error('Invalid SVG');
  svg=document.importNode(xml.documentElement,true);$('canvas').replaceChildren(svg);
  const vb=svg.viewBox.baseVal;const bg=Array.from(svg.children).find(n=>n.localName==='rect'&&+n.getAttribute('width')===vb.width&&+n.getAttribute('height')===vb.height);
  if(bg){const defs=svg.querySelector('defs')||svg.insertBefore(document.createElementNS(NS,'defs'),svg.firstChild);const pattern=document.createElementNS(NS,'pattern');pattern.id='hp-dot-grid';pattern.setAttribute('width','30');pattern.setAttribute('height','30');pattern.setAttribute('patternUnits','userSpaceOnUse');const white=document.createElementNS(NS,'rect');white.setAttribute('width','30');white.setAttribute('height','30');white.setAttribute('fill','white');pattern.appendChild(white);const dot=document.createElementNS(NS,'circle');dot.setAttribute('cx','2');dot.setAttribute('cy','2');dot.setAttribute('r','1.5');dot.setAttribute('fill','#cbd5e1');pattern.appendChild(dot);defs.appendChild(pattern);bg.setAttribute('fill','url(#hp-dot-grid)');}

  for(const n of svg.querySelectorAll('[fill],[stroke]'))for(const k of ['fill','stroke']){const v=n.getAttribute(k);if(v&&/^#[a-f0-9]{3}([a-f0-9]{3})?$/i.test(v))n.setAttribute('data-hp-'+k,v)}
  for(const t of svg.querySelectorAll('g > title')){
   const g=t.parentElement;bind(t.textContent.trim(),'docker',g.querySelector('rect'),null,[g]);
  }
  const config=await bindingsRequest;
  if(!config)throw Error('Bindings unavailable');
  for(const id of config.named_docker||[])labelBinding(id,'docker');
  for(const [id,name] of Object.entries(config.named_host||{}))labelBinding(id,'host',name);
  layout(true);applyMapTheme();render();
 }catch(e){$('fresh').textContent='خطا در دریافت نقشه: '+e.message;}
}
function applyMapTheme(){
 if(!svg)return;
 const dark=document.documentElement.dataset.theme==='dark';
 for(const n of svg.querySelectorAll('[data-hp-fill],[data-hp-stroke]')){
  for(const attr of ['fill','stroke']){
   const orig=n.getAttribute('data-hp-'+attr);if(!orig)continue;
   const code=orig.replace('#','');const rgb=code.length===3?code.split('').map(x=>parseInt(x+x,16)):code.match(/.{2}/g)?.map(x=>parseInt(x,16));
   if(!rgb||rgb.length!==3||rgb.some(x=>!Number.isFinite(x)))continue;
   const max=Math.max(...rgb),min=Math.min(...rgb);
   let val=orig;
   if(dark&&max-min<40){if(min>220)val=attr==='fill'?'#192432':'#46566a';else if(max<100)val='#e2e8f0';else if(max-min<20)val='#9caebf'}
   n.setAttribute(attr,val);
  }
 }
 const pattern=svg.getElementById('hp-dot-grid');if(pattern){pattern.querySelector('rect')?.setAttribute('fill',dark?'#141d29':'#ffffff');pattern.querySelector('circle')?.setAttribute('fill',dark?'#334256':'#cbd5e1')}
 for(const b of bindings)b.lastState=null;paint();paintLinks();
}
window.hoopaadTheme=applyMapTheme;window.hoopaadRefresh=()=>{updateSummary();detail()};
window.hoopaadSearch={find:q=>{q=q.toLowerCase();const rows=fresh()?[...(data.docker||[]).map(r=>({...r,kind:'docker'})),...(data.host||[]).map(r=>({...r,kind:'host'}))]:[];return rows.filter(r=>r.name.toLowerCase().includes(q)).slice(0,50).map(r=>({...r,mapped:mapped.has(key(r.kind,r.name))}))},focus:(kind,name)=>{const b=bindings.find(b=>b.kind===kind&&b.name===name);if(b){const box=b.rect.getBoundingClientRect(),v=viewport.getBoundingClientRect(),cx=(box.left+box.width/2-v.left-tx)/zoom,cy=(box.top+box.height/2-v.top-ty)/zoom;zoom=Math.max(zoom,4);tx=v.width/2-cx*zoom;ty=v.height/2-cy*zoom;clampCamera();drawCamera();b.rect.classList.add('hp-focus');setTimeout(()=>b.rect.classList.remove('hp-focus'),3000)}showDetail(kind,name)}};
window.hoopaadView={get:()=>({zoom,search:$('unmapped-search').value,scroll_x:Math.max(0,-tx),scroll_y:Math.max(0,-ty)}),apply:v=>{zoom=Math.min(12,Math.max(1,Number(v.zoom)||1));tx=-Math.max(0,Number(v.scroll_x)||0);ty=-Math.max(0,Number(v.scroll_y)||0);$('unmapped-search').value=v.search||'';inventory();clampCamera();drawCamera()}};
init();
