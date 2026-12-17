import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {nodes,byId,edges,matrix,flowColors,gates,stages,stageColors,seedSessions} from './data.js';

const $=id=>document.getElementById(id), el=(tag,cls,text)=>{const v=document.createElement(tag);if(cls)v.className=cls;if(text!==undefined)v.textContent=text;return v};
const button=(text,action,cls='action')=>{const v=el('button',cls,text);v.type='button';v.onclick=action;return v};
const pic=n=>{const i=el('img');i.src=n.logo;i.alt=n.name;return i};
const stateKey='vibecraft-world-v03';
let model={sessions:[],levels:{},logs:[],theme:'night',nextId:6};
try{const data=JSON.parse(localStorage.getItem(stateKey));if(data&&Array.isArray(data.sessions)&&data.levels&&Array.isArray(data.logs)){model={...model,...data};}}catch{}
const save=()=>{try{localStorage.setItem(stateKey,JSON.stringify(model))}catch{}};
let selected=null,activeChat=null,view='world',activePanel='World',toastTimer;
const disabledFlows=new Set();
const activeSessions=()=>model.sessions.filter(s=>s.status!=='done');
const sessionName=s=>'Hoopaad #'+String(s.id).padStart(2,'0');
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function log(text){model.logs.unshift({text,time:new Date().toLocaleTimeString()});model.logs=model.logs.slice(0,100);save()}

