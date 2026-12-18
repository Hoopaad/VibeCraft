export function fresh(timestamp,now=Date.now(),age=60){
 const seconds=(now-Date.parse(timestamp))/1000
 return seconds>=-5&&seconds<=age
}
export function monitor(nodes,update){
 async function poll(){
  try{
   const r=await fetch(globalThis.document?.querySelector('meta[name=vc-statusPath]')?.content||'./api/status',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
   if(r.status===401)return update('Sign in to the configured service',{})
   if(!r.ok)throw Error()
   const d=await r.json()
   if(!fresh(d.collected_at))return update('Stale',{})
   const metrics={}
   for(const n of nodes){
    if(!['docker','host'].includes(n.source))continue
    const record=d[n.source]?.find(x=>x.name===n.name&&(!n.scope||x.scope===n.scope))
    const usage=fresh(d.resource_collected_at)&&d.resource_usage?.find(x=>x.kind===n.source&&x.name===n.name&&(!n.scope||x.group==='systemd · '+n.scope))
    metrics[n.id]={Observed:record?.state||'Unavailable',Sample:d.collected_at,
     'CPU %':usage?.cpu_percent,'RAM bytes':usage?.ram_bytes,'Resource sample':usage?d.resource_collected_at:'Unavailable'}
   }
   update('Live · '+new Date(d.collected_at).toLocaleTimeString(),metrics)
  }catch{update('Offline',{})}
 }
 poll();setInterval(poll,15000)
}
