// IndexedDB persistence. The app reads the in-memory `db`; every save is mirrored here in one transaction.
const DB_NAME='backend-atlas',DB_VERSION=1;
const STORES=['progress','assessments','history','notes','exercises','designs','adrs','settings'];
const RECORD_STORE={journal:'notes',lab:'exercises',design:'designs',adr:'adrs'};
const done=tx=>new Promise((ok,no)=>{tx.oncomplete=()=>ok();tx.onabort=tx.onerror=()=>no(tx.error)});
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);
  // Migrations: add an `if(e.oldVersion<N)` step for each new version. Never delete user stores.
  r.onupgradeneeded=e=>{if(e.oldVersion<1)STORES.forEach(s=>r.result.createObjectStore(s))};
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('Database blocked by another tab'))});
function rows(x){const out={progress:Object.entries(x.concepts),assessments:x.assess.map(a=>[a.id,a]),history:x.events.map((e,i)=>[i,e]),settings:[['app',x.settings]]};
  for(const [kind,store] of Object.entries(RECORD_STORE))out[store]=x.records[kind].map(r=>[r.id,r]);return out}
async function write(idb,x){const tx=idb.transaction(STORES,'readwrite'),end=done(tx);
  for(const [store,list] of Object.entries(rows(x))){const s=tx.objectStore(store);s.clear();list.forEach(([k,v])=>s.put(v,k))}await end}
async function read(idb){const tx=idb.transaction(STORES),end=done(tx),got={};
  STORES.forEach(n=>{const s=tx.objectStore(n),k=s.getAllKeys(),v=s.getAll();got[n]={k,v}});await end;
  if(!got.settings.v.result.length)return null;const x=blank(),val=n=>got[n].v.result;
  x.settings=val('settings')[0];got.progress.k.result.forEach((k,i)=>x.concepts[k]=val('progress')[i]);
  x.assess=val('assessments').sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));x.events=val('history');
  for(const [kind,store] of Object.entries(RECORD_STORE))x.records[kind]=val(store);return x}
async function initDB(){let idb;
  try{idb=await open();const stored=await read(idb);
    if(stored){if(!valid(stored))throw new Error('Stored data is invalid');db=stored}
    else await write(idb,db); // first run: copies the old localStorage data, which is left in place
  }catch(e){
    if(idb){backend=()=>{onSave(false)};flash('Your database could not be read. Nothing will be overwritten. Reload, or restore a backup.',true)}
    return}
  const channel=window.BroadcastChannel&&new BroadcastChannel(DB_NAME);let queued=false,chain=Promise.resolve();
  backend=()=>{if(queued)return;queued=true;chain=chain.then(()=>{queued=false;return write(idb,db)}).then(()=>{onSave(true);channel?.postMessage(1)},()=>onSave(false))};
  if(channel)channel.onmessage=async()=>{const x=await read(idb);if(x&&valid(x)){db=x;if(!document.activeElement?.matches('textarea,input'))apply(null)}};
}