// Three.js world. All geometry is procedural and remains interactive at every camera angle.
let renderer,scene,camera,controls,worldReady=false,clock=new THREE.Timer(),lastMove;
const wrap=$('canvas-wrap'),canvas=$('world'),positions={},buildings={},labels={},avatars={},edgeItems=[],materials=[];
const vec=(u,v,y=0)=>new THREE.Vector3((u+v)/Math.SQRT2,y,(-u+v)/Math.SQRT2);
nodes.forEach(n=>positions[n.id]=vec(n.u,n.v));
const floorMats=[],themeMats=[];
function material(dark,day,opts={}){
 const m=new THREE.MeshStandardMaterial({color:dark,roughness:.65,metalness:.22,...opts});
 themeMats.push({m,dark,day});materials.push(m);return m
}
const lit=(color,intensity=1)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:intensity,depthWrite:false});
function rounded(w,h,d,r=.13){return new RoundedBoxGeometry(w,h,d,2,r)}
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function box(parent,w,h,d,mat,x,y,z,r=.08){return mesh(parent,rounded(w,h,d,r),mat,x,y,z)}
function cylinder(parent,r,h,mat,x,y,z,r2=r){return mesh(parent,new THREE.CylinderGeometry(r2,r,h,48),mat,x,y,z)}
function glowRing(parent,r,y,color){const outer=mesh(parent,new THREE.TorusGeometry(r,.045,8,70),lit(color),0,y,0);outer.rotation.x=Math.PI/2;const halo=mesh(parent,new THREE.TorusGeometry(r,.14,8,60),lit(color,.12),0,y,0);halo.rotation.x=Math.PI/2;return outer}
function shine(color){return new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4,metalness:.25,roughness:.5})}
const chrome={};
function initWorld(){
 try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;renderer.outputColorSpace=THREE.SRGBColorSpace;
 scene=new THREE.Scene();scene.background=new THREE.Color('#0b0e17');scene.fog=new THREE.Fog('#0b0e17',47,100);
 camera=new THREE.OrthographicCamera(-16,16,12,-12,.1,160);camera.position.set(30,29,30);
 controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.085;controls.target.set(0,.3,0);controls.minZoom=.45;controls.maxZoom=4.2;controls.minPolarAngle=.05;controls.maxPolarAngle=Math.PI/2.18;controls.enablePan=true;controls.screenSpacePanning=true;controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_ROTATE};controls.update();
 chrome.ambient=new THREE.HemisphereLight(0xc9d2fa,0x121322,2.25);scene.add(chrome.ambient);chrome.key=new THREE.DirectionalLight(0xdde5ff,2.6);chrome.key.position.set(12,26,16);chrome.key.castShadow=true;chrome.key.shadow.mapSize.set(2048,2048);Object.assign(chrome.key.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:70});chrome.key.shadow.bias=-.0003;chrome.key.shadow.normalBias=.035;scene.add(chrome.key);chrome.rim=new THREE.DirectionalLight(0x9b79ff,1.6);chrome.rim.position.set(18,12,-15);scene.add(chrome.rim);chrome.fill=new THREE.AmbientLight(0xc8c8f0,.78);scene.add(chrome.fill);
 const ground=material('#151b2a','#c4c9d7',{metalness:.15});box(scene,40,.45,40,ground,0,-.40,0,.16);
 const colors=['#1b2232','#1b2030','#202738','#171e2e'];const day=['#d4d8e4','#cbd0df','#e1e3ec','#c6cbda'];
 for(let i=0;i<4;i++)floorMats.push(material(colors[i],day[i],{roughness:.88,metalness:.07}));
 for(let x=-18;x<=18;x+=3)for(let z=-18;z<=18;z+=3){let i=((x+18)/3*7+(z+18)/3*13)%4;const t=mesh(scene,new THREE.BoxGeometry(2.97,.11,2.97),floorMats[i],x,-.115,z);t.castShadow=false}
 chrome.body=material('#525b76','#d7dae7',{roughness:.47,metalness:.46});
 chrome.side=material('#333c54','#bcc3d4',{roughness:.52,metalness:.43});
 chrome.top=material('#7381a4','#e8ebf4',{roughness:.49,metalness:.35});
 chrome.base=material('#394157','#b8bfd0',{metalness:.45,roughness:.53});
 chrome.plate=material('#151923','#a3acc1',{metalness:.35,roughness:.6});
 chrome.dark=material('#131824','#494f61',{metalness:.35,roughness:.55});
 chrome.robot=material('#d6d5e4','#e9e7f1',{metalness:.25,roughness:.22});
 chrome.robotFace=material('#110e20','#151326',{metalness:.15,roughness:.25});
 nodes.forEach(buildNode);edges.forEach(buildEdge);
 new ResizeObserver(resize).observe(wrap);resize();worldReady=true;fit();setTheme(model.theme,false);syncAvatars();
 canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>lastMove={x:e.clientX,y:e.clientY});
 canvas.addEventListener('pointerup',e=>{if(!lastMove||Math.hypot(e.clientX-lastMove.x,e.clientY-lastMove.y)>6||e.button!==0)return;const r=canvas.getBoundingClientRect();const mouse=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);const rc=new THREE.Raycaster();rc.setFromCamera(mouse,camera);const hits=rc.intersectObjects([...Object.values(buildings),...Object.values(avatars).map(a=>a.group)],true);for(const h of hits){let o=h.object;while(o&&!o.userData.node&&!o.userData.session)o=o.parent;if(o?.userData.session){openChat(o.userData.session);break}if(o?.userData.node){selectNode(o.userData.node);break}}});
 renderer.setAnimationLoop(animate);
 }catch(e){console.error(e);$('canvas-wrap').classList.add('hidden');$('list-view').classList.remove('hidden');toast('3D is unavailable in this browser. List view remains usable.');view='list'}
}
function buildNode(n){
 let g=new THREE.Group();g.position.copy(positions[n.id]);if(n.id==='core')g.scale.setScalar(1.32);else if(['gpu','ollama','hermes'].includes(n.id))g.scale.setScalar(1.12);g.userData.node=n.id;scene.add(g);buildings[n.id]=g;
 const core=n.id==='core',col=n.id==='tau'?'#899dc4':n.color,a=shine(col);
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,17,64,64,64);gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.46,'#ffffff99');gradient.addColorStop(1,'#ffffff00');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);const glowTexture=new THREE.CanvasTexture(glowCanvas);const glow=mesh(g,new THREE.PlaneGeometry(core?6.9:5.4,core?6.9:5.4),new THREE.MeshBasicMaterial({map:glowTexture,color:col,transparent:true,opacity:.26,blending:THREE.AdditiveBlending,depthWrite:false}),0,.025,0);glow.rotation.x=-Math.PI/2;glow.castShadow=false;
 if(core){cylinder(g,2.16,.40,chrome.base,0,.22,0);cylinder(g,1.87,.17,chrome.plate,0,.47,0);glowRing(g,1.87,.57,'#ff3434');glowRing(g,2.01,.43,'#ff3434');g.rotation.y=0}
 else{box(g,3.42,.31,3.04,chrome.base,0,.18,0,.15);box(g,3.19,.13,2.81,a,0,.37,0,.10);box(g,3.03,.14,2.65,chrome.plate,0,.49,0,.11);
 for(const [x,z] of [[-1.52,-1.30],[1.52,-1.30],[-1.52,1.30],[1.52,1.30]]){const l=box(g,.21,.09,.21,a,x,.55,z,.04);l.castShadow=false}}
 let h=core?2.52:1.85;
 const body=core?material('#6b2631','#c6a5af',{metalness:.4,roughness:.43}):chrome.body;
 if(n.id==='ollama'){
 cylinder(g,1.03,1.65,chrome.body,0,1.4,0);cylinder(g,1.13,.18,chrome.top,0,2.31,0);glowRing(g,1.08,2.43,col);cylinder(g,.53,.28,a,0,2.52,0);
 for(let j=0;j<3;j++)glowRing(g,1.04,.85+j*.48,col);
 }else if(n.id==='hermes'){
 box(g,2.5,.65,2.1,chrome.body,0,.9,0,.24);cylinder(g,.77,1.05,chrome.top,0,1.72,0);glowRing(g,.8,2.27,col);mesh(g,new THREE.SphereGeometry(.48,24,16),a,0,2.64,0);
 }else if(n.shape==='gpu'){
   for(let i=-1;i<=1;i++){box(g,.79,1.95,2.05,chrome.dark,i*.93,1.51,0,.08);box(g,.72,.12,1.90,chrome.top,i*.93,2.56,0,.06);for(let j=0;j<5;j++){box(g,.53,.055,.035,chrome.side,i*.93,1.05+j*.26,1.04,.012);box(g,.06,.065,.041,a,i*.93+.24,1.05+j*.26,1.06,.01)}}
 }else if(n.shape==='storage'){
   for(let i=-1;i<=1;i++){cylinder(g,.57,1.65,chrome.body,i*.87,1.38,0);cylinder(g,.62,.11,chrome.top,i*.87,2.25,0);for(let j=0;j<3;j++)cylinder(g,.595,.055,chrome.side,i*.87,.90+j*.44,0)}
 }else{
   box(g,core?2.50:2.40,h,2.11,body,0,.56+h/2,0,.20);
   box(g,core?2.23:2.14,.13,1.85,core?body:chrome.top,0,.56+h+.075,0,.10);
   box(g,.78,.06,.54,chrome.plate,-.53,.56+h+.16,-.50,.06);
   box(g,.73,.055,.49,chrome.top,-.53,.56+h+.195,-.50,.06);
   // Vent and status details are deliberately restrained.
   for(let i=0;i<3;i++)box(g,.045,.10,.47,chrome.dark,1.21,1.95-i*.22,-.52,.012);
   box(g,.046,.075,.49,a,1.22,2.16,.40,.013);
   if(n.shape==='analytics')for(let i=0;i<3;i++)box(g,.14,.25+i*.13,.14,a,-.65+i*.23,2.55+(i*.13)/2,.45,.025);
   if(n.shape==='vault'){const d=cylinder(g,.35,.11,chrome.dark,0,1.45,1.10);d.rotation.x=Math.PI/2;const knob=cylinder(g,.14,.10,a,0,1.45,1.17);knob.rotation.x=Math.PI/2}
   if(n.shape==='hermes'||n.shape==='inference'){box(g,.12,.62,.12,a,.88,2.55,-.7,.04);box(g,.28,.08,.28,chrome.top,.88,2.87,-.7,.03)}
 }
 const light=new THREE.PointLight(col,1.8,4.4,1.8);light.position.set(0,.8,0);if(n.id==='core'||['gpu','ollama','hermes'].includes(n.id))g.add(light);
 const marker=button('',()=>selectNode(n.id),'world-label');marker.dataset.node=n.id;marker.setAttribute('aria-label',n.name+' '+n.sub);
 if(n.logo)marker.append(pic(n));else{let s=el('span','infra-icon',n.symbol);s.style.color=n.color;s.style.fontSize='17px';s.style.fontWeight='800';marker.append(s)}
 const desc=el('span');desc.append(el('b','',n.name),el('small','',n.sub));marker.append(desc);$('labels').append(marker);labels[n.id]={el:marker,base:positions[n.id].clone().add(new THREE.Vector3(0,core?1.88:1.55,0))};
}
function buildEdge(e){
 const a=byId[e.a],b=byId[e.b],du=b.u-a.u,dv=b.v-a.v,dist=Math.hypot(du,dv),start={u:a.u+du/dist*1.58,v:a.v+dv/dist*1.58},end={u:b.u-du/dist*1.5,v:b.v-dv/dist*1.5};
 // Turn along an orthogonal channel; junctions are highlighted without representing bandwidth.
 const mid=(start.v+end.v)/2;
 const pts=[vec(start.u,start.v,.12),vec(start.u,mid,.12),vec(end.u,mid,.12),vec(end.u,end.v,.12)].filter((p,i,arr)=>!i||p.distanceTo(arr[i-1])>.015);
 const curve=new THREE.CurvePath();
 for(let i=1;i<pts.length;i++)curve.add(new THREE.LineCurve3(pts[i-1],pts[i]));
 const col=flowColors[e.flow],g=new THREE.Group();scene.add(g);
 const segments=[];
 for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],c=new THREE.LineCurve3(p,q);
  const pipe=mesh(g,new THREE.TubeGeometry(c,1,.045,6,false),lit(col,e.state==='recorded'?1:.63));pipe.castShadow=false;segments.push(pipe);
  const halo=mesh(g,new THREE.TubeGeometry(c,1,.125,8,false),lit(col,.13));halo.castShadow=false;segments.push(halo);
 }
 const dots=[];for(let k=0;k<3;k++){const p=mesh(g,new THREE.SphereGeometry(.09,10,8),lit('#ffffff',.95),0,0,0);p.castShadow=false;p.visible=false;dots.push(p)}
 for(const p of [pts[0],pts.at(-1)]){const d=mesh(g,new THREE.SphereGeometry(.10,10,8),lit(col),p.x,p.y,p.z);d.castShadow=false}
 edgeItems.push({...e,g,curve,dots,segments});
}
function syncAvatars(){
 if(!worldReady)return;
 const sessions=activeSessions(),ids=new Set(sessions.map(s=>s.id));for(const [id,a] of Object.entries(avatars)){if(!ids.has(+id)){scene.remove(a.group);a.bubble.remove();delete avatars[id]}}
 let targets={};
 for(const s of sessions){
   const idx=targets[s.target]||0;targets[s.target]=idx+1;
   let a=avatars[s.id];const isNew=!a;
   if(!a){
     const g=new THREE.Group();g.userData.session=s.id;scene.add(g);const r=shine('#ad63ff');cylinder(g,.40,.10,chrome.base,0,.06,0);glowRing(g,.43,.14,'#b875ff');
     const body=box(g,.40,.48,.33,chrome.robot,0,.46,0,.16);box(g,.54,.41,.46,chrome.robot,0,.91,0,.17);box(g,.46,.30,.10,chrome.robotFace,0,.91,.24,.10);
     for(const x of [-.10,.10])box(g,.055,.11,.035,r,x,.93,.30,.025);box(g,.13,.25,.15,chrome.robot,-.28,.47,0,.05);box(g,.13,.25,.15,chrome.robot,.28,.47,0,.05);
     for(const x of [-.12,.12])box(g,.15,.13,.21,chrome.robot,x,.18,.02,.04);
     const bubble=button('',()=>openChat(s.id),'agent-bubble');bubble.dataset.session=s.id;bubble.append(el('i','agent-state'),el('span','',sessionName(s)));$('agent-bubbles').append(bubble);
     a=avatars[s.id]={group:g,bubble,dest:new THREE.Vector3()};g.position.copy(positions[s.target]||positions.core);
   }
   const n=byId[s.target]||byId.core;const parking={pi:[-6.8,.15],ollama:[.25,-7.7],psi:[6.3,-.7],theta:[4.2,6.1],delta:[2.5,9.2],core:[2.8,3],xi:[-2.8,-2.7],tau:[7.8,-.8],phi:[-5,5.1],iota:[-7.6,3.8],mu:[7.5,4.4],gpu:[-5.7,-7.7],hermes:[5.8,-7.3],hoopaad:[7.2,-6.9]};const pos=parking[n.id]||[n.u+2.5,n.v+1.5];a.dest=vec(pos[0]+(idx%3)*.9,pos[1]+Math.floor(idx/3)*1.2,0);if(isNew)a.group.position.copy(a.dest);a.bubble.querySelector('i').className='agent-state '+s.status;a.bubble.title=s.title;a.bubble.setAttribute('aria-label',sessionName(s)+': '+s.title);
 }
}
function resize(){if(!renderer)return;let w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const aspect=w/h;const vertical=Math.max(34,39/aspect);camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.updateProjectionMatrix()}
function fit(){if(!camera)return;controls.target.set(0,.55,0);camera.position.set(30,29,30);camera.zoom=1;camera.updateProjectionMatrix();controls.update()}
function focusSelected(){if(!camera||!selected)return;const target=positions[selected].clone().add(new THREE.Vector3(0,1,0));const delta=target.clone().sub(controls.target);camera.position.add(delta);controls.target.copy(target);camera.zoom=1.9;camera.updateProjectionMatrix();controls.update()}
function rotate(angle){if(!camera)return;const diff=camera.position.clone().sub(controls.target);diff.applyAxisAngle(new THREE.Vector3(0,1,0),angle);camera.position.copy(controls.target).add(diff);controls.update()}
function zoom(f){if(!camera)return;camera.zoom=THREE.MathUtils.clamp(camera.zoom*f,.45,4.2);camera.updateProjectionMatrix()}
function project(p,element){const q=p.clone().project(camera);const w=wrap.clientWidth,h=wrap.clientHeight;element.style.left=(q.x*.5+.5)*w+'px';element.style.top=(-q.y*.5+.5)*h+'px';element.style.visibility=q.z<-1||q.z>1||Math.abs(q.x)>1.12||Math.abs(q.y)>1.15?'hidden':'visible'}
function animate(){if(view==='list'||document.hidden)return;clock.update();const t=clock.getElapsed();controls.update();for(const [id,a] of Object.entries(avatars)){a.group.position.lerp(a.dest,.055);a.group.rotation.y=Math.atan2(camera.position.x-a.group.position.x,camera.position.z-a.group.position.z);project(a.group.position.clone().add(new THREE.Vector3(0,1.58,0)),a.bubble)}
 for(const l of Object.values(labels)){l.el.style.visibility='visible';const toward=camera.position.clone().sub(controls.target);toward.y=0;toward.normalize().multiplyScalar(.78);project(l.base.clone().add(toward),l.el)}
 const occupied=[];for(const id of Object.keys(labels).sort((a,b)=>(b===selected?100:b==='core'?90:0)-(a===selected?100:a==='core'?90:0))){const l=labels[id].el;if(l.style.display==='none')continue;const r=l.getBoundingClientRect();if(occupied.some(q=>r.left<q.right+4&&r.right>q.left-4&&r.top<q.bottom+4&&r.bottom>q.top-4)){l.style.visibility='hidden'}else occupied.push(r)}

 for(const e of edgeItems){if(!e.g.visible)continue;for(let i=0;i<e.dots.length;i++)e.dots[i].position.copy(e.curve.getPointAt((t*.13+i/3)%1))}
 renderer.render(scene,camera)}
