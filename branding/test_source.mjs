import assert from 'node:assert/strict'
const meta={'application-name':'Acme','vc-statusPath':'/ops/status','vc-loginPath':'/ops/','vc-start':'server'}
globalThis.document={body:{classList:{contains:()=>true}},querySelector:q=>({content:meta[q.split('"')[1]]})}
const s=await import('../VibeCraft-05/web/source.js')
assert.equal(s.startMode,'server')
assert.equal(s.loginPath,'/ops/')
globalThis.fetch=async(path,options)=>{
 assert.equal(path,'/ops/status')
 assert.equal(options.credentials,'same-origin')
 assert.equal(options.redirect,'error')
 return Response.json({collected_at:new Date().toISOString(),host:[{name:'test',state:'active',scope:'system'}]})
}
assert.equal(s.omegaWorld(await s.omegaStatus()).name,'Acme · observed inventory')
globalThis.fetch=async()=>new Response(null,{status:401})
await assert.rejects(s.omegaStatus(),/Sign in/)
console.log('Owner API and session handling OK')
