import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const stage=document.querySelector('#stage'),details=document.querySelector('#details');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,200),renderer=new T.WebGLRenderer({antialias:true});
stage.append(renderer.domElement);camera.position.set(24,24,28);const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,0,0);controls.maxPolarAngle=Math.PI/2-.03;
scene.add(new T.HemisphereLight(0xffffff,0x566779,2.5));const light=new T.DirectionalLight(0xffffff,3);light.position.set(8,18,12);scene.add(light);
let day=true,world,inventory,ancestry=false;const group=new T.Group();scene.add(group);let picks=[];
function box(x,y,z,w,h,d,color,parent=group){const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.65}));m.position.set(x,y,z);parent.add(m);return m}
function label(text,x,y,z){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#263341';ctx.fillRect(0,0,512,128);ctx.fillStyle='white';ctx.font='bold 40px sans-serif';ctx.textAlign='center';ctx.fillText(text.slice(0,22),256,80);const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));s.position.set(x,y,z);s.scale.set(4,1,1);group.add(s)}
function item(name,x,z,info,color=0xaab8c4){const m=box(x,1,z,3,2,2.5,color);m.userData={name,info};picks.push(m);label(name,x,2.8,z)}
function draw(){group.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});group.clear();picks=[];scene.background=new T.Color(day?0xcbd5df:0x151b23);box(0,-.3,0,24,.5,22,day?0xe4e8ed:0x35404e);box(-12,.5,0,.25,1,22,0x8d9ba8);box(12,.5,0,.25,1,22,0x8d9ba8);box(0,.5,-11,24,1,.25,0x8d9ba8);
if(ancestry){(world.repositories||[]).forEach((r,i)=>item(r.name,(i%5-2)*4,Math.floor(i/5)*4-5,r));if(!world.repositories?.length)label('No verified repositories',0,2,0);return}
(world.rooms||[]).forEach((r,i)=>{let x=(i%5-2)*4.5,z=-7+Math.floor(i/5)*4;item(r.name,x,z,{...r,status:'Configured room; activity unknown'},0xe5e9ed);box(x,1,z+1.28,.8,1.6,.1,0x364553)});
const resources=[['CPU',inventory.cpu],['RAM',inventory.ram_bytes],['Disk',inventory.disk],['GPU',inventory.gpu||'Not detected']];resources.forEach(([n,v],i)=>item(n,(i-1.5)*5,5,v,0x8197ac));
inventory.tools.forEach((t,i)=>item(t.name,(i%5-2)*4.5,Math.floor(i/5)*3-1,t,t.available?0x90b5a4:0x9ca3af));
}
async function refresh(){try{[inventory,world]=await Promise.all(['/api/inventory','/api/world'].map(async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json()}));document.querySelector('#machine').textContent=inventory.machine;details.textContent=JSON.stringify(inventory,null,2);draw()}catch(e){details.textContent='Inventory unavailable: '+e.message}}
document.querySelector('#day').onclick=()=>{day=!day;draw()};document.querySelector('#ancestry').onclick=()=>{ancestry=!ancestry;draw()};document.querySelector('#refresh').onclick=refresh;
let start;renderer.domElement.onpointerdown=e=>start=[e.clientX,e.clientY];renderer.domElement.onpointerup=e=>{if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;const r=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const hit=ray.intersectObjects(picks)[0];if(hit)details.textContent=JSON.stringify(hit.object.userData,null,2)};
new ResizeObserver(()=>{renderer.setSize(stage.clientWidth,stage.clientHeight);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix()}).observe(stage);renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera)});refresh();