function setTheme(theme,doSave=true){model.theme=theme;document.documentElement.dataset.theme=theme;const day=theme==='day';$('theme').setAttribute('aria-pressed',String(day));if(scene){scene.background.set(day?'#d8dbe7':'#0b0e17');scene.fog.color.set(day?'#d8dbe7':'#0b0e17');for(const {m,dark,day:d} of themeMats)m.color.set(day?d:dark);chrome.ambient.color.set(day?'#ffffff':'#c9d2fa');chrome.ambient.groundColor.set(day?'#9da6bd':'#151424');chrome.ambient.intensity=day?2.5:2.7;chrome.fill.intensity=day?.34:.70;chrome.key.color.set(day?'#fff8ee':'#dce5ff');chrome.key.intensity=day?2.45:2.55;chrome.rim.intensity=day?.85:1.4;renderer.toneMappingExposure=day?1.06:1.22}if(doSave)save()}
function setView(v){view=v;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));$('list-view').classList.toggle('hidden',v!=='list');wrap.classList.toggle('hidden',v==='list'||!worldReady);if(v==='list'){renderList();return}if(!worldReady){setView('list');return}resize();if(v==='world')fit();else{controls.target.set(0,0,0);camera.position.set(.03,48,.03);camera.zoom=1;camera.updateProjectionMatrix();controls.update()}}
function updateHighlight(){const neighbors=new Set(selected?[selected]:[]);for(const e of edges)if(e.a===selected)neighbors.add(e.b);else if(e.b===selected)neighbors.add(e.a);
 for(const [id,l] of Object.entries(labels)){l.el.classList.toggle('selected',id===selected);l.el.classList.toggle('dim',!!selected&&!neighbors.has(id))}
 for(const e of edgeItems){let relevant=!selected||e.a===selected||e.b===selected;e.g.visible=!disabledFlows.has(e.flow);for(const m of e.segments){m.material.opacity=relevant?(m.geometry.parameters.radius>.08?.15:(e.state==='recorded'?1:.67)):.075}for(const d of e.dots)d.visible=false}
 document.querySelectorAll('.matrix button').forEach(b=>b.classList.toggle('selected',b.dataset.id===selected))}
