import {hierarchy} from './hierarchy.js'
// Interpret the keywords used by world.schema.json, then check graph invariants.
function check(value, rule, path) {
 const fail=()=>{throw Error('Invalid '+path)}
 const type=value===null?'null':Array.isArray(value)?'array':typeof value
 if(rule.type && ![rule.type].flat().includes(type)) fail()
 if(rule.enum && !rule.enum.includes(value)) fail()
 if(type==='number'&&(!Number.isFinite(value)||value<rule.minimum||value>rule.maximum))fail()
 if(type==='string'&&(value.length<rule.minLength||rule.pattern&&!new RegExp(rule.pattern).test(value)))fail()
 if(type==='array'){
   if(value.length<rule.minItems||value.length>rule.maxItems)fail()
   value.forEach((v,i)=>check(v,rule.items,path+'['+i+']'))
 }
 if(type==='object'){
   for(const k of rule.required||[])if(!Object.hasOwn(value,k))throw Error(path+' missing '+k)
   for(const [k,r] of Object.entries(rule.properties||{}))if(Object.hasOwn(value,k))check(value[k],r,path+'.'+k)
 }
}
export function validate(w,schema){
 check(w,schema,'world')
 const sets={},used=new Set(Object.getOwnPropertyNames(Object.prototype))
 for(const k of Object.keys(schema.properties)){
   if(!Array.isArray(w[k])||['matrix','placements','inventoryOnly','overview'].includes(k))continue
   sets[k]=new Map()
   for(const v of w[k]){
     if(used.has(v.id))throw Error('Duplicate or reserved ID '+v.id)
     used.add(v.id); sets[k].set(v.id,v)
   }
 }
 function ref(id,k='nodes'){
   if(id!==undefined&&!sets[k]?.has(id))throw Error('Missing '+k+' reference '+id)
   return sets[k]?.get(id)
 }
 for(const n of w.nodes){
   const parents=new Set()
   for(let p=n;p;p=ref(p.parent)){
     if(parents.has(p))throw Error('Parent cycle '+n.id)
     parents.add(p)
   }
   if(n.dimensions?.some(x=>x<=0))throw Error('Invalid dimensions')
   if(n.maturity&&n.maturity!=='unknown'&&!n.evidence?.length)throw Error('Evidence required for '+n.id)
   ref(n.repository);ref(n.upstream);ref(n.forkOf)
   for(const k of ['drivers','capabilities'])for(const id of n[k]||[])ref(id,k)
 }
 for(const e of [...w.edges,...w.dependencies||[]]){
   const a=ref(e.a),b=ref(e.b)
   if(a.u===b.u&&a.v===b.v)throw Error('Coincident endpoints '+e.id)
 }
 for(const id of w.matrix||[])ref(id)
 for(const t of w.targets||[])ref(t.node)
 for(const i of w.instances||[]){ref(i.agent,'agents');ref(i.host)}
 for(const s of w.sessions||[]){ref(s.instance,'instances');ref(s.target);ref(s.avatar,'avatars')}
 for(const t of w.tasks||[]){ref(t.session,'sessions');ref(t.target)}
 hierarchy(w)
 return w
}

