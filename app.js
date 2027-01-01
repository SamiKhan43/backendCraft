// Coordination: view state, URL routing, events, startup.
const DTYPE=['Concept explanation','Technical question','Implementation challenge','Architecture scenario','Trade-off question','Implementation challenge'];
const ROUTES=['home','today','curriculum','library','roadmap','content','mastery','assessments','revision','adr','lab','design','journal','analytics','prefs','data','session'];
let current='home',sel=null,dom='',tp='',q='',flt='All',rq='',rf='',afilter='',msort=-1,area=0,aid=null,editing=false,reading=false,edit=null,preset=null,dsec=0,sid=null,stp=0,ans='',dim=0;
const page=()=>current,hashNow=()=>location.hash.slice(1);
// Routes are plain names: curriculum-10-2-1, design-<id>-s3, adr-<id>-edit, adr-new, session-10-2-1.
function parse(h){const cut=h.indexOf('-'),head=cut<0?h:h.slice(0,cut),rest=cut<0?'':h.slice(cut+1);if(!ROUTES.includes(head))return{ok:false,fallback:'home'};
current=head;edit=null;aid=null;editing=false;reading=false;sel=null;dom='';tp='';
const bad={ok:false,fallback:head};
if(head=='library'){sid=null;const demo=rest.match(/^demo-(eventloop|request|cache|cpu|program|http|tcp|schedule|btree)$/);if(demo){libraryDemoId=demo[1];resetLibraryDemo(libraryDemoId);return{ok:true}}
libraryDemoId='';resetLibraryDemo('');if(!rest)return{ok:true};const [n,t,s]=rest.split('-'),d=CUR.find(x=>x.n==n);if(!d)return bad;let topic='';
if(t!==undefined){topic=topics(d)[t];if(!topic)return bad;if(s!==undefined){sel=d.subs.filter(x=>x.topic==topic)[s]?.id;if(!sel)return bad}}
dom=n;tp=topic;return{ok:true}}
if(head=='curriculum'||head=='session'){const [n,t,s]=rest.split('-'),d=CUR.find(x=>x.n==n);if(n&&!d)return bad;let id=null,topic='';
if(t!==undefined){topic=topics(d)[t];if(!topic)return bad;if(s!==undefined){id=d.subs.filter(x=>x.topic==topic)[s]?.id;if(!id)return bad}}
if(head=='curriculum'){dom=n||'';tp=topic;sel=id}else if(id){if(sid!=id){sid=id;ans=db.concepts[id]?.draft||'';stp=db.concepts[id]?.studied?1:0;const k=DIMS.findIndex(x=>!passed(id,x));dim=k<0?0:k}}else return{ok:false,fallback:'home'};return{ok:true}}
sid=null;if(!rest||head=='roadmap')return{ok:true};
if(head=='assessments'){if(!db.assess.some(a=>a.id==rest))return bad;aid=rest;return{ok:true}}
if(!M[head])return bad;const m=rest.match(/^(.*?)(?:-s(\d+)|-(edit))?$/),id=m[1];
if(id=='new'&&head!='design'){edit='new';return{ok:true}}
const r=db.records[head].find(x=>x.id==id);if(!r)return bad;edit=id;reading=!m[3];dsec=Math.min(STAGES.length-1,+(m[2]??r.at??0));return{ok:true}}
function apply(state){if(pal.open)pal.close();document.querySelectorAll('dialog:not(#pal)').forEach(d=>d.close());document.body.classList.remove('drawer');
let res=parse(hashNow()||'home');if(!res.ok){history.replaceState(null,'','#'+res.fallback);flash('That page or record is not available.',true);res=parse(res.fallback)}
if(current!='lab'&&current!='adr'&&current!='journal'||edit!='new')preset=null;
if(state){({q,flt,rq,rf,afilter,msort}=state)}
pruneDesigns(current=='design'?edit:null);render();$('#main').scrollTop=state?.y||0}
function go(h,replace){if(h==hashNow()){apply(null);return}
if(!replace)history.replaceState({q,flt,rq,rf,afilter,msort,y:$('#main').scrollTop},'',location.href);
history[replace?'replaceState':'pushState'](null,'','#'+h);q='';flt='All';rq='';rf='';apply(null)}
function start(id){sid=null;go('session-'+path(id).slice(11))}
function render(){const m=$('#main'),y=m.scrollTop;document.documentElement.dataset.theme='dark';document.body.classList.toggle('home-page',current=='home');document.body.classList.toggle('focus',current=='session');document.body.classList.toggle('rail',!!db.settings.rail);
$('#nav').style.display=current=='home'?'none':'';
$('#hdr').style.display=current=='home'?'none':'';
shell(current);m.dataset.page=current;m.innerHTML=M[current]?records(current):V[current]();
if(!['today','curriculum','analytics','roadmap'].includes(current)&&!edit)m.querySelector(':scope>h1')?.insertAdjacentHTML('afterend',`<p class="desc">${PAGES[current]?.[2]||''}</p>`);
document.title=current=='home'?'Backend Craft':m.querySelector('h1')?.textContent.trim()||PAGES[current]?.[0]||'Backend Craft';
labelTables(m);window.lucide?.createIcons();m.scrollTop=y}
const fields=()=>Object.fromEntries([...document.querySelectorAll('[data-r]')].map(x=>[x.dataset.r,x.value]));
function commit(){const r=saveRecord(current,edit,fields());if(!r){ask('Add a title first.','OK');return false}if(edit=='new'){edit=r.id;preset=null;history.replaceState(null,'',`#${current}-${r.id}-edit`)}return true}
function newRecord(kind){if(kind=='design'){const r=saveRecord('design',null,{title:'Untitled design'});go('design-'+r.id)}else go(kind+'-new')}
const study=id=>{studyConcept(id)};
function refreshLibrary(){const m=$('#main'),y=m.scrollTop;m.innerHTML=libraryView();window.lucide?.createIcons();m.scrollTop=y}
async function onClick(e){if(e.target==pal)return pal.close();
const stage=e.target.closest('[data-library-stage]');if(current=='library'&&stage){libraryActivateStage(stage.dataset.libraryStage);return render()}
if(document.body.classList.contains('drawer')&&!e.target.closest('#nav,[data-nav]'))document.body.classList.remove('drawer');
const t=e.target.closest('button,a,#export');if(!t){if(e.target==document.body){document.body.classList.remove('drawer');$('#hdr [data-nav]')?.setAttribute('aria-expanded','false')}return}const d=t.dataset;
if('themeToggle'in d){db.settings.theme=db.settings.theme=='dark'?'light':'dark';save();const dark=db.settings.theme=='dark',label=dark?'Switch to light mode':'Switch to dark mode';document.documentElement.dataset.theme=dark?'dark':'light';document.querySelectorAll('[data-theme-toggle]').forEach(b=>{const showLabel=!!b.querySelector('[data-theme-label]');b.setAttribute('aria-label',label);b.setAttribute('title',label);b.setAttribute('aria-pressed',String(dark));b.innerHTML=`<i data-lucide="${dark?'sun':'moon'}"></i>${showLabel?`<span data-theme-label>${label}</span>`:''}`});window.lucide?.createIcons();return}
const link=t.getAttribute('href');if(d.scroll){e.preventDefault();document.getElementById(d.scroll)?.scrollIntoView({behavior:'smooth',block:'start'});return}if(link==='#main'){e.preventDefault();$('#main')?.focus();$('#main')?.scrollIntoView({block:'start'});return}if(link?.startsWith('#')){e.preventDefault();if(!d.edit&&!d.c&&!d.dom)return go(link.slice(1))}
if('nav'in d){if(innerWidth<=800){const open=document.body.classList.toggle('drawer');t.setAttribute('aria-expanded',String(open))}else{db.settings.rail=!db.settings.rail;save();render()}return}
if(d.range!==undefined||d.dsort){const k=d.dsort?`[data-dsort="${d.dsort}"]`:`[data-range="${d.range}"]`;if(d.dsort)anSort=d.dsort;else anRange=+d.range;render();$(k)?.focus({preventScroll:true});return}
if(d.area){area=+d.area;return render()}
if('pal'in d)return openPal();if(d.hit)return go(hits[d.hit].to);
if('libraryBookmark'in d){libraryToggleBookmark(d.libraryBookmark);return render()}
if('libraryMore'in d){libraryMore=true;return refreshLibrary()}
if('libraryStep'in d){libraryAdvance(+d.libraryStep);return render()}
if('libraryFilter'in d){libraryFilter=d.libraryFilter;libraryShowAllTopics=false;return refreshLibrary()}
if('libraryAllTopics'in d){libraryShowAllTopics=!libraryShowAllTopics;return refreshLibrary()}
if('libraryUnwritten'in d){libraryShowUnwritten=true;return refreshLibrary()}
if('librarySection'in d){librarySectionNavOpen=true;libraryJumpSection(sel,+d.librarySection);render();document.querySelector('[data-library-section][aria-current="step"]')?.focus({preventScroll:true});return}
if('librarySectionStep'in d){librarySectionNavOpen=true;libraryStepSection(sel,+d.librarySectionStep);render();document.querySelector('[data-library-section][aria-current="step"]')?.focus({preventScroll:true});return}
if('librarySectionComplete'in d){libraryCompleteSection(sel);render();document.querySelector('[data-library-section-complete]')?.focus({preventScroll:true});return}
if(d.libraryMode){libraryProgramMode=d.libraryMode;librarySteps.program=0;return render()}
if(d.libraryPolicy){librarySchedulePolicy=d.libraryPolicy;libraryScheduleSegment=0;return render()}
if(d.librarySegment!==undefined){libraryScheduleSegment=+d.librarySegment;return render()}
if('libraryInsert'in d){libraryBtreeInserted=true;return render()}
if(d.quick)return newRecord(d.quick);if('new'in d)return newRecord(current);
if(d.c)return go(path(d.c));
if(d.dom)return go('curriculum-'+d.dom);
if(d.tp)return go(`curriculum-${dom}-${topics(CUR.find(x=>x.n==dom)).indexOf(d.tp)}`);
if(d.go)return go(d.go=='root'?'curriculum':'curriculum-'+dom);
if('close'in d)return go(path(sel).replace(/-\d+$/,''));
if(d.edit){const k=link.slice(1);return go(k+'-'+d.edit)}
if('write'in d)return go(`${current}-${edit}-edit`);
if('back'in d){preset=null;return go(current)}
if(d.make){const id=sel||sid;preset={title:name(id),'Linked concept':id};return go(d.make+'-new')}
if(d.start)return start(d.start);
if('pick'in d)return go('curriculum-'+$('#newdom').value);
if(d.stage!==undefined||d.sec){const n=d.stage!==undefined?+d.stage:dsec+ +d.sec;setDesignField(edit,'at',n);return go(`design-${edit}-s${n}`)}
if(d.s){const a=d.s;if(a=='exit')return go('home');if(a=='impl'){preset={title:name(sid),'Linked concept':sid};return go('lab-new')}
if(a=='again'){const id=sid;sid=null;parse(path(id).replace('curriculum','session'));return render()}
if(a=='studied'){study(sid);stp=1}else if(a=='grade'){if(!ans.trim()){$('#msg').textContent='Write an answer first, even a short one.';return}stp=2}else if(a=='back')stp=1;else{if(a=='2'&&!ans.trim())return;const gap=$('#gap').value,ref=$('#ref').value.trim();delete db.concepts[sid]?.draft;addAssessment({cid:sid,type:DTYPE[dim],dim:DIMS[dim],result:+a,notes:ans,gap,ref});stp=3}return render()}
if('study'in d){study(sel);return render()}
if('assess'in d){if($('#ares').value=='2'&&!$('#anote').value.trim())return ask('Write your answer or evidence before recording a pass.','OK');addAssessment({cid:sel,type:$('#atype').value,dim:$('#adim').value,result:+$('#ares').value,notes:$('#anote').value});return render()}
if(d.rev){review(d.rev,d.out!='0');return render()}
if(d.dela){if(await ask('Delete this assessment? The review date is recalculated.','Delete')){removeAssessment(d.dela);current=='assessments'?go('assessments',true):render()}return}
if('save'in d){if(commit())go(current);return}
if('del'in d){if(await ask('Delete this entry?','Delete')){deleteRecord(current,edit);go(current,true)}return}
if(d.ex){saveRecord('lab',null,{title:d.ex,Status:'Planned'});return render()}
if(d.rf!==undefined){rf=d.rf;return render()}
if(d.af!==undefined){afilter=d.af;return go('assessments')}
if(d.aid!==undefined)return go(d.aid?'assessments-'+d.aid:'assessments');
if('msort'in d){msort=msort==d.msort?-1:+d.msort;return render()}
if('aedit'in d){editing=!editing;return render()}
if('asave'in d){if($('#eres').value=='2'&&!$('#enote').value.trim())return ask('A pass needs evidence.','OK');updateAssessment(aid,{result:+$('#eres').value,notes:$('#enote').value,gap:$('#egap').value});editing=false;return render()}
if(t.id=='export'){try{await download(`backend-platform-${today()}.json`,JSON.stringify(db,null,1))}catch(x){ask('Export was not completed.','OK')}}}
function onInput(e){const t=e.target;if(t.id=='library-search'){libraryQuery=t.value;libraryMore=false;const pos=t.selectionStart;refreshLibrary();const input=$('#library-search');input?.focus({preventScroll:true});input?.setSelectionRange(pos,pos);return}if(t.id=='ans'){ans=t.value;concept(sid).draft=ans;save()}
if(t.dataset.f&&t.tagName=='TEXTAREA'){concept(current=='session'?sid:sel)[t.dataset.f]=t.value;save()}
if(t.dataset.k&&t.tagName!='SELECT')setDesignField(edit,t.dataset.k,t.value);
if(t.id=='q'){q=t.value;$('#tree').innerHTML=tree()}if(t.id=='rq'){rq=t.value;$('#list').innerHTML=rlist(current)}}
async function onChange(e){const t=e.target,id=t.id;
if(id=='library-btree-search'){libraryBtreeSearch=t.value;return render()}
if(t.dataset.r){if(edit!='new')commit();else if(t.value.trim()){const title=$('[data-r=title]');if(!title.value.trim())title.value='Untitled draft';commit()}return}
if(t.dataset.k){if(t.tagName=='SELECT'){setDesignField(edit,t.dataset.k,t.value);render()}else if(t.dataset.k.endsWith(' links'))render();return}
if(t.dataset.f){concept(current=='session'?sid:sel)[t.dataset.f]=t.value;save();return}
if(id=='sec'){setDesignField(edit,'at',+t.value);return go(`design-${edit}-s${t.value}`)}
if(id=='sdim'){dim=+t.value;return render()}
if(id=='atype')$('#prompt').textContent=TYPES[t.value].replace('%s',name(sel));
if(id=='msel'){msort=+t.value;render()}
if(id=='focus'){db.settings.focus=t.value;save()}
if(id=='flt'){flt=t.value;render()}
if(id=='lang'){db.settings.lang=t.value;save();build();render()}
if(id=='intervals'){const a=t.value.split(',').map(Number).filter(n=>n>0);if(a.length){db.settings.intervals=a;save()}render()}
if(id=='import'){try{const x=JSON.parse(await t.files[0].text());if(!await ask('Import this file? A platform backup replaces your current data.','Import'))return;importData(x);build();render();ask('Import complete.','OK')}catch(err){ask('That file could not be imported. Choose a JSON export.','OK')}}}
const problem=()=>flash('Something went wrong. Reload the page; export a backup if it repeats.',true);
addEventListener('error',problem);addEventListener('unhandledrejection',problem);
document.addEventListener('click',onClick);document.addEventListener('input',onInput);document.addEventListener('change',onChange);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='k'){e.preventDefault();pal.open?pal.close():openPal()}
else if(current=='library'&&e.key=='Escape'&&sel&&!$('dialog[open]'))go(libraryGroupPath(ALL[sel].d,ALL[sel].topic))
else if(e.key=='Escape'&&document.body.classList.contains('drawer')){document.body.classList.remove('drawer');$('#hdr [data-nav]')?.setAttribute('aria-expanded','false')}
else if(e.key=='Escape'&&sel&&!$('dialog[open]'))go(path(sel).replace(/-\d+$/,''))
else if(current=='library'&&e.target.matches('[data-library-stage][role=button]')&&['Enter',' '].includes(e.key)){e.preventDefault();libraryActivateStage(e.target.dataset.libraryStage);render()}
else if(current=='library'&&libraryDemoId&&['ArrowLeft','ArrowRight'].includes(e.key)&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();libraryAdvance(e.key=='ArrowRight'?1:-1);render()}
else if(e.key=='/'&&($('#q')||$('#library-search'))&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();($('#q')||$('#library-search')).focus()}});
addEventListener('popstate',e=>apply(e.state));
addEventListener('storage',e=>{if(e.key==KEY&&e.newValue&&reload(e.newValue)&&!document.activeElement?.matches('textarea,input'))apply(null)});
onSave=ok=>flash(ok?'Saved':'Not saved: browser storage is full or blocked. Export a backup now.',!ok);
initDB().finally(()=>{migrate();build();if(!location.hash)history.replaceState(null,'','#home');apply(history.state)});

// Drawer: lock the page behind it and move focus in and out.
let drawerWas=false;new MutationObserver(()=>{const o=document.body.classList.contains('drawer');if(o==drawerWas)return;drawerWas=o;$('#shell').inert=o;$('#hdr [data-nav]')?.setAttribute('aria-expanded',String(o));$(o?'#nav .nv-close':'#hdr [data-nav]')?.focus()}).observe(document.body,{attributeFilter:['class']});
matchMedia('(max-width:800px)').addEventListener('change',()=>document.body.classList.remove('drawer'));
