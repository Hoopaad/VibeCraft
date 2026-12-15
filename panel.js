'use strict';
(()=>{
const el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(parent)parent.append(n);return n};
const root=document.getElementById('workspace-panel'), controls=el('div',undefined,root);
controls.className='controls';
let mode='architecture', latest=null, update=null;
const map=document.getElementById('viewport');
const inventory=document.querySelector('details.inventory');
const message=el('span','',controls);
const status=el('span','در حال بررسی نسخه…',controls);
const btn=(label,fn,parent=controls)=>{const b=el('button',label,parent);b.type='button';b.onclick=async()=>{try{await fn();}catch(e){message.textContent=e.message;}};return b};
const get=async path=>{const r=await fetch('/rnd/api/'+path,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const post=async(path,payload)=>{const csrf=document.querySelector('form[action="/rnd/logout"] input[name="csrf"]')?.value;if(!csrf)throw Error('CSRF token missing');const r=await fetch('/rnd/api/'+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf,payload:JSON.stringify(payload)})});if(!r.ok)throw Error(await r.text());return r.json()};
const decisions=el('span',undefined,controls);decisions.className='controls';
const showUpdate=async()=>{update=await get('update');decisions.replaceChildren();if(!update.enabled){status.textContent='مدیریت نسخه تنظیم نشده';return}
status.textContent='نسخه اجرایی: '+(update.running_revision||'نامشخص').slice(0,8)+' | دریافتی: '+(update.available_revision||'نامشخص').slice(0,8)+' | '+(update.state||'')+(update.error?' | '+update.error:'');
const decide=async(a,r)=>{if((a==='accept'||a==='rollback')&&!confirm('استقرار نسخه '+r.slice(0,8)+'؟'))return;await post('update',{action:a,revision:r});message.textContent='درخواست ثبت شد؛ نتیجه پس از اجرای مدیر استقرار نمایش داده می‌شود.'};
if(update.available_revision&&update.available_revision!==update.running_revision&&!['deploying','pending_accept'].includes(update.state)){
btn('پذیرش',()=>decide('accept',update.available_revision),decisions);btn('بعداً',()=>decide('defer',update.available_revision),decisions);btn('رد نسخه',()=>decide('reject',update.available_revision),decisions);}
if(update.previous_revision)btn('بازگشت',()=>decide('rollback',update.previous_revision),decisions)};
const auto=el('div',undefined,root);auto.hidden=true;
const selectMode=m=>{mode=m;map.hidden=m==='inventory';auto.hidden=m!=='inventory';if(m==='inventory'){inventory.open=true;renderAuto()}};
btn('نقشه معماری',()=>selectMode('architecture'));btn('نمای خودکار',()=>selectMode('inventory'));
const name=el('input',undefined,controls);name.placeholder='نام نما';name.maxLength=80;
const views=el('select',undefined,controls);
const refreshViews=async()=>{const v=await get('views');views.replaceChildren();el('option','نماهای ذخیره‌شده',views).value='';for(const item of v){const o=el('option',item.name,views);o.value=JSON.stringify(item)}};
btn('ذخیره نما',async()=>{await post('views',{name:name.value,mode,...window.hoopaadView.get()});await refreshViews();message.textContent='نما ذخیره شد.'});
btn('بازیابی',()=>{if(!views.value)return;const v=JSON.parse(views.value);selectMode(v.mode);window.hoopaadView.apply(v);name.value=v.name;});
const download=(file,content,type)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
btn('خروجی Setup',()=>download('hoopaad-view.json',JSON.stringify({name:name.value||'Current',mode,...window.hoopaadView.get(),schema:1},null,2),'application/json'));
const file=el('input',undefined,controls);file.type='file';file.accept='application/json,.json';file.hidden=true;file.onchange=async()=>{try{const obj=JSON.parse(await file.files[0].text());await post('views',obj);await refreshViews();selectMode(obj.mode);window.hoopaadView.apply(obj);name.value=obj.name;message.textContent='نما بازیابی شد.'}catch(e){message.textContent=e.message}file.value=''};
btn('ورود Setup',()=>file.click());
btn('تصویر SVG',()=>{const s=map.querySelector('svg');if(!s)throw Error('نقشه در دسترس نیست');download('architecture-snapshot.svg',new XMLSerializer().serializeToString(s),'image/svg+xml')});
const diagnostics=el('details',undefined,root);el('summary','منابع، ارتباطات و منشأ سورس',diagnostics);
const metrics=el('div',undefined,diagnostics), links=el('div',undefined,diagnostics), repos=el('div',undefined,diagnostics);
const format=n=>Number.isFinite(n)?(n>=1e12?(n/1e12).toFixed(2)+' TB':(n/1e9).toFixed(2)+' GB'):'—';
function renderAuto(){auto.replaceChildren();if(!latest){el('p','داده تازه موجود نیست.',auto);return}const groups=[['Docker',latest.docker],['systemd',latest.host]];for(const [title,rows] of groups){el('h3',title,auto);if(!Array.isArray(rows)){el('p','نامشخص',auto);continue}const box=el('div',undefined,auto);box.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:7px;direction:ltr';for(const r of rows.filter(r=>['running','active'].includes(r.state))){const card=el('div',undefined,box);card.style.cssText='border:1px solid #d5dce5;border-radius:7px;padding:8px;overflow-wrap:anywhere';el('b',r.name,card);el('div',r.state+' · '+(r.health||r.substate||''),card)}}}
function meter(label,used,total){const div=el('div',undefined,metrics);el('span',label+' '+(Number.isFinite(used)?format(used)+' / '+format(total):'—'),div);if(total>0&&Number.isFinite(used)){const p=el('progress',undefined,div);p.max=total;p.value=used;p.style.marginInline='8px';el('span',(100*used/total).toFixed(1)+'%',div)}}
document.addEventListener('hoopaad:status',e=>{latest=e.detail;if(mode==='inventory')renderAuto();if(!diagnostics.open)return;drawDiagnostics()});
function drawDiagnostics(){metrics.replaceChildren();links.replaceChildren();repos.replaceChildren();const r=latest?.resources;if(!r){el('p','داده تازه موجود نیست.',metrics);return}const cpu=el('div','CPU: '+(r.cpu_percent??'—')+(r.cpu_percent==null?'':'%'),metrics);if(r.cpu_percent!=null){const p=el('progress',undefined,cpu);p.max=100;p.value=r.cpu_percent}
for(const k of ['ram','swap'])if(r[k])meter(k.toUpperCase(),r[k].used,r[k].total);
for(const s of r.storage||[])meter(s.path,s.used,s.total);
el('h4','آزمون ارتباط (از میزبان؛ نه الزاماً از داخل کانتینر)',links);
for(const l of latest.connections||[])el('div',l.name+' · '+l.source+' → '+l.target+' · '+l.state,links);
if(!latest.connections?.length)el('p','ارتباطی برای آزمون تعریف نشده است.',links);
el('h4','مخازن محلی مشاهده‌شده',repos);for(const r of latest.provenance||[])el('div',r.name+' · '+(r.revision||'نامشخص')+' · '+(r.origin||'نامشخص'),repos)}
diagnostics.ontoggle=()=>{if(diagnostics.open)drawDiagnostics()};
showUpdate().catch(e=>status.textContent=e.message);setInterval(()=>showUpdate().catch(e=>status.textContent='بررسی نسخه ناموفق'),10000);refreshViews().catch(e=>message.textContent=e.message);
})();
