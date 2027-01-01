// Coordination: view state, URL routing, events, startup.
const DTYPE=['Concept explanation','Technical question','Implementation challenge','Architecture scenario','Trade-off question','Implementation challenge'];
const ROUTES=['home','today','curriculum','roadmap','content','mastery','assessments','revision','adr','lab','design','journal','analytics','prefs','data','session'];
let current='home',sel=null,dom='',tp='',q='',flt='All',rq='',rf='',afilter='',msort=-1,area=0,aid=null,editing=false,reading=false,edit=null,preset=null,dsec=0,sid=null,stp=0,ans='',dim=0;
const page=()=>current,hashNow=()=>location.hash.slice(1);
// Routes are plain names: curriculum-10-2-1, design-<id>-s3, adr-<id>-edit, adr-new, session-10-2-1.
function parse(h){const cut=h.indexOf('-'),head=cut<0?h:h.slice(0,cut),rest=cut<0?'':h.slice(cut+1);if(!ROUTES.includes(head))return{ok:false,fallback:'home'};
current=head;edit=null;aid=null;editing=false;reading=false;sel=null;dom='';tp='';
const bad={ok:false,fallback:head};
if(head=='curriculum'||head=='session'){const [n,t,s]=rest.split('-'),d=CUR.find(x=>x.n==n);if(n&&!d)return bad;let id=null,topic='';
if(t!==undefined){topic=topics(d)[t];if(!topic)return bad;if(s!==undefined){id=d.subs.filter(x=>x.topic==topic)[s]?.id;if(!id)return bad}}
if(head=='curriculum'){dom=n||'';tp=topic;sel=id}else if(id){if(sid!=id){sid=id;ans=db.concepts[id]?.draft||'';stp=db.concepts[id]?.studied?1:0;const k=DIMS.findIndex(x=>!passed(id,x));dim=k<0?0:k}}else return{ok:false,fallback:'home'};return{ok:true}}
sid=null;if(!rest||head=='roadmap')return{ok:true};
if(head=='assessments'){if(!db.assess.some(a=>a.id==rest))return bad;aid=rest;return{ok:true}}
if(!M[head])return bad;const m=rest.match(/^(.*?)(?:-s(\d+)|-(edit))?$/),id=m[1];
