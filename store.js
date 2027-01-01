// Data layer: user progress only. Swap load/save for API calls when a backend exists.
const KEY='bep-v1',today=(n=0)=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA'),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=()=>({v:1,settings:{lang:'Generic',intervals:[1,3,7,14,30,90],theme:'light'},concepts:{},assess:[],events:[],records:{adr:[],lab:[],design:[],journal:[]}});
const KINDS=['adr','lab','design','journal'],valid=x=>x&&x.v===1&&x.concepts&&x.settings&&Array.isArray(x.assess)&&Array.isArray(x.events)&&x.records&&KINDS.every(k=>Array.isArray(x.records[k]));
let db=blank(),raw=null;try{raw=localStorage.getItem(KEY);if(raw){const x=JSON.parse(raw);if(!valid(x))throw 0;db=x}}catch(e){try{if(raw)localStorage.setItem(KEY+'-unreadable',raw)}catch(_){}}
let onSave=()=>{},backend=null;
function save(){if(backend){backend();return true}let ok=true;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){ok=false}onSave(ok);return ok}
function reload(text){try{const x=JSON.parse(text);if(!valid(x))return false;db=x;return true}catch(e){return false}}
const addDays=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
// Rejects a whole backup rather than silently dropping part of it.
function checkBackup(x){const day=v=>v===undefined||v===''||/^\d{4}-\d\d-\d\d$/.test(v),id=v=>/^[\w-]+$/.test(v),uniq=a=>new Set(a.map(y=>y.id)).size==a.length,recs=KINDS.flatMap(k=>x.records[k]);
if(!(x.assess.every(a=>id(a.id)&&ALLOWED.includes(a.result)&&a.date&&day(a.date)&&typeof a.cid=='string')&&uniq(x.assess)&&recs.every(r=>id(r.id)&&typeof r.title=='string'&&day(r.updated))&&uniq(recs)&&x.events.every(e=>day(e.date))&&Object.values(x.concepts).every(c=>day(c.next)&&day(c.studied)&&day(c.assessed))&&x.settings.intervals?.every(n=>n>0)))throw new Error('Invalid records')}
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
function migrate(){db.records.design.forEach(r=>[['Requirements gathering','Problem statement'],['Trade-off evaluation','Trade-off analysis']].forEach(([a,b])=>[a,a+' status'].forEach((k,i)=>{const n=i?b+' status':b;if(k in r){if(!r[n]||r[n]=='Not started')r[n]=r[k];delete r[k]}})))}
migrate();