let live=null;
function matches(n){const names={core:/omega-public-chat|omega-shell-web/,pi:/erpc|tron-fullnode|rpcnode/,psi:/omega-psi/,ollama:/^ollama$/,hermes:/hermes-gateway/,docker:/.*/};const re=names[n.id];return re?[...(n.id==='docker'?[]:live?.host||[]),...(live?.docker||[])].filter(x=>re.test(x.name)):[]}
function liveDetails(n){if(!live)return;const r=live.resources||{};let data=n.id==='cpu'?{percent:r.cpu_percent}:n.id==='ram'?r.ram:n.id==='disk'?r.storage:null;if(data)detail.append(el('pre','',JSON.stringify(data,null,2)));for(const t of matches(n)){detail.append(el('h3','',t.name),el('p','',t.state+' · '+(t.health||t.substate||'')));const u=(live.resource_usage||[]).find(x=>x.name===t.name);if(u){const fmt=v=>v==null?'Unknown':(v/1e6).toFixed(1)+' MB';const metrics=el('div','metric-grid');for(const [k,v] of [['CPU',u.cpu_percent==null?'Unknown':u.cpu_percent+'%'],['RAM',fmt(u.ram_bytes)],['Swap',fmt(u.swap_bytes)]]){const cell=el('div');cell.append(el('small','',k),el('b','',v));metrics.append(cell)}detail.append(metrics);const raw=el('details');raw.append(el('summary','','Raw telemetry'),el('pre','',JSON.stringify(u,null,2)));detail.append(raw)}}}
async function refreshLive(){try{const r=await fetch('/rnd/api/status',{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);live=await r.json();document.querySelector('.snapshot').textContent='Live API · read only';const res=live.resources||{};const box=document.querySelector('.resources');box.replaceChildren();for(const [name,value] of [['CPU',res.cpu_percent==null?'Unknown':res.cpu_percent+'%'],['RAM',res.ram?Math.round(res.ram.used/res.ram.total*100)+'%':'Unknown'],['Swap',res.swap?.total?Math.round(res.swap.used/res.swap.total*100)+'%':'Unknown'],['Services',(live.host||[]).length+(live.docker||[]).length]]){const row=el('div','resource');row.append(el('span','',name),el('b','',String(value)));box.append(row)}box.append(el('small','',live.resource_collected_at||'Timestamp unavailable'));for(const n of nodes){const ts=matches(n);if(ts.length){const l=labels[n.id]?.el.querySelector('small');if(l)l.textContent=ts.filter(t=>['active','running'].includes(t.state)).length+'/'+ts.length+' running'}}if(selected&&!detail.classList.contains('hidden')){const scroll=detail.scrollTop;renderDetail();detail.scrollTop=scroll}}catch(e){document.querySelector('.snapshot').textContent='API unavailable · '+e.message;}}
const detail=$('detail'),chat=$('chat');
function overlayHeader(container,title,subtitle,n,close){const h=el('div','overlay-head');if(n?.logo)h.append(pic(n));else if(n==='agent'){const i=el('div','agent-icon');i.append(el('i'));h.append(i)}
 const t=el('div');t.append(el('h2','',title),el('small','',subtitle));h.append(t,button('×',close,'close'));container.append(h)}
function closeDetail(){detail.classList.add('hidden');selected=null;updateHighlight();activePanel='World';document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x.dataset.panel==='World'))}
function selectNode(id){selected=id;activePanel='Services';updateHighlight();renderDetail();if(view==='list')renderList()}
function renderDetail(){const n=byId[selected];if(!n)return;detail.replaceChildren();detail.classList.remove('hidden');overlayHeader(detail,n.name,n.sub,n,closeDetail);
 const kind=el('div','status-line');kind.append(el('i'),el('span','',n.record));detail.append(kind,el('p','',n.description));liveDetails(n);detail.append(el('h3','','Connections'));
 for(const e of edges.filter(e=>e.a===n.id||e.b===n.id)){const other=byId[e.a===n.id?e.b:e.a];const row=button('',()=>selectNode(other.id),'mini-row');if(other.logo)row.append(pic(other));row.append(el('b','',other.name),el('small','',e.state));row.title=e.description;detail.append(row)}
 if(n.kind==='Product'){
 const level=model.levels[n.id]||0;detail.append(el('h3','','Simulated acceptance gates'));
 const l=el('div','status-line');l.style.setProperty('--c',stageColors[level]);l.append(el('i'),el('b','',level?'L'+(level-1)+' · '+stages[level]:stages[0]));detail.append(l);
 gates.forEach((g,i)=>{const r=el('div','gate '+(i<level?'passed':''));r.append(el('span','',i<level?'✓':'○'),el('span','',g));detail.append(r)});
 const actions=el('div','overlay-actions');const pass=button('Pass simulated gate',()=>{model.levels[n.id]=Math.min(6,level+1);log(n.name+' · simulated '+stages[model.levels[n.id]]);renderDetail();renderList();toast('Simulation updated — no deployment')});pass.disabled=level===6;
 actions.append(pass,button('Test upgrade',()=>{log(n.name+' · simulated compatibility check passed; promotion requires approval');toast('Candidate compatible in simulation; no deployment')},'action secondary'),button('Block incompatible',()=>{log(n.name+' · simulated conflict: stable version retained');toast('Incompatible candidate blocked')},'action secondary'));detail.append(actions)
 }
 const acts=el('div','overlay-actions');acts.append(button('Focus building',()=>{if(view==='list')setView('world');focusSelected()},'action secondary'),button('Assign agent',()=>{createSession(n.id,'Review '+n.name+' '+n.sub)},'action'));detail.append(acts);
 detail.append(el('p','','Recorded architecture is not a live or production readiness claim. All gates and sessions are local simulations.'))
}
function renderList(){const list=$('list-view');list.replaceChildren(el('h2','','Architecture registry'));const tbl=el('table');const thead=el('thead'),tr=el('tr');['Entity','Function','Evidence','Simulated gate'].forEach(x=>tr.append(el('th','',x)));thead.append(tr);tbl.append(thead);const tb=el('tbody');
 for(const n of nodes){const row=el('tr'),first=el('td'),b=button('',()=>selectNode(n.id),'');if(n.logo)b.append(pic(n));b.append(el('b','',n.name));first.append(b);row.append(first,el('td','',n.sub),el('td','',n.record),el('td','state-cell',n.kind==='Product'?(model.levels[n.id]?'L'+(model.levels[n.id]-1)+' '+stages[model.levels[n.id]]:stages[0]):'—'));tb.append(row)}tbl.append(tb);list.append(tbl)}
