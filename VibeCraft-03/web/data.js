// Public reference architecture; no server endpoints, credentials, or live telemetry.
const assets=Object.fromEntries(['core','pi','xi','psi','tau','phi','theta','iota','mu','delta','hoopaad'].map(id=>['./assets/'+id+'.svg','./assets/'+id+'.svg']));
const logo=id=>assets['./assets/'+id+'.svg']||null;
const n=(id,name,sub,symbol,color,u,v,kind,record,description,flow,shape)=>({id,name,sub,symbol,color,u,v,kind,record,description,flow,shape,logo:logo(id)});
export const nodes=[
 n('core','Omega','AI Agent · MCP','Ω','#CC0000',0,0,'Product','Recorded prototype','Central AI agent and MCP service. A recorded prototype connects Hermes with local inference and selected skills/API tools. Independent end-to-end acceptance has not been verified.','ai','core'),
 n('pi','Ω.Pi','RPC / Node','Π','#0047B3',-9,-2.7,'Product','Recorded components','Multi-chain RPC routing and node access. eRPC and a TRON node were recorded in the R&D inventory.','data','rack'),
 n('xi','Ω.Xi','Explorer','Ξ','#006D77',-4.5,-4.7,'Product','Target product','Blockchain explorer: blocks, addresses, transactions and contract verification. The historical Xi media experiment is not evidence of Explorer completion.','data','rack'),
 n('psi','Ω.Psi','Analytics','Ψ','#F2B705',4.8,-4.6,'Product','Recorded experiment','On-chain analytics; Psi V4 API, indexer, ClickHouse and PostgreSQL components were recorded as an experimental stack.','sync','analytics'),
 n('tau','Ω.Tau','Tokenization','Τ','#0F172A',9.6,-2.8,'Product','Target product','Token issuance and lifecycle management, including Tokenomist toolkit integration. Deployment and AI acceptance are unverified.','external','mint'),
 n('theta','Ω.Theta','Wallets','Θ','#F7931A',7.1,7.2,'Product','Target product','User-controlled custody, signing, account and wallet operations. No wallet transactions are exposed by this preview.','external','vault'),
 n('phi','Ω.Phi','Payments','Φ','#008A00',-7.5,7.2,'Product','Target product','Fiat and digital asset payment and settlement services. Target definition only; no payment execution.','data','mint'),
 n('iota','Ω.Iota','Identity','Ι','#5B3FD9',-10,2.4,'Product','Target product','Blockchain identity, authentication, permissions and credentials. Target definition.','external','vault'),
 n('mu','Ω.Mu','Messenger','Μ','#6FA8DC',10,2.5,'Product','Target product','Messaging, mail and multimedia. The target product is not a proof of deployment.','external','rack'),
 n('delta','Ω.Delta','Storage / Proofs','Δ','#7A0E56',-.2,7.6,'Product','Recorded components','Storage and blockchain proofs; IPFS and transcript experiments were recorded. Product mapping and production readiness remain unverified.','sync','storage'),
 n('gpu','GPU Cluster','2 × RTX A1000','GPU','#8cc838',-8.1,-9.2,'Infrastructure','Recorded hardware','Recorded host inventory: two NVIDIA RTX A1000 devices, approximately 8 GB VRAM each. No utilization measurements in this public preview.','sync','gpu'),
 n('ollama','Ollama','Local inference','LLM','#a991ef',-2.6,-10.1,'Infrastructure','Recorded component','Local inference service. Recorded configuration used Qwen3.5 9B Q8; smaller model also available.','ai','inference'),
 n('hermes','Hermes','Agent runtime','AI','#b15ce9',3.1,-10.1,'Infrastructure','Recorded component','Agent runtime and MCP integration. Recorded tools and skills connect selected Omega APIs.','ai','hermes'),
 n('hoopaad','Hoopaad','AI Ops','H','#9465e8',8.8,-9.2,'Infrastructure','Demo control','Hoopaad is the operations product family and owner of VibeCraft. Session interactions here are local synthetic simulations, not a connected agent runtime.','ai','ops')
];
const products=nodes.filter(n=>n.kind==='Product'&&n.id!=='core');products.forEach((n,i)=>{const a=i*2*Math.PI/9;n.u=8*Math.cos(a);n.v=8*Math.sin(a)});
const infra=nodes.filter(n=>n.kind==='Infrastructure');infra.forEach((n,i)=>{const a=i*2*Math.PI/8;n.u=14*Math.cos(a);n.v=14*Math.sin(a)});
for(const [i,id,name,sub,shape] of [[4,'cpu','CPU','Host compute','rack'],[5,'ram','RAM','Host memory','rack'],[6,'disk','Storage','Host disks','storage'],[7,'docker','Docker','Container runtime','rack']]){const a=i*2*Math.PI/8;nodes.push(n(id,name,sub,id.toUpperCase(),'#8099bb',14*Math.cos(a),14*Math.sin(a),'Infrastructure','Live status pending','Read-only host inventory','sync',shape))}
export const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
export const flowColors={data:'#27d699',ai:'#b271ff',sync:'#ffc555',external:'#58c5ff'};
export const edges=[
 ['gpu','ollama','sync','recorded','Local hardware → inference'],
 ['ollama','hermes','ai','recorded','Local model provider'],
 ['hermes','core','ai','recorded','Agent runtime and tools'],
 ['core','pi','data','recorded','Recorded API integration test'],
 ...['xi','psi','tau','theta','phi','iota','mu','delta'].map(id=>['core',id,byId[id].flow,'target','Target AI-driver/service contract']),
 ['pi','psi','sync','target','Data ingestion contract'],
 ['hoopaad','hermes','ai','demo','Simulated operator session']
].map(([a,b,flow,state,description])=>({a,b,flow,state,description}));
export const matrix=['pi','xi','psi','tau','theta','phi','iota','mu','delta'];
export const gates=['Discovered','License & ancestry','Proof of work','Operational tests','Maintainability & rollback','Independent AI-driver test'];
export const stages=['Not assessed','Discovery','License & ancestry','Proof of work','Operational','Maintainable','AI-driven'];
export const stageColors=['#8892a6','#8892a6','#8099bb','#ffc555','#27d699','#58c5ff','#b271ff'];
export const seedSessions=[
 {id:1,target:'pi',title:'Inspect RPC compatibility',status:'working'},
 {id:2,target:'ollama',title:'Test local model API',status:'working'},
 {id:3,target:'psi',title:'Review indexing contract',status:'waiting'},
 {id:4,target:'theta',title:'Review wallet driver',status:'working'},
 {id:5,target:'delta',title:'Check proof interface',status:'working'}
].map(x=>({...x,messages:[{role:'agent',text:'Simulation session created for '+x.title+'. No real agent connected.'}]}));
