import {validate} from './contract.js'
export * from './constants.js'
export async function read(file){const r=await fetch(file,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(file+' '+r.status);return r.json()}
export const schema=await read('./world.schema.json')
export const catalog=await read('./catalog.json')
const demo=location.hash==='#demo'
const key=location.pathname+(demo?'demo':'world')
export function load(w){validate(w,schema);sessionStorage.setItem(key,JSON.stringify(w));location.reload()}
export function reset(){sessionStorage.removeItem(key);location.reload()}
let shared=null;try{if(!demo)shared=await read('./api/world')}catch{}
export const world=validate(JSON.parse(sessionStorage.getItem(key))||shared||await read(demo?'./demo.json':'./world.json'),schema)
export const {nodes,edges,matrix=[]}=world
export const byId=Object.fromEntries(nodes.map(n=>[n.id,n]))
export const seedSessions=(world.sessions||[]).map(s=>{
 const instance=world.instances.find(i=>i.id===s.instance)
 const agent=world.agents.find(a=>a.id===instance.agent)
 const task=world.tasks?.find(t=>t.session===s.id)
 return {...s,origin:instance.host,agentName:agent.name,target:s.target||task?.target||instance.host,title:s.title||task?.title||s.status,messages:[]}
})
