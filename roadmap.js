// Roadmap: a read-only view over the curriculum and saved progress.
// The curriculum records no prerequisites, so the order below is a suggested one. Nothing is locked.
const STAGE=[['Programming foundations','code',['03'],[]],['Computer science foundations','chip',['01'],[]],['Networking and APIs','network',['02','04'],[1]],['Backend development','blocks',['05'],[0,2]],['Database engineering','database',['06','07'],[0,1]],['Caching and Redis','layers',['08'],[4]],['Asynchronous processing','queue',['09'],[3,4]],['Distributed systems','nodes',['10'],[5,6]],['System design','tree',['11'],[7]],['Security and identity','shield',[],[3]],['Testing, reliability and observability','pulse',[],[3]],['Performance engineering','gauge',[],[4,10]],['Delivery and infrastructure','cloud',['18','19','20'],[9,10]],['Advanced backend','spark',['21','22'],[4,8]]];
// Domain numbers for the security and quality stages.
STAGE[9][2]=['12','13'];STAGE[10][2]=['14','15','16'];STAGE[11][2]=['17'];
const PRE=Object.fromEntries(`01|Concurrency<Processes and threads,Memory;I/O<Processes and threads;Linux tooling<I/O
02|Transport<Network fundamentals;Name resolution<Network fundamentals;HTTP<Transport,Name resolution;Transport security<Transport;Traffic components<HTTP;Real-time<HTTP
04|REST<02.HTTP;RPC<02.HTTP;GraphQL<REST;Contracts<REST,RPC;Request safety<REST;Asynchronous APIs<Request safety;Gateways<Contracts
05|Structural styles<Code design;Domain modeling<Code design;Request lifecycle<02.HTTP,Code design;Background work<Request lifecycle;Common capabilities<Request lifecycle
06|SQL<Modeling;Indexing<SQL;Query performance<Indexing;Transactions<SQL;Operations<Transactions;Scaling<Query performance,Operations
07|Data models<06.Modeling;Search engines<Data models;Analytical stores<Data models;Vector stores<Data models;Storage engine internals<06.Indexing;Datastore selection<Data models
08|Patterns<Layers;Invalidation<Patterns;Failure modes<Invalidation;Cache operations<Failure modes;Redis or Valkey<Patterns
09|Delivery<Models;Consumers<Delivery;Failure handling<Consumers;Event design<Models;Patterns<Failure handling,Event design;Brokers<Consumers
10|Time and ordering<Failure model;Consistency<Time and ordering;Replication<Consistency;Partitioning<Replication;Consensus<Replication;Coordination<Consensus;Distributed transactions<Consensus,09.Patterns
11|Scaling<Requirements;Traffic management<Scaling;Service topology<Scaling;Global design<Traffic management,10.Replication;Reusable building blocks<Service topology;Evolution<Service topology
12|Resilience patterns<Targets;Availability<Targets;Recovery<Availability;Verification<Resilience patterns,Recovery
13|Sessions<Credentials;Tokens<Credentials;OAuth<Tokens;Federation<OAuth;Authorization models<Sessions;Machine identity<Tokens
14|Secure design<Web and API risks;Secrets<Cryptography;Data protection<Cryptography;Defense and detection<Secure design
15|Techniques<Test levels;Test environments<Test levels;Non-functional testing<Test environments
16|Metrics<Logging;Tracing<Logging;Instrumentation<Metrics,Tracing;Alerting<Metrics;Investigation<Instrumentation
17|Profiling<Measurement;Optimization<Profiling;Capacity<Measurement
18|Kubernetes<Containers;Serverless<Cloud primitives;Infrastructure as code<Cloud primitives;Cost<Cloud primitives
19|CD<CI;Release strategies<CD;Release safety<Release strategies
21|Stream processing<Pipelines;Data quality<Pipelines
22|Retrieval<Model APIs;Production concerns<Model APIs;Agent systems<Retrieval`.split('\n').flatMap(l=>{const [n,r]=l.split('|');return r.split(';').map(x=>{const [t,p]=x.split('<');return[n+'.'+t,p.split(',').map(q=>/^\d\d\./.test(q)?q:n+'.'+q)]})}));
const rmState=a=>a.every(s=>mastered(s.id))?'done':a.some(s=>db.concepts[s.id]?.studied||historyOf(s.id).length)?'active':'todo';
const rmWord={done:'Completed',active:'In progress',todo:'Not started'};
let rmWatch;
function rmDraw(g){const svg=g.querySelector(':scope>svg'),b=g.getBoundingClientRect(),at={};g.querySelectorAll('[data-k]').forEach(n=>at[n.dataset.k]=n);
svg.innerHTML=Object.values(at).flatMap(n=>(n.dataset.req||'').split('|').filter(k=>at[k]).map(k=>{const p=at[k].getBoundingClientRect(),q=n.getBoundingClientRect(),x=p.left+p.width/2-b.left,y=p.bottom-b.top,X=q.left+q.width/2-b.left,Y=q.top-b.top,m=(y+Y)/2;return`<path data-a="${esc(k)}" data-b="${esc(n.dataset.k)}" class="${at[k].classList.contains('todo')?'':'on'}" d="M${x} ${y}C${x} ${m} ${X} ${m} ${X} ${Y}"/>`})).join('');
const light=k=>svg.querySelectorAll('path').forEach(p=>p.classList.toggle('hi',p.dataset.a==k||p.dataset.b==k));
Object.values(at).forEach(n=>{n.onpointerenter=n.onfocus=()=>light(n.dataset.k);n.onpointerleave=n.onblur=()=>light()})}
// nodes: {key,req,...}; rows are dependency depth, so every connector runs downwards.
function rmGraph(nodes,render){const by=Object.fromEntries(nodes.map(n=>[n.key,n])),depth=n=>n.tier??(n.tier=Math.max(0,...n.req.filter(k=>by[k]).map(k=>depth(by[k])+1))),tiers=[];nodes.forEach(n=>(tiers[depth(n)]||(tiers[depth(n)]=[])).push(n));
return`<div class="rm-graph"><svg aria-hidden="true"></svg>${tiers.map(t=>`<div class="rm-tier">${t.map(render).join('')}</div>`).join('')}</div>`}
V.roadmap=()=>{
const [,si,ti]=hashNow().split('-'),list=a=>a.flatMap(n=>{const d=CUR.find(x=>x.n==n);return topics(d).map(t=>({key:n+'.'+t,name:t,d,subs:d.subs.filter(s=>s.topic==t)}))});
const stages=STAGE.map(([name,ic,doms,req],i)=>{const t=list(doms),subs=t.flatMap(x=>x.subs);return{key:String(i),i,name,ic,req:req.map(String),topics:t,subs,state:rmState(subs),done:subs.filter(s=>mastered(s.id)).length,started:subs.filter(s=>rmState([s])=='active').length}});
const all=stages.flatMap(s=>s.topics),by=Object.fromEntries(all.map(t=>[t.key,t])),stageOf=k=>stages.find(s=>s.topics.some(t=>t.key==k));
all.forEach(t=>{t.req=PRE[t.key]||[];t.state=rmState(t.subs)});
const now=[...db.events].reverse().find(e=>ALL[e.ref]&&!mastered(e.ref))?.ref,nowKey=now&&ALL[now].d.n+'.'+ALL[now].topic;
const sel=stages[+si]||(nowKey&&stageOf(nowKey))||stages[0],topic=si&&ti!==undefined?sel.topics[+ti]:null;
