'use strict';
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
const colors={running:'#168044',exited:'#8a94a3',dead:'#bd3434',created:'#c7870e',paused:'#c7870e',restarting:'#c7870e',removing:'#c7870e',unknown:'#8a94a3',unhealthy:'#bd3434',starting:'#c7870e',active:'#346d9b',inactive:'#8a94a3',failed:'#bd3434',activating:'#c7870e',deactivating:'#c7870e'};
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
  b.dot.setAttribute('fill',b.kind==='host'||state==='unknown'?'white':color);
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
 $('detail-state').textContent='وضعیت اجرا: '+(labelState[r?.state]||r?.state||'نامشخص')+' ('+(r?.state||'unknown')+')';
 $('detail-health').textContent=kind==='docker'?'سلامت Docker: '+(r?.health==='not_reported'?'Healthcheck گزارش نشده':r?.health||'نامشخص')+' | '+(r?.status||''):'وضعیت systemd: '+(r?.substate||'نامشخص');
 $('detail-project').textContent=kind==='docker'?'پروژه Compose: '+(r?.project||'—')+' | سرویس: '+(r?.service||'—'):'محدوده: '+(r?.scope||'—');
 $('detail-time').textContent=fresh()?'نمونه: '+new Date(data.collected_at).toLocaleString('fa-IR'):'اطلاعات قدیمی یا ناموجود؛ وضعیت قطعی نیست.';
}
function inventory(){
 const rows=fresh()?[...(Array.isArray(data.docker)?data.docker:[]).map(r=>({...r,kind:'docker'})),...(Array.isArray(data.host)?data.host:[]).map(r=>({...r,kind:'host'}))]:[];
 const q=$('unmapped-search').value.toLowerCase(), filtered=rows.filter(r=>r.name.toLowerCase().includes(q));
 $('inventory-count').textContent=rows.length;
 const k=JSON.stringify(filtered);if(k===tableKey)return;tableKey=k;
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
function render(){paint();updateSummary();detail();inventory();document.dispatchEvent(new CustomEvent('hoopaad:status',{detail:fresh()?data:null}))}
async function poll(){
 if(inFlight)return;inFlight=true;
 try{
  const r=await fetch('/rnd/api/status',{cache:'no-store',credentials:'same-origin'});
  if(r.status===401){location.replace('/rnd/');return}
  if(!r.ok)throw Error('API error');
  data=await r.json();render();
 }catch(e){if(!fresh())render();$('fresh').textContent='ارتباط با API برقرار نیست؛ آخرین نمونه معتبر تا ۳۵ ثانیه';}
 finally{inFlight=false}
}
function setZoom(z){zoom=Math.min(8,Math.max(1,z));$('canvas').style.width=(zoom*100)+'%'}
$('fit').onclick=()=>{setZoom(1);$('viewport').scrollLeft=0};
$('plus').onclick=()=>setZoom(zoom*1.35);$('minus').onclick=()=>setZoom(zoom/1.35);
$('close').onclick=()=>{$('detail').classList.remove('open');selected=null};
$('unmapped-search').oninput=inventory;
$('full').onclick=async()=>{document.body.classList.toggle('full-view');try{if(!document.fullscreenElement&&document.body.classList.contains('full-view')&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.fullscreenElement)await document.exitFullscreen()}catch(e){}};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('full-view')});
async function init(){
 try{
  const r=await fetch('/rnd/architecture.svg',{credentials:'same-origin',cache:'no-store'});
  if(r.status===401){location.replace('/rnd/');return}if(!r.ok)throw Error('SVG unavailable');
  const xml=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
  if(xml.querySelector('parsererror')||xml.documentElement.localName!=='svg')throw Error('Invalid SVG');
  svg=document.importNode(xml.documentElement,true);$('canvas').replaceChildren(svg);
  for(const t of svg.querySelectorAll('g > title')){
   const g=t.parentElement;bind(t.textContent.trim(),'docker',g.querySelector('rect'),null,[g]);
  }
  const configResponse=await fetch('/rnd/api/bindings',{credentials:'same-origin',cache:'no-store'});
  if(!configResponse.ok)throw Error('Bindings unavailable');
  const config=await configResponse.json();
  for(const id of config.named_docker||[])labelBinding(id,'docker');
  for(const [id,name] of Object.entries(config.named_host||{}))labelBinding(id,'host',name);
  render();await poll();setInterval(poll,10000);setInterval(()=>{if(!fresh())render()},5000);
 }catch(e){$('fresh').textContent='خطا در دریافت نقشه: '+e.message;}
}
window.hoopaadView={get:()=>({zoom,search:$('unmapped-search').value,scroll_x:$('viewport').scrollLeft,scroll_y:window.scrollY}),apply:v=>{setZoom(v.zoom||1);$('unmapped-search').value=v.search||'';inventory();$('viewport').scrollLeft=v.scroll_x||0;window.scrollTo(0,v.scroll_y||0)}};
init();