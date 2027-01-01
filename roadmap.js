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
const ready=all.filter(t=>t.state!='done'&&t.req.every(k=>by[k]?.state!='todo')).sort((a,b)=>(b.state=='active')-(a.state=='active')).slice(0,4);
const skills=all.flatMap(t=>t.subs).reduce((n,s)=>n+DIMS.filter(d=>passed(s.id,d)).length,0),total=ids().length*6,count=v=>all.filter(t=>t.state==v).length;
const href=t=>{const s=stageOf(t.key);return`#roadmap-${s.i}-${s.topics.findIndex(x=>x.key==t.key)}`},tl=k=>by[k]?`<a href="${href(by[k])}">${esc(by[k].name)}</a> <em>${rmWord[by[k].state]}</em>`:'';
const bar=(s)=>`<i class="an-bar"><i style="width:${s.done/s.subs.length*100}%"></i><i class="s" style="width:${s.started/s.subs.length*100}%"></i></i>`;
const stageNode=s=>{const later=s.state=='todo'&&s.req.some(k=>stages[k].state=='todo');return`<a class="rm-node rm-stage ${s.state}${later?' later':''}${s==sel?' sel':''}" href="#roadmap-${s.i}" data-k="${s.key}" data-req="${s.req.join('|')}">${icon(s.ic,s.state=='todo'?'':'on')}<span><b>${s.name}</b><em>${s.done} of ${s.subs.length} concepts complete</em>${nowKey&&stageOf(nowKey)==s?'<em class="rm-now">Studying now</em>':later?`<em>After ${s.req.map(k=>stages[k].name).join(' and ')}</em>`:''}</span>${bar(s)}</a>`};
const topicNode=t=>`<a class="rm-node ${t.state}${t==topic?' sel':''}" href="${href(t)}" data-k="${esc(t.key)}" data-req="${esc(t.req.join('|'))}">${topicIcon(t.name,t.state=='todo'?'':'on')}<span><b>${esc(t.name)}</b><em>${t.key==nowKey?'Studying now':rmWord[t.state]}, ${t.subs.filter(s=>mastered(s.id)).length}/${t.subs.length}</em></span></a>`;
const detail=topic?`<div id="rm-topic"><h3>${topicIcon(topic.name)}${esc(topic.name)}</h3>${topic.req.length?`<p class="rm-req">Suggested first: ${topic.req.map(tl).join(' ')}</p>`:'<p>No suggested prerequisite.</p>'}<ul class="an-rows rm-concepts">${topic.subs.map(s=>`<li><span><a href="#${path(s.id)}">${esc(s.name)}</a><em>${rmWord[rmState([s])]}, ${DIMS.filter(d=>passed(s.id,d)).length} of 6 skills${LESSONS[s.topic+'/'+s.name]?', written lesson':''}</em></span><button data-start="${esc(s.id)}">Study</button></li>`).join('')}</ul></div>`:'<p class="rm-hint">Select a topic to see its concepts, lessons and prerequisites.</p>';
const months=[...Array(6)].map((_,i)=>{const d=new Date(today()+'T12:00');d.setDate(1);d.setMonth(d.getMonth()-5+i);const m=d.toLocaleDateString('en-CA').slice(0,7);return[d.toLocaleDateString('en',{month:'short'}),new Set(db.events.filter(e=>e.type=='study'&&e.date.slice(0,7)<=m).map(e=>e.ref)).size]}),peak=Math.max(1,months[5][1]);
const sec=(h,p,body,id='')=>`<section class="an-s"${id}><header><h2>${h}</h2><p>${p}</p></header><div>${body}</div></section>`;
requestAnimationFrame(()=>{rmWatch?.disconnect();rmWatch=new ResizeObserver(es=>es.forEach(e=>rmDraw(e.target)));document.querySelectorAll('.rm-graph').forEach(g=>{rmDraw(g);rmWatch.observe(g)});if(si)$(topic?'#rm-topic':'#rm-stage')?.scrollIntoView()});
return`<div class="an rm"><div class="an-top"><div class="an-title"><div><h1>Engineering Roadmap</h1><p>The path through the curriculum, how topics connect, and where you are.</p></div></div><dl class="an-metrics">${[['Overall progress',(skills/total*100).toFixed(1)+'%','of all skills passed'],['Topics completed',count('done'),`of ${all.length}`],['In progress',count('active'),'topics'],['Remaining',count('todo'),'not started'],['Studying now',now?esc(name(now)):'Nothing yet',now?esc(ALL[now].topic):'Open a topic to begin']].map(([k,v,t])=>`<div><dt>${k}</dt><dd>${v}</dd><dd>${t}</dd></div>`).join('')}</dl></div>
<section class="rm-full"><h2>Learning path</h2><p>Lines show a suggested order; nothing is locked. Teal means started, dashed means an earlier stage is untouched.</p>${rmGraph(stages.map(s=>({...s})),stageNode)}</section>
<section class="rm-full" id="rm-stage"><h2>${sel.name}</h2><p>${sel.done} completed, ${sel.started} in progress, ${sel.subs.length-sel.done-sel.started} remaining concepts.</p>${rmGraph(sel.topics.map(t=>({...t,view:t})),n=>topicNode(n.view))}${detail}</section>
${sec('Up next','Unfinished topics whose suggested prerequisites you have started.',`<ul class="an-rows">${ready.map(t=>`<li><span>${tl(t.key)}</span><span>${stageOf(t.key).name}</span></li>`).join('')}</ul>`)}
${sec('Progress over time','Concepts logged as studied, running total over six months.',months[5][1]?`<div class="an-cols">${months.map(([m,n])=>`<i style="height:${n/peak*100}%" title="${m}: ${n} concepts"></i>`).join('')}</div><div class="an-axis">${months.map(([m,n])=>`<span>${m} ${n}</span>`).join('')}</div>`:'<p>Appears after you study your first concept.</p>')}</div>`};
