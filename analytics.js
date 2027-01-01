// Analytics page. Read-only: every figure is derived from saved records.
let anRange=90,anSort='high';
V.analytics=()=>{
const now=today(),fmt=(d,o={day:'numeric',month:'short'})=>new Date(d+'T12:00').toLocaleDateString('en-GB',o);
const dates=[...db.events,...db.assess].map(x=>x.date).filter(d=>d&&d<=now).sort(),from=anRange?today(1-anRange):dates[0]||now;
const inR=d=>d>=from&&d<=now,events=db.events.filter(e=>inR(e.date)),perDay={};db.events.forEach(e=>perDay[e.date]=(perDay[e.date]||0)+1);
const all=ids(),pc=(a,b)=>b?a/b*100:0,show=p=>(p>0&&p<10?p.toFixed(1):Math.round(p))+'%';
const doms=CUR.map(d=>{const o={n:d.n,name:d.name,total:d.subs.length,skills:0,done:0,started:0,weak:0};d.subs.forEach(({id})=>{const k=DIMS.filter(x=>passed(id,x)).length;o.skills+=k;if(k==6)o.done++;else if(db.concepts[id]?.studied||historyOf(id).length)o.started++;if(isWeak(id))o.weak++});o.p=pc(o.skills,o.total*6);return o});
const sum=(a,k)=>a.reduce((n,x)=>n+x[k],0),skills=sum(doms,'skills'),max=all.length*6,done=sum(doms,'done'),started=sum(doms,'started'),explored=doms.filter(d=>d.done+d.started).length;
const studied=all.filter(i=>db.concepts[i]?.studied).length,active=new Set(events.map(e=>e.date)).size;
const sec=(t,p,body,extra='')=>`<section class="an-s"><header><h2>${t}</h2><p>${p}</p>${extra}</header><div>${body}</div></section>`,empty=t=>`<p class="an-empty">${t} <a href="#curriculum">Open Curriculum</a></p>`;
// Skills passed over time
const span=Math.max(1,Math.round((new Date(now+'T12:00')-new Date(from+'T12:00'))/864e5)),pts=[...Array(13)].map((_,i)=>{const d=addDays(from,Math.round(span*i/12));return[d,passedBy(d).filter(a=>ALL[a.cid]).length]});
const top=Math.max(4,...pts.map(p=>p[1])),xy=pts.map((p,i)=>[i*50,150-p[1]/top*135]),line=xy.map(p=>p.join(',')).join(' ');
const trend=db.assess.some(a=>a.type!='Self-evaluation')?`<div class="an-plot"><span>${top}</span><svg viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="Skills passed rose or fell from ${pts[0][1]} to ${pts[12][1]}"><path class="g" d="M0 15H600M0 82H600M0 150H600"/><polygon points="0,150 ${line} 600,150"/><polyline points="${line}"/></svg>${xy.map((p,i)=>`<i style="left:${p[0]/6}%;top:${p[1]/1.5}%" title="${fmt(pts[i][0])}: ${pts[i][1]} skills passed"></i>`).join('')}</div><div class="an-axis"><span>${fmt(from)}</span><span>Today</span></div>`:empty('Your trend starts with your first assessment.');
// Heatmap: 53 calendar weeks
const offset=new Date(now+'T12:00').getDay(),cells=[...Array(53*7)].map((_,i)=>{const d=today(i-(52*7+offset)),c=perDay[d]||0;return d>now?'<i class="off"></i>':`<i class="l${Math.min(4,Math.ceil(c/2))}${inR(d)?'':' dim'}" title="${fmt(d)}: ${c} recorded"></i>`}).join('');
// Volume bars: daily, weekly or monthly to suit the range
let buckets;if(anRange==30||anRange==90){const size=anRange==30?1:7,n=Math.ceil(anRange/size);buckets=[...Array(n)].map((_,i)=>{const end=today(-(n-1-i)*size),start=addDays(end,1-size);return[fmt(end),events.filter(e=>e.date>=start&&e.date<=end).length]})}
else{const d=new Date(now+'T12:00'),first=new Date(from+'T12:00'),n=anRange?12:Math.min(24,(d.getFullYear()-first.getFullYear())*12+d.getMonth()-first.getMonth()+1);buckets=[...Array(n)].map((_,i)=>{const m=new Date(d.getFullYear(),d.getMonth()-(n-1-i),1,12).toLocaleDateString('en-CA').slice(0,7);return[fmt(m+'-15',{month:'short',year:'2-digit'}),events.filter(e=>e.date.startsWith(m)).length]})}
const peak=Math.max(1,...buckets.map(b=>b[1])),unit=anRange==30?'Daily':anRange==90?'Weekly':'Monthly';
// Domains
const order={high:(a,b)=>b.p-a.p||b.started-a.started,low:(a,b)=>a.p-b.p||a.started-b.started,order:(a,b)=>a.n.localeCompare(b.n)};
const meter=(p,s=0)=>`<i class="an-bar"><i style="width:${p}%"></i><i class="s" style="width:${s}%"></i></i>`;
const rows=[...doms].sort(order[anSort]).map(d=>`<li><a href="#curriculum-${d.n}">${esc(d.name)}</a>${meter(pc(d.done,d.total),pc(d.started,d.total))}<b>${show(d.p)}</b><em>${d.done}/${d.total} complete${d.weak?`, ${d.weak} weak`:''}</em></li>`).join('');
