import assert from 'node:assert/strict'
import fs from 'node:fs'
import {validate} from '../web/contract.js'
import {fresh,monitor} from '../web/live.js'
const read=file=>JSON.parse(fs.readFileSync(new URL('../web/'+file+'.json',import.meta.url)))
const check=w=>validate(w,read('world.schema'))
const snapshot=check(read('world')),demo=check(read('demo'))
assert(!snapshot.sessions)
assert.equal(demo.sessions.length,5)
assert.equal(new Set(demo.sessions.map(s=>s.instance)).size,1)
for(const mutate of [
 w=>w.nodes.push(w.nodes[0]),w=>w.nodes[0].parent=w.nodes[0].id,
 w=>w.edges[0].b='absent',w=>w.nodes[0].maturity='operational',
 w=>w.nodes[0].logo='https://example.com/a.svg',w=>w.sessions[0].instance='missing'
]){
 const w=structuredClone(demo);mutate(w);assert.throws(()=>check(w))
}
assert(!fresh('bad'))
globalThis.setInterval=()=>{}
for(const [status,label] of [[401,'Sign in'],[503,'Offline'],[200,'Stale']]){
 globalThis.fetch=async()=>new Response('{}',{status})
 const result=await new Promise(done=>monitor([],done))
 assert(result.startsWith(label))
}
console.log('World and telemetry checks passed')
