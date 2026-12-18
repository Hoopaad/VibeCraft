export const OMEGA_PAGE='https://omegashell.omegadn.ir/vibecraft-local/v05/'
export const OMEGA_LOGIN='https://omegashell.omegadn.ir/rnd/'
export const omegaHere=location.origin==='https://omegashell.omegadn.ir'
export async function omegaStatus(){
 if(!omegaHere)throw Error('Open the Omega-connected version first.')
 const r=await fetch('/rnd/api/status',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(r.status===401)throw Error('Sign in to Omega R&D, then retry.')
 if(!r.ok)throw Error('Omega API error '+r.status)
 const d=await r.json();if(!d.collected_at||(!Array.isArray(d.docker)&&!Array.isArray(d.host)))throw Error('Omega inventory unavailable')
 return d
}
const id=(s)=>Array.from(new TextEncoder().encode(s),x=>x.toString(16).padStart(2,'0')).join('')
export function omegaWorld(d){
 const stamp=d.collected_at;const nodes=[],clusters=[],groups=new Map()
 function add(scope,name,group,shape,color,inspector){
  const key='observed-'+id(scope+':'+name), i=nodes.length
  const n={id:key,name,kind:'Service',shape,color,u:(i%8-3.5)*5,v:(Math.floor(i/8)-3)*5,sub:scope,record:'Observed '+stamp,inspector,telemetry:{source:'Omega R&D API',timestamp:stamp,metrics:inspector}}
  nodes.push(n);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(key)
 }
 for(const c of d.docker||[]){if(!c.name)continue;const group=c.project||'Docker';add('Docker',c.name,group,'runtime','#2682c9',{State:c.state,Status:c.status,Health:c.health,Project:c.project,Service:c.service})}
 for(const c of d.host||[]){if(!c.name)continue;add(c.scope||'system',c.name,'Host · '+(c.scope||'system'),/hermes/i.test(c.name)?'hermes':/ollama/i.test(c.name)?'inference':'rack','#159b6e',{State:c.state,Substate:c.substate,Scope:c.scope})}
 if(!nodes.length)throw Error('Omega inventory returned no services.')
 for(const [g,members] of groups)clusters.push({id:'group-'+id(g),name:g,color:'#597ba7',shape:'chassis',members,sub:members.length+' observed units'})
 return {name:'Omega · observed inventory',mode:'Live',nodes,edges:[],clusters,telemetry:{source:'Omega R&D API',timestamp:stamp,metrics:d.resources||{}},sourceKind:'omega'}
}
export function omegaMetrics(d,nodes){
 const output={}
 for(const n of nodes){const scope=n.sub;const x=scope==='Docker'?d.docker?.find(x=>x.name===n.name):d.host?.find(x=>x.name===n.name&&x.scope===scope)
 if(x)output[n.id]={'Live state':x.state,'Live status':x.status||x.substate,'Sample':d.collected_at}
 const resource=d.resource_usage?.find(x=>x.name===n.name&&(scope==='Docker'?x.kind==='docker':x.kind==='host'))
 if(resource)Object.assign(output[n.id]??={}, {'CPU %':resource.cpu_percent,'RAM bytes':resource.ram_bytes})
 }
 return output
}
