'use strict';
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(parent)parent.append(n);return n};
const root=$('workspace-panel'),dashboard=$('dashboard'),map=$('viewport'),inventory=document.querySelector('details.inventory'),summary=$('live-summary');
const ns='http://www.w3.org/2000/svg';
const svg=(tag,attrs,parent)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(parent)parent.append(n);return n};
let lang='fa',theme='light',mode='',latest=window.hoopaadLatestStatus||null,update=null,selectedResource=null;
try{lang=localStorage.getItem('hoopaad-language')==='en'?'en':'fa';theme=localStorage.getItem('hoopaad-theme')==='dark'?'dark':'light'}catch{}
const T=(fa,en)=>lang==='en'?en:fa;
window.hpT=T;window.hpLang=lang;
const label=(n,fa,en)=>{n.dataset.fa=fa;n.dataset.en=en;n.textContent=T(fa,en);return n};
const btn=(fa,en,fn,parent)=>{const b=label(el('button',undefined,parent),fa,en);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){message.textContent=e.message}};return b};
const heading=el('div',undefined,root);heading.className='hp-title';
const title=el('span','',heading);btn('بستن','Close',()=>open(''),heading);
const nav=el('nav',undefined,root);nav.className='hp-tabs';
const message=el('div','',root);message.className='hp-message';message.setAttribute('role','status');
const panels={};for(const k of ['search','resources','inventory','git','setup']){panels[k]=el('section',undefined,root);panels[k].className='hp-panel';panels[k].hidden=true}
const metrics=el('div',undefined,panels.resources);metrics.className='hp-gauges';
const resourceTime=el('div','',panels.resources);resourceTime.className='hp-muted';
const breakdown=el('div',undefined,panels.resources);breakdown.className='hp-breakdown';breakdown.hidden=true;
const back=btn('همه منابع','All resources',()=>open('resources'),breakdown);back.className='hp-back';
const resourceHeading=el('h3','',breakdown);
const resourceNote=el('p','',breakdown);resourceNote.className='hp-muted';
const usageGroups=el('div',undefined,breakdown);
const resourceItems=new Map();
let displayedResource=null;
const version=el('div','',panels.git);version.className='hp-version';
const decisions=el('div',undefined,panels.git);decisions.className='hp-actions';
const links=el('div',undefined,panels.git),repos=el('div',undefined,panels.git);
const names={menu:['منو','Menu'],search:['جست‌وجو','Search'],resources:['منابع','Resources'],inventory:['سرویس‌ها','Services'],git:['نسخه و Git','Version & Git'],setup:['نماها','Views']};
function open(m,resource=null){
 selectedResource=m==='resources'?resource:null;mode=m;root.hidden=!m;nav.hidden=m!=='menu';message.textContent='';
 for(const [k,p] of Object.entries(panels))p.hidden=k!==m;
 $('search-toggle').setAttribute('aria-expanded',String(m==='search'));$('menu-toggle').setAttribute('aria-expanded',String(!!m&&m!=='search'));
 title.textContent=m?T(...names[m]):'';
 if(m==='search'){search.focus();searchMap()}
 if(m==='resources')drawResources();
 if(m==='git')drawGit();
 if(m==='inventory'){inventory.open=true;renderAuto()}
}
for(const k of ['resources','inventory','git','setup'])btn(...names[k],()=>open(k),nav);
btn('نقشه','Map',()=>open(''),nav);
$('search-toggle').onclick=()=>open(mode==='search'?'':'search');
$('menu-toggle').onclick=()=>open(mode==='menu'?'':'menu');
document.addEventListener('keydown',e=>{if(e.key==='Escape')open('')});
document.addEventListener('pointerdown',e=>{if(mode&&!root.contains(e.target)&&!e.target.closest('.toolbar'))open('')});
const get=async path=>{const r=await fetch('/rnd/api/'+path,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const post=async(path,payload)=>{const csrf=document.querySelector('form[action="/rnd/logout"] input[name="csrf"]')?.value;if(!csrf)throw Error('CSRF token missing');const r=await fetch('/rnd/api/'+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf,payload:JSON.stringify(payload)})});if(!r.ok)throw Error(await r.text());return r.json()};
const searchbox=el('div',undefined,panels.search);searchbox.className='hp-search';
const search=el('input',undefined,searchbox);search.type='search';search.placeholder=T('نام سرویس یا کانتینر','Search services / containers');search.setAttribute('aria-label','Search services');
const results=el('div',undefined,panels.search);results.className='hp-results';
function searchMap(){results.replaceChildren();if(!search.value.trim())return;const rows=window.hoopaadSearch?.find(search.value)||[];for(const r of rows){const t=r.name+' · '+r.state+(r.mapped?'':T(' · خارج نقشه',' · not mapped'));const b=el('button',t,results);b.onclick=()=>{open('');window.hoopaadSearch.focus(r.kind,r.name);search.value=''}}if(!rows.length)el('p',T('نتیجه‌ای نیست','No results'),results)}
search.oninput=searchMap;
const format=n=>Number.isFinite(n)?(n>=1e12?(n/1e12).toFixed(2)+' TB':(n/1e9).toFixed(2)+' GB'):'—';
const resourceCards=new Map();
function makeGauge(parent,key){
 const card=el('article',undefined,parent);card.className='hp-gauge';const name=el('h3','',card);
 const s=svg('svg',{viewBox:'0 0 160 110',role:'img'},card);
 const path='M15 76 A65 65 0 0 1 145 76';
 svg('path',{d:path,fill:'none',stroke:'var(--track)','stroke-width':9,'stroke-linecap':'round'},s);
 const arc=svg('path',{d:path,fill:'none','stroke-width':9,'stroke-linecap':'round',pathLength:100,'stroke-dasharray':'0 100'},s);
 const needle=svg('line',{x1:80,y1:76,x2:29,y2:76,stroke:'var(--ink)','stroke-width':2.8,'stroke-linecap':'round'},s);
 const hub=svg('circle',{cx:80,cy:76,r:3.5,fill:'var(--ink)'},s);
 const value=svg('text',{x:80,y:103,'text-anchor':'middle','font-size':24,'font-weight':700,fill:'var(--ink)'},s);
 const description=el('p','',card);
 card.tabIndex=0;card.setAttribute('role','button');card.onclick=()=>open('resources',key);
 card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open('resources',key)}}
 return {card,name,s,arc,needle,hub,value,description};
}
function setGauge(g,m){
 const p=Number.isFinite(m.pct)?Math.max(0,Math.min(100,m.pct)):null;
 g.name.textContent=m.label;g.value.textContent=p===null?'—':p.toFixed(1)+'%';
 g.s.setAttribute('aria-label',m.label+' '+g.value.textContent);
 g.card.title=m.label+' · '+g.value.textContent+' · '+m.desc;
 g.description.textContent=m.desc;
 for(const n of [g.arc,g.needle,g.hub])n.style.display=p===null?'none':'';
 if(p!==null){
  g.arc.setAttribute('stroke',p>=85?'#ce4c4c':p>=65?'#c79332':'#379558');
  g.arc.setAttribute('stroke-dasharray',p+' 100');
  g.needle.setAttribute('x2',80-51*Math.cos(Math.PI*p/100));g.needle.setAttribute('y2',76-51*Math.sin(Math.PI*p/100));
 }
}
let storageKeys=['/'];
function drawResources(){
 const live=latest?.resource_collected_at&&Date.now()-Date.parse(latest.resource_collected_at)<25000;
 const r=live?latest.resources:null,items=[{key:'cpu',label:'CPU',pct:r?.cpu_percent??null,desc:T('مصرف پردازنده','CPU utilization')}];
 for(const k of ['ram','swap']){const m=r?.[k];items.push({key:k,label:k.toUpperCase(),pct:m?.total?100*m.used/m.total:null,desc:m?format(m.used)+' / '+format(m.total):'—'})}
 if(r&&Array.isArray(r.storage))storageKeys=r.storage.map(m=>m.path);
 for(const path of storageKeys){const m=r?.storage?.find(x=>x.path===path);items.push({key:'disk:'+path,label:path==='/'?'/':path.split('/').filter(Boolean).pop(),pct:m?.total?100*m.used/m.total:null,desc:m?.total?format(m.used)+' / '+format(m.total):'—'})}
 dashboard.style.gridTemplateColumns='repeat('+Math.max(1,Math.min(items.length,6))+',minmax(0,1fr))';
 const keep=new Set(items.map(m=>m.key));for(const [k,g] of resourceCards)if(!keep.has(k)){g.top.card.remove();g.large.card.remove();resourceCards.delete(k)}
 resourceItems.clear();for(const m of items)resourceItems.set(m.key,m);
 for(const m of items){let g=resourceCards.get(m.key);if(!g){g={top:makeGauge(dashboard,m.key),large:makeGauge(metrics,m.key)};resourceCards.set(m.key,g)}setGauge(g.top,m);setGauge(g.large,m)}
 resourceTime.textContent=live?T('آخرین نمونه: ','Last sample: ')+new Date(latest.resource_collected_at).toLocaleTimeString(lang==='fa'?'fa-IR':'en-GB'):T('داده تازه در دسترس نیست','No fresh sample');
 if(mode==='resources')drawBreakdown(live);
}
function bytes(n){if(!Number.isFinite(n))return '—';for(const [v,u] of [[1e12,'TB'],[1e9,'GB'],[1e6,'MB'],[1e3,'KB']])if(n>=v)return (n/v).toFixed(n/v>=10?1:2)+' '+u;return Math.round(n)+' B'}
function drawBreakdown(live){
 const k=selectedResource;metrics.hidden=!!k;breakdown.hidden=!k;
 if(!k){displayedResource=null;return}
 const m=resourceItems.get(k);resourceHeading.textContent=(m?.label||k)+' · '+T('مصرف سرویس‌ها','Service usage');
 const disk=k.startsWith('disk:'),path=disk?k.slice(5):'',prop={cpu:'cpu_percent',ram:'ram_bytes',swap:'swap_bytes'}[k];
 const fmt=n=>k==='cpu'?n.toFixed(2)+'%':bytes(n)+(disk?'/s':'');
 const rows=(live?latest.resource_usage||[]:[]).map(r=>{const io=disk?r.disk_io?.[path]:null;return {...r,io,value:disk?(io?io.read_bps+io.write_bps:null):r[prop]}}).filter(r=>Number.isFinite(r.value));
 resourceNote.textContent=disk?T('فعالیت خواندن و نوشتن روی دستگاه ذخیره‌سازی؛ این عدد فضای اشغال‌شدهٔ سرویس نیست.','Read/write activity on the backing device; not storage occupied by each service.'):k==='cpu'?T('درصد از ظرفیت کل پردازنده‌های سرور.','Percentage of total host CPU capacity.'):k==='ram'?T('حافظهٔ منتسب به سرویس (بدون کش غیرفعال). جمع ردیف‌ها الزاماً برابر مصرف کل میزبان نیست.','Service working memory (excluding inactive file cache). Rows need not equal host usage.'):T('سواپ منتسب به سرویس؛ بخش تفکیک‌ناپذیر میزبان در جمع نیست.','Service-attributed swap; unattributed host usage is excluded.');
 const expanded=new Set(displayedResource===k?[...usageGroups.querySelectorAll('details[open]')].map(e=>e.dataset.group):[]);
 const first=displayedResource!==k;displayedResource=k;usageGroups.replaceChildren();
 if(!rows.length){el('p',T('دادهٔ قابل انتساب هنوز دریافت نشده است.','No attributable measurements yet.'),usageGroups);return}
 const groups=new Map();
 for(const r of rows){const key=r.kind+':'+r.group;let g=groups.get(key);if(!g){g={key,label:r.group,total:0,rows:[]};groups.set(key,g)}g.total+=r.value;g.rows.push(r)}
 const ordered=[...groups.values()].sort((a,b)=>b.total-a.total),total=ordered.reduce((n,g)=>n+g.total,0);
 const totalLine=el('div',undefined,usageGroups);totalLine.className='hp-usage-total';el('span',T('مصرف قابل انتساب','Attributed usage'),totalLine);el('strong',fmt(total),totalLine);
 const max=Math.max(1,...rows.map(r=>r.value));
 for(const [i,g] of ordered.entries()){
  const d=el('details',undefined,usageGroups);d.className='hp-usage-group';d.dataset.group=g.key;d.open=first?i===0:expanded.has(g.key);
  const sum=el('summary',undefined,d);el('b',g.label,sum);el('span',fmt(g.total),sum);
  for(const r of g.rows.sort((a,b)=>b.value-a.value)){
   const row=el('div',undefined,d);row.className='hp-usage-row';const line=el('div',undefined,row);line.className='hp-usage-line';el('span',r.name,line);el('strong',fmt(r.value),line);
   const track=el('div',undefined,row);track.className='hp-usage-track';const fill=el('div',undefined,track);fill.style.width=Math.max(0,Math.min(100,100*r.value/max))+'%';
   if(disk&&r.io)el('small',T('خواندن ','Read ')+bytes(r.io.read_bps)+'/s · '+T('نوشتن ','Write ')+bytes(r.io.write_bps)+'/s',row);
  }
 }
}
const short=x=>x?x.slice(0,8):'—';
const showUpdate=async()=>{update=await get('update');$('update-signal').hidden=!(update.available_revision&&update.available_revision!==update.running_revision);if(mode==='git')drawGit()};
function drawGit(){
 version.replaceChildren();decisions.replaceChildren();links.replaceChildren();repos.replaceChildren();
 for(const [fa,en,v] of [['نسخه اجرایی','Installed',update?.running_revision],['کلون محلی','Local clone',update?.local_revision||update?.available_revision],['آخرین نسخه دریافت‌شده','Upstream fetched',update?.available_revision]]){const row=el('div',undefined,version);el('strong',T(fa,en)+'  ',row);el('span',short(v),row)}
 if(update?.source_url){try{const u=new URL(update.source_url);if(u.protocol==='https:'){const a=el('a',u.hostname+u.pathname,version);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}}
 if(update?.dirty)el('p',T('پیش‌نمایش آزمایشی R&D','R&D preview · local changes'),version);
 if(update?.last_sync)el('p',T('آخرین دریافت: ','Last fetch: ')+new Date(update.last_sync*1000).toLocaleString(lang==='fa'?'fa-IR':'en-GB'),version);
 if(update?.state==='error')el('p',update.error||T('خطای استقرار','Deployment error'),version);
 if(update?.state==='deploying')el('p',T('آزمون و استقرار','Testing and deploying'),version);
 btn('بررسی وضعیت','Check status',showUpdate,decisions);
 if(update?.enabled&&update.state!=='deploying'&&update.available_revision&&update.available_revision!==update.running_revision){
 for(const [a,fa,en] of [['accept','پذیرش نسخه','Accept'],['defer','بعداً','Defer'],['reject','رد نسخه','Reject']])btn(fa,en,async()=>{const r=update.available_revision;if(a==='accept'&&!confirm(T('نسخه '+short(r)+' نصب شود؟','Install '+short(r)+'?')))return;await post('update',{action:a,revision:r});message.textContent=T('درخواست ثبت شد','Decision submitted')},decisions)}
 if(update?.enabled&&update.state!=='deploying'&&update.previous_revision)btn('بازگشت','Rollback',async()=>{const r=update.previous_revision;if(!confirm(T('بازگشت به '+short(r)+'؟','Roll back to '+short(r)+'?')))return;await post('update',{action:'rollback',revision:r});message.textContent=T('درخواست ثبت شد','Decision submitted')},decisions);
 el('h3',T('اتصالات','Connections'),links);
 for(const l of latest?.connections||[]){const d=el('div',undefined,links);d.className='hp-item';el('b',l.name,d);el('div',l.state+(l.traffic_observed?' · TCP traffic observed':''),d)}
 el('h3',T('مخازن','Repositories'),repos);for(const r of latest?.provenance||[]){const d=el('div',undefined,repos);d.className='hp-item';el('b',r.name,d);el('div',r.revision||'—',d);el('div',r.origin||'—',d)}
}
panels.inventory.append(summary,inventory);summary.hidden=false;inventory.hidden=false;
function renderAuto(){inventory.open=true}
const actions=el('div',undefined,panels.setup);actions.className='hp-actions';
const name=el('input',undefined,actions);name.placeholder=T('نام نما','View name');name.maxLength=80;
const views=el('select',undefined,actions);const refreshViews=async()=>{const v=await get('views');const old=views.value;views.replaceChildren();el('option',T('نماهای ذخیره‌شده','Saved views'),views).value='';for(const item of v)el('option',item.name,views).value=JSON.stringify(item);if([...views.options].some(o=>o.value===old))views.value=old};
const currentView=()=>({name:name.value,mode:'architecture',...window.hoopaadView.get(),schema:1});
btn('ذخیره نما','Save view',async()=>{await post('views',currentView());await refreshViews();message.textContent=T('نما ذخیره شد','View saved')},actions);
btn('بازیابی','Restore',()=>{if(!views.value)return;const v=JSON.parse(views.value);window.hoopaadView.apply(v);name.value=v.name;open('')},actions);
const download=(file,content,type)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
btn('خروجی JSON','Export JSON',()=>download('hoopaad-view.json',JSON.stringify(currentView(),null,2),'application/json'),actions);
const file=el('input',undefined,actions);file.type='file';file.accept='application/json,.json';file.hidden=true;file.onchange=async()=>{try{const v=JSON.parse(await file.files[0].text());await post('views',v);await refreshViews();window.hoopaadView.apply(v);name.value=v.name;open('')}catch(e){message.textContent=e.message}file.value=''};
btn('ورود JSON','Import JSON',()=>file.click(),actions);
btn('تصویر SVG','Export SVG',()=>{const s=map.querySelector('svg');if(!s)throw Error('Map unavailable');download('architecture-snapshot.svg',new XMLSerializer().serializeToString(s),'image/svg+xml')},actions);
function applyLanguage(){
 window.hpLang=lang;document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';
 document.querySelectorAll('[data-fa][data-en]').forEach(n=>n.textContent=T(n.dataset.fa,n.dataset.en));
 for(const [id,pair] of Object.entries({fit:['نمای کامل','Fit'],minus:['کوچک‌نمایی','Zoom out'],plus:['بزرگ‌نمایی','Zoom in'],full:['تمام‌صفحه','Fullscreen'],'search-toggle':names.search,theme:['شب/روز','Theme'],'menu-toggle':names.menu,logout:['خروج','Sign out']})){const b=$(id);b.title=T(...pair);b.setAttribute('aria-label',b.title)}
 $('language').textContent=lang==='fa'?'EN':'FA';search.placeholder=T('نام سرویس یا کانتینر','Search services / containers');name.placeholder=T('نام نما','View name');
 if(mode)title.textContent=T(...names[mode]);drawResources();if(mode==='git')drawGit();window.hoopaadRefresh?.();refreshViews().catch(()=>{});
}
function applyTheme(){document.documentElement.dataset.theme=theme;$('theme').setAttribute('aria-pressed',String(theme==='dark'));window.hoopaadTheme?.()}
$('language').onclick=()=>{lang=lang==='fa'?'en':'fa';try{localStorage.setItem('hoopaad-language',lang)}catch{}applyLanguage()};
$('theme').onclick=()=>{theme=theme==='light'?'dark':'light';try{localStorage.setItem('hoopaad-theme',theme)}catch{}applyTheme()};
document.addEventListener('hoopaad:status',e=>{latest=e.detail;drawResources();if(mode==='git')drawGit()});
open('');applyTheme();applyLanguage();drawResources();showUpdate().catch(()=>{});setInterval(()=>showUpdate().catch(()=>{}),10000);
})();
