// The inventory is immutable. A projection owns only scene coordinates and bundles.
export function hierarchy(world) {
  const clusters = world.clusters || []
  const records = new Map([...world.nodes, ...clusters].map(n => [n.id, n]))
  const groups = new Set(clusters.map(c => c.id))
  const owner = new Map()
  const hidden = new Set(world.inventoryOnly || [])
  const requireId = id => {
    if (!records.has(id)) throw Error('Unknown architecture member '+id)
  }
  for (const id of hidden) requireId(id)
  for (const c of clusters) {
    for (const id of c.members) {
      requireId(id)
      if (owner.has(id)) throw Error('Multiple visual parents for '+id)
      owner.set(id,c.id)
    }
  }
  function path(id) {
    const ids=[]
    while (id) {
      if (ids.includes(id)) throw Error('Cluster cycle at '+id)
      ids.unshift(id)
      id=owner.get(id)
    }
    return ids
  }
  for (const id of records.keys()) path(id)
  for (const id of world.overview || []) requireId(id)
  const scopes = new Set(['root',...groups])
  if (records.has('root') && clusters.length) throw Error('Reserved scope root')
  const layouts=new Map()
  for (const p of world.placements || []) {
    requireId(p.node)
    if (!scopes.has(p.scope)) throw Error('Unknown layout '+p.scope)
    const key=p.scope+'/'+p.node
    if(layouts.has(key)) throw Error('Duplicate placement '+key)
    layouts.set(key,p)
  }
  const open=clusters.filter(c=>c.expanded)
  if (open.length>1) throw Error('Only one active cluster scope is allowed')
  for(const v of world.views||[])if(v.scope&&!scopes.has(v.scope))throw Error('Unknown view scope')
  const leaves=id=>groups.has(id)?records.get(id).members.flatMap(leaves):[id]
  const visible=id=>!hidden.has(id)&&(!groups.has(id)||records.get(id).members.some(visible))
  function project(scope='root',portrait=false,reveal=null) {
    if (!scopes.has(scope)) throw Error('Unknown cluster '+scope)
    if(!clusters.length)return {nodes:world.nodes,edges:world.edges,internal:0}
    const roots=[...records.keys()].filter(id=>!owner.has(id))
    const ids=(scope==='root'?world.overview||roots:records.get(scope).members)
      .filter(id=>visible(id)||path(reveal).includes(id))
    const shown=new Set(ids)
    if (shown.size!==ids.length) throw Error('Duplicate scene member')
    const cols=Math.max(1,Math.ceil(Math.sqrt(ids.length*(portrait?.46:1.48))))
    const rows=Math.ceil(ids.length/cols)
    const nodes=ids.map((id,i)=>{
      const n=records.get(id), layout=layouts.get(scope+'/'+id)
      const row=Math.floor(i/cols), width=Math.min(cols,ids.length-row*cols)
      const auto={u:(i%cols-(width-1)/2)*4.65,v:(row-(rows-1)/2)*4.95}
      const place=portrait&&layout?.mobile?layout.mobile:layout||auto
      const count=groups.has(id)?leaves(id).length:0
      return {...n,u:place.u,v:place.v,angle:place.angle??n.angle,
        kind:count?'Cluster':n.kind, count, level:n.level??path(id).length-1,
        importance:n.importance??(n.kind==='Product'?1:count?.92:n.kind==='Process'?.48:.76)}
    })
    // Nearest displayed ancestor wins, even when a campus and its landmarks coexist.
    const representative=id=>path(id).reverse().find(key=>shown.has(key))
    const bundles=new Map()
    let internal=0
    for (const e of world.edges) {
      if ([e.a,e.b].some(id=>!shown.has(id)&&path(id).some(k=>hidden.has(k)))) continue
      const a=representative(e.a), b=representative(e.b)
      if (!a||!b) continue
      if (a===b){internal++;continue}
      const key=[a,b,e.flow,e.direction].join('/')
      if (!bundles.has(key)) bundles.set(key,{...e,a,b,route:e.a===a&&e.b===b?e.route:undefined,links:[]})
      bundles.get(key).links.push(e.id)
    }
    const edges=[...bundles.values()]
    for(const e of edges)if(e.links.length>1){
      e.description=e.links.length+' connections'
      e.state='Grouped'
      delete e.route
    }
    return {nodes,edges,internal}
  }
  if(clusters.length)project()
  return {records,groups,path,leaves,owner,project,initial:open[0]?.id||'root'}
}

