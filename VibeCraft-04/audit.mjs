/** Compare a private architecture with its inventory without printing any records. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {validate} from './web/contract.js'
import {hierarchy} from './web/hierarchy.js'

const read=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const schema=read(new URL('./web/world.schema.json',import.meta.url))
const [file,previous]=process.argv.slice(2)
if(!file)throw Error('Usage: node audit.mjs world.json [original.json]')
const w=validate(read(file),schema)
if(previous){
  const old=read(previous)
  for(const key of Object.keys(old)){
    if(['clusters','placements','overview','inventoryOnly'].includes(key))continue
    if(JSON.stringify(old[key])!==JSON.stringify(w[key]))throw Error('Inventory changed in '+key)
  }
}
const h=hierarchy(w)
const root=h.project()
const original=new Map(w.edges.map(e=>[e.id,e]))
let largest=0
for(const scope of ['root',...h.groups]){
  for(const mobile of [false,true]){
    const scene=h.project(scope,mobile)
    const ids=new Set(scene.nodes.map(n=>n.id))
    const counted=new Set()
    largest=Math.max(largest,ids.size)
    for(const e of scene.edges){
      assert(ids.has(e.a)&&ids.has(e.b)&&e.a!==e.b,'Invalid route endpoints')
      for(const id of h.groups.size?e.links:[e.id]){
        const link=original.get(id)
        assert(link&&!counted.has(id),'Lost or repeated link')
        assert(h.path(link.a).includes(e.a)&&h.path(link.b).includes(e.b),'Wrong ancestor')
        assert(link.direction===e.direction&&link.flow===e.flow,'Mixed flow')
        counted.add(id)
      }
    }
  }
}
for(const n of w.nodes){
  const scope=h.owner.get(n.id)||'root'
  if(!h.project(scope,false,n.id).nodes.some(item=>item.id===n.id))
    throw Error('A record is unreachable by search')
}
console.log({
  records:w.nodes.length, links:w.edges.length, clusters:h.groups.size,
  overview:root.nodes.length, routes:root.edges.length,
  represented:root.edges.reduce((sum,e)=>sum+(e.links?.length??1),0),
  largestScope:largest, compared:Boolean(previous)
})