function agentIcon(){const s=el('div','agent-icon');s.append(el('i'));return s}
function renderAgents(){const list=$('agent-list');list.replaceChildren();const sessions=activeSessions();$('agent-count').textContent=sessions.length;$('count-agents').textContent=sessions.length;$('count-tasks').textContent=sessions.length;$('summary-sessions').textContent=sessions.length;
 for(const s of sessions){const b=button('',()=>openChat(s.id),'agent-row');let t=el('div','agent-text');t.append(el('b','',sessionName(s)),el('small','',s.title));b.append(agentIcon(),t,el('i','agent-state '+s.status));b.title=s.title+' · '+s.status;list.append(b)}if(!sessions.length)list.append(el('div','empty','No active sessions. Assign a task.'));syncAvatars()}
function renderMatrix(){const m=$('matrix');m.replaceChildren();matrix.forEach(id=>{const n=byId[id],b=button('',()=>selectNode(id),'');b.dataset.id=id;b.style.setProperty('--c',n.color);b.title=n.name+' · '+n.sub;b.setAttribute('aria-label',n.name+' '+n.sub);b.append(pic(n),el('span','',n.symbol));m.append(b)})}
function openChat(id){if(!model.sessions.find(x=>x.id===id))return;activeChat=id;renderChat()}
function renderChat(){const s=model.sessions.find(x=>x.id===activeChat);if(!s)return;chat.replaceChildren();chat.classList.remove('hidden');overlayHeader(chat,sessionName(s),'Demo session · '+s.status,'agent',()=>{activeChat=null;chat.classList.add('hidden')});chat.append(el('b','',s.title));const loc=el('p','','Target: '+byId[s.target].name);chat.append(loc);
 const messages=el('div','messages');for(const m of s.messages)messages.append(el('div','message '+m.role,m.text));chat.append(messages);messages.scrollTop=messages.scrollHeight;
 if(s.status!=='done'){
   const form=el('form'),input=el('input');input.placeholder='Message this simulated session';input.required=true;input.maxLength=400;input.setAttribute('aria-label','Session message');const send=el('button','action','Send');send.type='submit';form.append(input,send);form.onsubmit=e=>{e.preventDefault();let t=input.value.trim();if(!t)return;s.messages.push({role:'user',text:t},{role:'agent',text:'Instruction recorded in this sandbox. No real command was executed.'});log(sessionName(s)+' · simulated message');renderChat()};chat.append(form);
   const actions=el('div','session-actions'),sel=el('select');sel.setAttribute('aria-label','Move session to building');nodes.forEach(n=>{let o=el('option','',n.name+' · '+n.sub);o.value=n.id;o.selected=s.target===n.id;sel.append(o)});sel.onchange=()=>{s.target=sel.value;log(sessionName(s)+' · moved to '+byId[s.target].name);syncAvatars();renderChat()};chat.append(el('h3','','Move to building'),sel);
   actions.append(button(s.status==='working'?'Wait':'Resume',()=>{s.status=s.status==='working'?'waiting':'working';log(sessionName(s)+' · '+s.status);renderAgents();renderChat()},'action secondary'),button('Block',()=>{s.status='blocked';log(sessionName(s)+' · blocked');renderAgents();renderChat()},'action secondary'),button('Complete & archive',()=>{s.status='done';s.messages.push({role:'agent',text:'Session archived in the demo. History preserved.'});log(sessionName(s)+' · completed (simulation)');renderAgents();renderChat();toast('Session archived; avatar removed')},'action'));chat.append(actions)
 }else{chat.append(el('p','','Archived. History remains available in Tasks.'))}
}
function createSession(target,title){const s={id:model.nextId++,target,title,status:'working',messages:[{role:'agent',text:'Simulated task assigned. This preview does not connect to a real agent.'},{role:'user',text:title}]};model.sessions.push(s);log(sessionName(s)+' · created at '+byId[target].name);renderAgents();openChat(s.id);toast('New simulated session')}
function panel(title){activePanel=title;document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x.dataset.panel===title));if(title==='World'){closeDetail();setView('world');return}selected=null;updateHighlight();detail.classList.remove('hidden');detail.replaceChildren();overlayHeader(detail,title,'Omega World · R&D',null,closeDetail);
 if(title==='Agents'||title==='Tasks'){if(title==='Agents')detail.append(button('New simulated session',()=>createSession('core','Inspect Omega architecture')));const ss=title==='Agents'?activeSessions():model.sessions;for(const s of ss){const r=button('',()=>openChat(s.id),'mini-row');r.append(agentIcon(),el('b','',sessionName(s)),el('small','',s.status));r.title=s.title;detail.append(r,el('small','',s.title))}if(!ss.length)detail.append(el('p','','No sessions.'))}
 else if(title==='Matrix'){const grid=el('div','matrix');for(const id of matrix){const n=byId[id],b=button('',()=>selectNode(id),'');b.style.setProperty('--c',n.color);b.append(pic(n),el('span','',n.symbol));grid.append(b)}detail.append(grid,button('Omega AI core',()=>selectNode('core')))}
 else if(title==='Services'||title==='Servers'){for(const n of nodes.filter(n=>title==='Services'?n.kind==='Product':n.kind==='Infrastructure')){const r=button('',()=>selectNode(n.id),'mini-row');if(n.logo)r.append(pic(n));r.append(el('b','',n.name),el('small','',n.sub));detail.append(r)}}
 else if(title==='Ancestry'){for(const r of live?.provenance||[]){detail.append(el('h3','',r.name),el('p','',r.origin||'Origin unknown'),el('small','',r.revision||'Revision unknown'))}detail.append(el('p','','Observed local repositories only. Fork and dependency relations not yet verified.'))} else if(title==='Resources'){detail.append(el('p','','Recorded hardware: 2 × NVIDIA RTX A1000, approximately 8 GB VRAM each. Ollama with Qwen3.5 9B. No CPU, RAM, GPU utilization, traffic or live system data exposed.'));detail.append(button('View GPU Cluster',()=>selectNode('gpu')))}
 else if(title==='Logs'){if(!model.logs.length)detail.append(el('p','','No local events yet.'));model.logs.forEach(l=>{detail.append(el('small','',l.time),el('p','',l.text))})}
 else if(title==='Settings'){detail.append(el('p','','This is an isolated, public preview. Nothing here can execute on Omega. Your local demo tasks and simulated gates are saved in this browser.'),button(model.theme==='night'?'Day mode':'Night mode',()=>{setTheme(model.theme==='night'?'day':'night');panel('Settings')}),button('Reset local simulation',()=>{if(confirm('Reset simulated sessions, acceptance gates and history?')){model={sessions:[],levels:{},logs:[],theme:model.theme,nextId:6};save();activeChat=null;chat.classList.add('hidden');renderAgents();renderList();panel('Settings');toast('Local simulation reset')}},'action secondary'))}
 else if(title==='Controls'){detail.append(el('p','','Drag to pan. Right-drag to rotate. Scroll or pinch to zoom. Click a building to highlight its direct connections. Click a Hoopaad bubble to open that session. Use the command bar to create a simulated task.'));const a=el('div','legend-line');a.append(el('i'),el('span','','Bright line: recorded relation'));const b=el('div','legend-line');b.append(el('i','dim-line'),el('span','','Dim line: target or demo relation'));detail.append(a,b,el('p','','Traffic animation conveys connection direction, not actual bandwidth.'))}
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>panel(b.dataset.panel));
document.querySelectorAll('.collapse').forEach(b=>b.onclick=()=>{const p=b.closest('.panel'),closed=p.classList.toggle('collapsed');b.textContent=closed?'›':'⌄';b.setAttribute('aria-expanded',String(!closed))});
document.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>{let f=b.dataset.flow;if(disabledFlows.has(f))disabledFlows.delete(f);else disabledFlows.add(f);b.classList.toggle('off',disabledFlows.has(f));b.querySelector('span').textContent=disabledFlows.has(f)?'○':'●';updateHighlight()});
$('theme').onclick=()=>setTheme(model.theme==='night'?'day':'night');$('settings').onclick=()=>panel('Settings');$('help').onclick=()=>panel('Controls');
$('rotate-left').onclick=()=>rotate(-Math.PI/24);$('rotate-right').onclick=()=>rotate(Math.PI/24);$('zoom-in').onclick=()=>zoom(1.2);$('zoom-out').onclick=()=>zoom(1/1.2);$('fit').onclick=()=>view==='top'?setView('top'):fit();$('focus').onclick=focusSelected;
$('command').onsubmit=e=>{e.preventDefault();let text=$('command-input').value.trim();if(!text)return;createSession(selected||'core',text);$('command-input').value=''};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(activeChat){activeChat=null;chat.classList.add('hidden')}else closeDetail()}});
renderMatrix();renderAgents();renderList();initWorld();setTheme(model.theme,false);setView(worldReady?'world':'list');refreshLive();setInterval(refreshLive,10000);
