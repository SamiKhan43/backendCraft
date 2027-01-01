// One icon set for domains and topics: 24px grid, 1.6 stroke, round caps, no fills. No CDN needed.
const C=(x,y,r=2)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`,R=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}z`;
const G={
chip:R(6,6,12,12)+R(10,10,4,4)+'M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3',
threads:'M7 4c4 4-4 12 0 16M12 4c4 4-4 12 0 16M17 4c4 4-4 12 0 16',
memory:R(3,7,18,9)+'M7 10v3M12 10v3M17 10v3M6 16v3M10 16v3M14 16v3M18 16v3',
swap:'M4 8h15l-4-4M20 16H5l4 4',branch:C(6,5)+C(6,19)+C(18,7)+'M6 7v10M18 9c0 5-6 5-11 8',
tree:R(9,3,6,5)+R(3,16,6,5)+R(15,16,6,5)+'M12 8v4M6 16v-4h12v4',terminal:R(3,4,18,16)+'M7 9l3 3-3 3M13 15h4',
network:C(12,5)+C(5,18)+C(19,18)+'M11 7l-5 9M13 7l5 9M7 18h10',nodes:C(12,12,3)+C(4,5)+C(20,5)+C(4,19)+C(20,19)+'M6 6l4 4M18 6l-4 4M6 18l4-4M18 18l-4-4',
globe:C(12,12,9)+'M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',signpost:'M12 3v18M12 5h7l2 3-2 3h-7M12 13H5l-2 2 2 3h7',
lock:R(5,11,14,10)+'M8 11V7a4 4 0 0 1 8 0v4',shield:'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z',
key:C(8,15,4)+'M11 12l9-9M16 7l3 3',ticket:'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
user:C(12,8,4)+'M4 21c1-8 15-8 16 0',pulse:'M3 12h4l3-8 4 16 3-8h4',code:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
braces:'M9 4c-5 0-1 7-5 8 4 1 0 8 5 8M15 4c5 0 1 7 5 8-4 1 0 8-5 8',doc:'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
layers:'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',blocks:R(3,13,8,8)+R(13,13,8,8)+R(8,3,8,8),
database:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
table:R(3,4,18,16)+'M3 10h18M3 15h18M10 4v16',search:C(11,11,7)+'M16 16l5 5',box:'M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10',
chart:'M4 3v17h17M8 16v-5M13 16V7M18 16v-8',vector:C(5,19)+'M7 17L19 5M10 5h9v9',refresh:'M20 11a8 8 0 0 0-14-5L4 8M4 3v5h5M4 13a8 8 0 0 0 14 5l2-2M20 21v-5h-5',
warning:'M12 3l10 18H2zM12 10v5M12 18v.100',wrench:'M14 6a5 5 0 0 0-6 7l-5 5 3 3 5-5a5 5 0 0 0 7-6l-3 3-4-4z',
queue:R(3,7,5,10)+R(10,7,5,10)+'M17 12h5l-3-3M22 12l-3 3',send:'M21 3L3 10l7 4 4 7zM10 14L21 3',inbox:'M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5',
bell:'M6 17V10a6 6 0 0 1 12 0v7l2 1H4zM10 21h4',clock:C(12,12,9)+'M12 7v5l4 2',scale:'M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6zM8 21h8',
copy:R(8,8,13,13)+'M16 8V3H3v13h5',split:R(3,3,18,18)+'M12 3v18M3 12h9',check:C(12,12,9)+'M8 12l3 3 5-6',
flask:'M9 3h6M10 3v6l-6 11h16L14 9V3M7 15h10',target:C(12,12,9)+C(12,12,5)+C(12,12,1),gauge:'M4 18a9 9 0 1 1 16 0M12 14l5-5',
list:'M9 6h12M9 12h12M9 18h12M4 6h.100M4 12h.100M4 18h.100',cloud:'M7 19a5 5 0 0 1 0-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8z',
server:R(3,4,18,7)+R(3,13,18,7)+'M7 7.500h.100M7 16.500h.100',rocket:'M12 15l-3-3c2-6 6-9 11-9 0 5-3 9-8 12zM9 12H4l3-4h5M12 15v5l4-3v-5M4 20l3-3',
coin:C(12,12,9)+'M15 9c-2-2-6-1-6 1s6 2 6 4-4 3-6 1M12 6v12',people:C(9,8,3)+C(17,10)+'M3 20c1-7 11-7 12 0M15 16c3-2 6 0 6 3',
spark:'M12 3l2.500 6.500L21 12l-6.500 2.500L12 21l-2.500-6.500L3 12l6.500-2.500z',filter:'M3 4h18l-7 9v7l-4-2v-5z',bot:R(4,8,16,12)+'M12 4v4M8 13h.100M16 13h.100M9 17h6'};
const DOMAIN_ICONS='chip network code braces blocks database box layers queue nodes tree shield key lock flask pulse gauge cloud rocket wrench filter spark'.split(' ');
const TOPIC_ICONS=Object.fromEntries(`Processes and threads=threads,Memory=memory,I/O=swap,Concurrency=split,Data structures in practice=tree,Linux tooling=terminal,Network fundamentals=network,Transport=send,Name resolution=signpost,HTTP=globe,Transport security=lock,Traffic components=server,Real-time=pulse,Version control=branch,Language depth=code,Runtime=chip,Concurrency models=split,Dependencies=box,REST=globe,RPC=swap,GraphQL=nodes,Contracts=doc,Request safety=shield,Asynchronous APIs=clock,Gateways=filter,Code design=code,Structural styles=blocks,Domain modeling=tree,Request lifecycle=refresh,Background work=clock,Common capabilities=box,Modeling=tree,SQL=table,Indexing=list,Query performance=gauge,Transactions=check,Operations=wrench,Scaling=copy,Data models=braces,Search engines=search,Object and block storage=box,Analytical stores=chart,Vector stores=vector,Storage engine internals=chip,Datastore selection=scale,Layers=layers,Patterns=blocks,Invalidation=refresh,Failure modes=warning,Cache operations=wrench,Redis or Valkey=database,Models=queue,Delivery=send,Consumers=inbox,Failure handling=warning,Event design=bell,Brokers=server,Failure model=warning,Time and ordering=clock,Consistency=check,Replication=copy,Partitioning=split,Consensus=people,Coordination=network,Distributed transactions=swap,Requirements=list,Traffic management=filter,Service topology=nodes,Global design=globe,Reusable building blocks=blocks,Evolution=branch,Targets=target,Resilience patterns=shield,Availability=server,Recovery=refresh,Lifecycle=clock,Verification=check,Credentials=key,Sessions=clock,Tokens=ticket,OAuth=swap,Federation=nodes,Authorization models=lock,Machine identity=bot,Web and API risks=warning,Secure design=shield,Cryptography=lock,Secrets=key,Supply chain=box,Defense and detection=search,Data protection=database,Test levels=layers,Techniques=flask,Test environments=server,Non-functional testing=gauge,Code quality=code,Logging=doc,Metrics=chart,Tracing=branch,Instrumentation=pulse,Alerting=bell,Investigation=search,Measurement=gauge,Profiling=chart,Optimization=wrench,Capacity=scale,Containers=box,Kubernetes=nodes,Cloud primitives=cloud,Serverless=spark,Infrastructure as code=code,Cost=coin,CI=check,CD=rocket,Release strategies=split,Release safety=shield,Incidents=warning,Operational readiness=check,Documentation=doc,Collaboration=people,Pipelines=queue,Stream processing=swap,Data quality=filter,Model APIs=braces,Retrieval=search,Production concerns=gauge,Agent systems=bot`.split(',').map(x=>x.split('=')));
const icon=(g,cls='')=>`<i class="ic ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${G[g]||G.doc}"/></svg></i>`;
const domainIcon=(d,c)=>icon(DOMAIN_ICONS[+d.n-1],'dom '+(c||'')),topicIcon=(t,c)=>icon(TOPIC_ICONS[t]||(/runtime|JVM/.test(t)?'chip':/concurrency/.test(t)?'split':/toolchain/.test(t)?'box':'code'),c);
