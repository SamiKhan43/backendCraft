// Data layer: user progress only. Swap load/save for API calls when a backend exists.
const KEY='bep-v1',today=(n=0)=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA'),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=()=>({v:1,settings:{lang:'Generic',intervals:[1,3,7,14,30,90],theme:'light',bookmarks:[]},concepts:{},assess:[],events:[],records:{adr:[],lab:[],design:[],journal:[]}});
const KINDS=['adr','lab','design','journal'],validBookmarks=x=>x===undefined||(Array.isArray(x)&&x.every(id=>typeof id=='string'&&id.length<=256)),valid=x=>x&&x.v===1&&x.concepts&&x.settings&&validBookmarks(x.settings.bookmarks)&&Array.isArray(x.assess)&&Array.isArray(x.events)&&x.records&&KINDS.every(k=>Array.isArray(x.records[k]));
let db=blank(),raw=null;try{raw=localStorage.getItem(KEY);if(raw){const x=JSON.parse(raw);if(!valid(x))throw 0;db=x}}catch(e){try{if(raw)localStorage.setItem(KEY+'-unreadable',raw)}catch(_){}}
let onSave=()=>{},backend=null;
function save(){if(backend){backend();return true}let ok=true;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){ok=false}onSave(ok);return ok}
function reload(text){try{const x=JSON.parse(text);if(!valid(x))return false;db=x;return true}catch(e){return false}}
const addDays=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
// Rejects a whole backup rather than silently dropping part of it.
function checkBackup(x){const day=v=>v===undefined||v===''||/^\d{4}-\d\d-\d\d$/.test(v),id=v=>/^[\w-]+$/.test(v),uniq=a=>new Set(a.map(y=>y.id)).size==a.length,recs=KINDS.flatMap(k=>x.records[k]);
if(!(validBookmarks(x.settings.bookmarks)&&x.assess.every(a=>id(a.id)&&ALLOWED.includes(a.result)&&a.date&&day(a.date)&&typeof a.cid=='string')&&uniq(x.assess)&&recs.every(r=>id(r.id)&&typeof r.title=='string'&&day(r.updated))&&uniq(recs)&&x.events.every(e=>day(e.date))&&Object.values(x.concepts).every(c=>day(c.next)&&day(c.studied)&&day(c.assessed))&&x.settings.intervals?.every(n=>n>0)))throw new Error('Invalid records')}
const ALLOWED=[0,1,2];
const log=(type,ref,text)=>db.events.push({date:today(),type,ref,text});
const concept=id=>db.concepts[id]||(db.concepts[id]={});
function schedule(c){const i=db.settings.intervals;c.next=today(i[Math.min(c.step||0,i.length-1)])}
// Schedule = assessment history (after the last lapse), counted from the latest assessment or review.
function reschedule(cid){const c=concept(cid),all=db.assess.filter(a=>a.cid==cid),h=all.filter(a=>a.type!='Self-evaluation'),days={};h.filter(a=>!c.lapsed||a.date>c.lapsed).forEach(a=>days[a.date]=Math.min(a.result,days[a.date]??2));c.step=Object.values(days).reduce((s,r)=>r==2?s+1:r==1?s:0,0);c.assessed=all.at(-1)?.date;const last=h.at(-1)?.date;c.revise=h.at(-1)?.result==0&&!(c.reviewed>=last);const from=[last,c.reviewed].filter(Boolean).sort().at(-1)||c.studied;if(from){const i=db.settings.intervals;c.next=addDays(from,i[Math.min(c.step,i.length-1)])}else delete c.next}
function review(cid,ok){const c=concept(cid);c.reviewed=today();c.revise=false;if(!ok){c.lapsed=today();c.step=0}schedule(c);log('revision',cid,ok?'Remembered':'Forgot');save()}
function updateAssessment(id,f){const a=db.assess.find(x=>x.id==id);if(!a)return;Object.assign(a,f,{edited:today()});reschedule(a.cid);save()}
function addAssessment(a){const id=uid();db.assess.push({id,date:today(),...a});reschedule(a.cid);log('assessment',a.cid,a.type);db.events.at(-1).aid=id;save()}
function removeAssessment(id){const a=db.assess.find(x=>x.id==id);if(!a)return;db.assess=db.assess.filter(x=>x!=a);db.events=db.events.filter(e=>e.aid!=id);reschedule(a.cid);save()}
// Additive migration: renames two design stages; nothing is dropped.
function migrate(){if(!('bookmarks'in db.settings))db.settings.bookmarks=[];db.records.design.forEach(r=>[['Requirements gathering','Problem statement'],['Trade-off evaluation','Trade-off analysis']].forEach(([a,b])=>[a,a+' status'].forEach((k,i)=>{const n=i?b+' status':b;if(k in r){if(!r[n]||r[n]=='Not started')r[n]=r[k];delete r[k]}})))}
migrate();
// Latest and previous result per dimension. Self-evaluations never count as evidence.
let cache=null,cacheFor=null,cacheLen=-1;const historyOf=id=>{if(cacheFor!==db.assess||cacheLen!=db.assess.length){cache={};cacheFor=db.assess;cacheLen=db.assess.length;db.assess.forEach(a=>(cache[a.cid]||(cache[a.cid]=[])).push(a))}return cache[id]||[]};
function dims(id){const d={};historyOf(id).filter(a=>a.type!='Self-evaluation').forEach(a=>{d[a.dim]={now:a.result,prev:d[a.dim]?.now}});return d}
const isWeak=id=>Object.values(dims(id)).some(x=>x.now<2),declining=id=>Object.values(dims(id)).some(x=>x.now<x.prev);
const isDue=id=>{const c=db.concepts[id];return !!c&&(c.revise||c.next<=today())};
function importData(x){if(x.app=='bmi-v1'){const n=['','Conceptual','Implemented','Production-ready'];for(const id in x.r)if(x.r[id].l)Object.assign(concept(id),{self:n[x.r[id].l],notes:x.r[id].n||''});db.settings.lang=x.lang||'Generic'}
else if(valid(x)){checkBackup(x);try{localStorage.setItem(KEY+'-before-import',JSON.stringify(db))}catch(e){}db=x}else throw new Error('Not a backup file');migrate();save()}
const DIMS=['Conceptual understanding','Internal mechanisms','Practical implementation','Architectural application','Trade-off understanding','Independent problem solving'];
const TYPES={'Concept explanation':'Explain %s without notes: what it does and how it works.','Technical question':'What goes wrong with %s under load or failure, and how would you detect it?','Architecture scenario':'A service is growing 10×. Where does %s matter, and what would you change?','Implementation challenge':'Build a minimal working example of %s, with a test, without a guide.','Trade-off question':'When would you avoid %s? Name an alternative and what you give up.','Self-evaluation':'How well do you think you know %s?'};
const RES=['Failed','Partial','Passed'],STAGES=['Problem statement','Functional requirements','Non-functional requirements','Capacity estimation','API design','Database design','High-level architecture','Component design','Bottleneck analysis','Failure scenarios','Scalability','Trade-off analysis','Final review'];
let CUR=[],ALL={};
function build(){CUR=[];ALL={};let d,n=0;TAX.replace('@',LANG[db.settings.lang]).split('\n').forEach(l=>{if(l[0]=='#'){CUR.push(d={n:String(++n).padStart(2,'0'),name:l.slice(1),subs:[]});return}const [t,s]=l.split(':');s.split(';').forEach(x=>{const o={id:d.n+'/'+t+'/'+x,name:x,topic:t,d};d.subs.push(o);ALL[o.id]=o})})}
const ids=()=>Object.keys(ALL),name=id=>ALL[id]?.name||id.split('/').pop();
// Schema-driven record modules. "Label|a,b,c" is a select; everything else is a text area.
const M={design:['System design','Title',['Status|Active,Assessed',...STAGES.flatMap(s=>[s,s+' status|Not started,Draft,Done']),'Linked concept','Decisions','Diagram and reference links','Assessment result']],
adr:['Architecture lab','Decision title',['Review status|Proposed,Accepted,Revisit,Superseded','Problem and context','Requirements','Considered alternatives','Chosen approach','Reasons','Advantages','Disadvantages','Consequences','When to reconsider','Linked concept']],
lab:['Engineering lab','Name',['Domain|@','Status|Planned,In progress,Done','Concepts involved','Requirements','Technical specifications','Architecture','Database schema','Milestones','Problem','Technical decisions','Performance investigations','Failure scenarios','Retrospective','Testing approach','Repository URL','Technical difficulties','Testing status|None,Partial,Passing','Lessons learned','Independent implementation|Not assessed,Followed a guide,Needed some help,Fully independent','Linked concept']],
journal:['Journal','Title',['Category|Discovery,Debugging lesson,Architecture mistake,Insight,Database design,API documentation,Debugging investigation,Project experience,Trade-off,Implementation','Linked concept','Entry']]};
const EX=['Rate Limiter','Distributed Cache','Job Queue','URL Shortener','Connection Pool','Real-time Leaderboard','Notification Service'];
const topics=d=>[...new Set(d.subs.map(s=>s.topic))];
const path=id=>{const s=ALL[id];return s?`curriculum-${s.d.n}-${topics(s.d).indexOf(s.topic)}-${s.d.subs.filter(x=>x.topic==s.topic).indexOf(s)}`:'curriculum'};
function studyConcept(id){const c=concept(id);c.studied=today();schedule(c);log('study',id);save()}
function saveRecord(kind,id,values){const l=db.records[kind],old=l.find(x=>x.id==id),r={...old,...values,id:old?old.id:uid(),updated:today()};if(!r.title?.trim())return null;
if(!old){l.push(r);log(M[kind][0].toLowerCase(),r['Linked concept'],r.title)}else l[l.indexOf(old)]=r;save();return r}
function deleteRecord(kind,id){db.records[kind]=db.records[kind].filter(x=>x.id!=id);save()}
function setDesignField(id,k,v){const r=db.records.design.find(x=>x.id==id);if(!r)return;if(k.endsWith(' status')&&v=='Done'&&r[k]!='Done')log('design stage',null,r.title+': '+k.slice(0,-7));r[k]=v;r.updated=today();save()}
function pruneDesigns(keep){const l=db.records.design,n=l.filter(r=>r.id==keep||r.title!='Untitled design'||Object.keys(r).some(k=>!['id','title','updated','at'].includes(k)&&r[k]));if(n.length!=l.length){db.records.design=n;save()}}
