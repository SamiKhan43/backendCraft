// Curriculum-backed topic discovery and mechanism-specific interactive studies.
let libraryQuery = '';
let libraryMore = false;
let libraryShowAllTopics = false;
let libraryFilter = 'all';
let libraryShowUnwritten = false;
let librarySectionNavOpen = false;
let libraryDemoId = '';
let libraryPreviousDemo = '';
const librarySteps = { cpu: 0, program: 0, http: 0, tcp: 0 };
let libraryProgramMode = 'cpython';
let librarySchedulePolicy = 'fcfs';
let libraryScheduleSegment = 0;
let libraryBtreeSearch = '52';
let libraryBtreeInserted = false;

const LIBRARY_DEMOS = [
  { id: 'eventloop', title: 'How does Python handle many waiting tasks?', area: 'Runtime systems', summary: 'See how asyncio switches between tasks.' },
  { id: 'request', title: 'What happens when you call an API?', area: 'Networking', summary: 'DNS, TCP, TLS, server and response, with connection reuse.' },
  { id: 'cache', title: 'How does cache-aside work?', area: 'Caching', summary: 'Compare a cache miss with a cache hit.' },
  { id: 'cpu', title: 'How Does a CPU Execute Instructions?', area: 'Computer architecture', summary: 'Follow register values through fetch, decode, execution and write-back.' },
  { id: 'program', title: 'What Happens When You Run a Program?', area: 'Runtime systems', summary: 'Compare native compilation, CPython bytecode and the JVM.' },
  { id: 'http', title: 'How Does an HTTP Request Reach a Backend Server?', area: 'Networking and runtime', summary: 'Trace DNS, routed packets, transport, TLS and application dispatch.' },
  { id: 'tcp', title: 'How Does the TCP Three-Way Handshake Work?', area: 'Networking', summary: 'Advance through SYN, SYN-ACK and ACK while endpoint state changes.' },
  { id: 'schedule', title: 'How Does CPU Scheduling Choose What Runs?', area: 'Operating systems', summary: 'Compare first-come scheduling with a round-robin time slice.' },
  { id: 'btree', title: 'How Does a B-tree Index Find a Row?', area: 'Database internals', summary: 'Follow an index lookup, then observe a leaf split on insertion.' }
];

const LIBRARY_RELATED = {
  tcp: '02/Transport/TCP handshake and teardown',
  schedule: '01/Processes and threads/scheduling',
  btree: '06/Indexing/B-trees'
};

const LIBRARY_COLLECTIONS = [
  {
    id: 'under-hood',
    title: 'Under the hood',
    shortTitle: 'Computers',
    items: [
      { demo: 'cpu' },
      { demo: 'program' },
      { id: '01/Processes and threads/process lifecycle', title: 'How does an operating system create a process?' },
      { id: '01/Processes and threads/context switching', title: 'What changes during a context switch?' },
      { id: '01/Memory/stack and heap', title: 'Stack vs heap: where does program data live?' },
      { demo: 'schedule' }
    ]
  },
  {
    id: 'runtime',
    title: 'Runtime & concurrency',
    shortTitle: 'Runtime',
    items: [
      { id: '01/I/O/epoll, kqueue, io_uring', title: 'How do event loops wait for ready sockets?', description: 'The kernel reports readiness; the event loop returns to work that can make progress.' },
      { id: '01/Concurrency/mutexes and semaphores', title: 'How do locks coordinate concurrent work?', description: 'A lock serializes access to shared state while other threads wait.' },
      { id: '01/Processes and threads/inter-process communication', title: 'How do separate processes exchange data?', description: 'Pipes, sockets and shared memory cross process boundaries through kernel-managed mechanisms.' }
    ]
  },
  {
    id: 'networking',
    title: 'Networking & request lifecycle',
    shortTitle: 'Network',
    items: [
      { demo: 'http' },
      { demo: 'tcp' },
      { id: '02/HTTP/methods and status codes', title: 'What do HTTP methods and status codes tell a client?' },
      { id: '02/HTTP/caching semantics', title: 'How does HTTP caching reuse a response safely?' }
    ]
  },
  {
    id: 'databases',
    title: 'Databases & storage',
    shortTitle: 'Data',
    items: [
      { demo: 'btree' },
      { id: '06/Transactions/ACID', title: 'What does a database transaction guarantee?' },
      { id: '06/Transactions/MVCC', title: 'How does MVCC keep reads consistent during writes?' },
      { id: '06/Transactions/isolation levels', title: 'How do transaction isolation levels change what you can see?' },
      { id: '06/Transactions/deadlocks', title: 'How do database deadlocks form—and how are they resolved?' }
    ]
  },
  {
    id: 'apis',
    title: 'APIs & backend systems',
    shortTitle: 'APIs',
    items: [
      { id: '04/REST/resource modeling', title: 'How do API resources map to application data?' },
      { id: '04/REST/status and error contracts', title: 'How should an API report success, failure and conflict?' },
      { id: '04/GraphQL/query cost limits', title: 'How do GraphQL servers limit expensive queries?' },
      { id: '04/Contracts/OpenAPI', title: 'How does an OpenAPI contract describe an interface?' },
      { id: '04/Contracts/schema validation', title: 'How does request schema validation protect an API?' }
    ]
  }
];

const LIBRARY_TOPIC_TITLES = {
  '01/Processes and threads/process lifecycle': 'How does an operating system create a process?',
  '01/Processes and threads/scheduling': 'How does the operating system schedule work?',
  '01/Processes and threads/context switching': 'What changes during a context switch?',
  '01/I/O/epoll, kqueue, io_uring': 'How do event loops wait for ready sockets?',
  '01/Concurrency/mutexes and semaphores': 'How do locks coordinate concurrent work?',
  '01/Processes and threads/inter-process communication': 'How do separate processes exchange data?',
  '01/Memory/stack and heap': 'Stack vs heap: where does program data live?',
  '02/HTTP/methods and status codes': 'What do HTTP methods and status codes tell a client?',
  '02/HTTP/caching semantics': 'How does HTTP caching reuse a response safely?',
  '06/Transactions/ACID': 'What does a database transaction guarantee?',
  '06/Transactions/MVCC': 'How does MVCC keep reads consistent during writes?',
  '06/Transactions/isolation levels': 'How do transaction isolation levels change what you can see?',
  '06/Transactions/deadlocks': 'How do database deadlocks form—and how are they resolved?',
  '04/REST/resource modeling': 'How do API resources map to application data?',
  '04/REST/status and error contracts': 'How should an API report success, failure and conflict?',
  '04/GraphQL/query cost limits': 'How do GraphQL servers limit expensive queries?',
  '04/Contracts/OpenAPI': 'How does an OpenAPI contract describe an interface?',
  '04/Contracts/schema validation': 'How does request schema validation protect an API?'
};

const LIBRARY_DEMO_RELATED = {
  cpu: ['01/Processes and threads/context switching', '01/Memory/stack and heap'],
  program: ['01/Processes and threads/process lifecycle', '03/Runtime/startup behavior'],
  http: ['02/Name resolution/DNS records', '02/Transport/sockets and keep-alive', '02/HTTP/methods and status codes'],
  tcp: ['02/Transport/TCP handshake and teardown', '02/Transport/flow and congestion control'],
  schedule: ['01/Processes and threads/process lifecycle', '01/Processes and threads/context switching'],
  btree: ['06/Transactions/MVCC', '06/Transactions/ACID']
};

const LIBRARY_PREVIEW_ART = {
  eventloop: '<rect class="lib-mini-node" x="6" y="23" width="44" height="18"/><text x="28" y="35">READY</text><rect class="lib-mini-node lib-mini-hot" x="68" y="23" width="44" height="18"/><text x="90" y="35">LOOP</text><rect class="lib-mini-node" x="130" y="23" width="44" height="18"/><text x="152" y="35">AWAIT</text><path class="lib-mini-flow" d="M51 32h15"/><path class="lib-mini-flow" d="M113 32h15"/><path class="lib-mini-flow" d="M152 42v12H28V43"/>',
  request: '<rect class="lib-mini-node" x="3" y="23" width="36" height="18"/><text x="21" y="35">CLIENT</text><rect class="lib-mini-node" x="51" y="23" width="30" height="18"/><text x="66" y="35">DNS</text><rect class="lib-mini-node" x="93" y="23" width="36" height="18"/><text x="111" y="35">TCP·TLS</text><rect class="lib-mini-node lib-mini-hot" x="141" y="23" width="36" height="18"/><text x="159" y="35">SERVER</text><path class="lib-mini-flow" d="M40 32h9"/><path class="lib-mini-flow" d="M82 32h9"/><path class="lib-mini-flow" d="M130 32h9"/><path class="lib-mini-flow" d="M159 43v11H21V43"/>',
  cache: '<rect class="lib-mini-node" x="5" y="23" width="36" height="18"/><text x="23" y="35">APP</text><rect class="lib-mini-node lib-mini-hot" x="70" y="4" width="42" height="18"/><text x="91" y="16">REDIS</text><rect class="lib-mini-node" x="134" y="23" width="40" height="18"/><text x="154" y="35">DB</text><path class="lib-mini-flow" d="M41 27L68 15"/><path class="lib-mini-flow" d="M43 37H132"/><text x="42" y="14">1 GET</text><text x="90" y="49">2 ON MISS</text>',
  cpu: '<path class="lib-mini-flow" d="M25 31H157"/><path class="lib-mini-pulse" d="M34 31h15m30 0h12m34 0h10"/><rect class="lib-mini-node" x="5" y="17" width="31" height="28"/><rect class="lib-mini-node" x="49" y="17" width="31" height="28"/><rect class="lib-mini-node" x="91" y="17" width="31" height="28"/><rect class="lib-mini-node lib-mini-hot" x="135" y="17" width="39" height="28"/><text x="20" y="34">PC</text><text x="64" y="34">FETCH</text><text x="106" y="34">ALU</text><text x="154" y="34">R1</text>',
  program: '<rect class="lib-mini-node" x="3" y="17" width="40" height="30"/><text x="23" y="29">SOURCE</text><text x="23" y="39">print(1)</text><path class="lib-mini-flow" d="M44 31h17m0 0v-13h12m-12 13v13h12"/><rect class="lib-mini-node lib-mini-hot" x="74" y="7" width="47" height="22"/><rect class="lib-mini-node" x="74" y="35" width="47" height="22"/><text x="97" y="22">NATIVE</text><text x="97" y="50">BYTECODE</text><path class="lib-mini-flow" d="M122 18h19v13m-19 15h19V33"/><rect class="lib-mini-node" x="142" y="22" width="35" height="22"/><text x="159" y="36">PROCESS</text>',
  http: '<circle class="lib-mini-point" cx="13" cy="33" r="6"/><path class="lib-mini-flow" d="M19 33h28m21 0h24m24 0h24m24 0h14"/><rect class="lib-mini-node" x="48" y="18" width="22" height="30"/><rect class="lib-mini-node" x="92" y="18" width="22" height="30"/><rect class="lib-mini-node lib-mini-hot" x="136" y="18" width="27" height="30"/><text x="59" y="35">DNS</text><text x="103" y="35">TLS</text><text x="149" y="35">APP</text><text x="13" y="53">CLIENT</text>',
  tcp: '<path class="lib-mini-life" d="M30 10v45m120-45v45"/><path class="lib-mini-arrow" d="M34 20h108"/><path class="lib-mini-arrow lib-mini-return" d="M146 32H38"/><path class="lib-mini-arrow" d="M34 44h108"/><text x="89" y="17">SYN</text><text x="90" y="29">SYN-ACK</text><text x="89" y="41">ACK</text><text x="30" y="62">CLIENT</text><text x="150" y="62">SERVER</text>',
  schedule: '<path class="lib-mini-axis" d="M20 53h150M20 10v43"/><path class="lib-mini-bar-a" d="M22 18h47m4 0h39"/><path class="lib-mini-bar-b" d="M72 34h36m4 0h51"/><path class="lib-mini-cut" d="M69 12v37m43-37v37"/><text x="2" y="21">A</text><text x="2" y="38">B</text><text x="24" y="61">0</text><text x="162" y="61">TIME</text>',
  btree: '<path class="lib-mini-branch" d="M90 21v10M50 31h80M50 31v9m40-9v9m40-9v9"/><rect class="lib-mini-node lib-mini-hot" x="68" y="4" width="44" height="18"/><rect class="lib-mini-node" x="29" y="40" width="42" height="17"/><rect class="lib-mini-node" x="75" y="40" width="30" height="17"/><rect class="lib-mini-node" x="109" y="40" width="42" height="17"/><text x="90" y="17">35 | 68</text><text x="50" y="52">12 28</text><text x="90" y="52">52</text><text x="130" y="52">74 91</text>',
  '01/Processes and threads/process lifecycle': '<rect class="lib-mini-node" x="4" y="21" width="42" height="23"/><rect class="lib-mini-node lib-mini-hot" x="68" y="21" width="42" height="23"/><rect class="lib-mini-node" x="132" y="21" width="42" height="23"/><path class="lib-mini-flow" d="M47 32h20m43 0h20"/><text x="25" y="35">PROGRAM</text><text x="89" y="35">FORK</text><text x="153" y="35">PROCESS</text><text x="90" y="56">PID · VM · FILES</text>',
  '01/Processes and threads/context switching': '<path class="lib-mini-life" d="M46 9v46m88-46v46"/><path class="lib-mini-flow" d="M50 18h77m-77 9h54m-54 15h35"/><rect class="lib-mini-node lib-mini-hot" x="75" y="33" width="35" height="14"/><text x="18" y="19">THREAD A</text><text x="158" y="19">THREAD B</text><text x="92" y="43">SAVE / RESTORE</text>',
  '01/I/O/epoll, kqueue, io_uring': '<path class="lib-mini-life" d="M20 12v41m43-41v41"/><path class="lib-mini-flow" d="M25 19h32m-32 12h32m-32 12h32"/><rect class="lib-mini-node lib-mini-hot" x="82" y="16" width="39" height="31"/><path class="lib-mini-flow" d="M65 31h16m42 0h15"/><rect class="lib-mini-node" x="140" y="16" width="37" height="31"/><text x="20" y="61">SOCKETS</text><text x="101" y="29">READY</text><text x="101" y="40">QUEUE</text><text x="159" y="29">EVENT</text><text x="159" y="40">LOOP</text>',
  '01/Concurrency/mutexes and semaphores': '<path class="lib-mini-life" d="M29 12v42m122-42v42"/><path class="lib-mini-flow" d="M34 19h112m-112 9h52"/><rect class="lib-mini-node lib-mini-hot" x="87" y="22" width="41" height="18"/><path class="lib-mini-flow" d="M34 44h112"/><text x="17" y="20">THREAD A</text><text x="163" y="20">THREAD B</text><text x="108" y="34">MUTEX</text><text x="90" y="59">LOCK · CRITICAL SECTION · UNLOCK</text>',
  '01/Processes and threads/inter-process communication': '<rect class="lib-mini-node" x="3" y="16" width="48" height="32"/><rect class="lib-mini-node lib-mini-hot" x="67" y="12" width="48" height="40"/><rect class="lib-mini-node" x="130" y="16" width="48" height="32"/><path class="lib-mini-flow" d="M52 32h14m50 0h13"/><text x="27" y="29">PROCESS A</text><text x="27" y="40">WRITE</text><text x="91" y="28">KERNEL</text><text x="91" y="39">PIPE / IPC</text><text x="154" y="29">PROCESS B</text><text x="154" y="40">READ</text>',
  '01/Memory/stack and heap': '<rect class="lib-mini-node" x="8" y="9" width="58" height="47"/><rect class="lib-mini-hot" x="15" y="15" width="44" height="10"/><rect class="lib-mini-hot" x="15" y="29" width="44" height="10"/><rect class="lib-mini-node" x="105" y="16" width="57" height="30"/><path class="lib-mini-flow" d="M66 20h24v10h15"/><text x="37" y="53">STACK</text><text x="133" y="53">HEAP</text><text x="37" y="23">FRAME</text><text x="37" y="37">POINTER</text><text x="133" y="34">OBJECT</text>',
  '02/HTTP/methods and status codes': '<rect class="lib-mini-node" x="4" y="15" width="69" height="34"/><rect class="lib-mini-node lib-mini-hot" x="110" y="15" width="65" height="34"/><path class="lib-mini-flow" d="M74 25h34"/><path class="lib-mini-flow lib-mini-return" d="M110 39H76"/><text x="38" y="28">GET /orders</text><text x="38" y="41">REQUEST</text><text x="143" y="28">200 OK</text><text x="143" y="41">RESPONSE</text>',
  '02/HTTP/caching semantics': '<circle class="lib-mini-point" cx="14" cy="32" r="6"/><rect class="lib-mini-node lib-mini-hot" x="59" y="17" width="49" height="30"/><rect class="lib-mini-node" x="137" y="17" width="39" height="30"/><path class="lib-mini-flow" d="M20 32h38m51 0h27"/><path class="lib-mini-return" d="M81 16V9h77v7"/><text x="83" y="35">CACHE</text><text x="156" y="35">ORIGIN</text><text x="119" y="10">MISS</text><text x="14" y="53">CLIENT</text>',
  '06/Transactions/ACID': '<circle class="lib-mini-point" cx="19" cy="32" r="12"/><path class="lib-mini-flow" d="M31 32h34m28 0h23m29 0h17"/><rect class="lib-mini-node" x="66" y="20" width="28" height="24"/><rect class="lib-mini-node lib-mini-hot" x="117" y="20" width="30" height="24"/><text x="19" y="35">BEGIN</text><text x="80" y="35">WRITE</text><text x="132" y="35">COMMIT</text><text x="83" y="58">ALL OR NONE</text>',
  '06/Transactions/MVCC': '<path class="lib-mini-life" d="M24 13v42m132-42v42"/><rect class="lib-mini-node" x="55" y="12" width="67" height="15"/><rect class="lib-mini-node lib-mini-hot" x="55" y="32" width="67" height="15"/><path class="lib-mini-flow" d="M30 20h20m0 0v20h5"/><text x="88" y="23">ROW v2</text><text x="88" y="43">ROW v3</text><text x="24" y="62">SNAPSHOT</text><text x="155" y="62">TIME</text>',
  '06/Transactions/isolation levels': '<path class="lib-mini-life" d="M38 10v46m108-46v46"/><path class="lib-mini-flow" d="M42 20h98m-98 9h45m-45 17h98"/><circle class="lib-mini-point" cx="92" cy="29" r="4"/><text x="15" y="20">TX A</text><text x="166" y="20">TX B</text><text x="92" y="61">READ / WRITE ORDER</text>',
  '06/Transactions/deadlocks': '<circle class="lib-mini-node lib-mini-hot" cx="54" cy="31" r="20"/><circle class="lib-mini-node" cx="126" cy="31" r="20"/><path class="lib-mini-arrow" d="M75 26c11-15 20-15 36 0m-1 11c-15 16-25 16-40 0"/><text x="54" y="34">TX A</text><text x="126" y="34">TX B</text><text x="90" y="61">WAIT CYCLE</text>',
  '04/REST/resource modeling': '<rect class="lib-mini-node lib-mini-hot" x="9" y="18" width="58" height="29"/><path class="lib-mini-flow" d="M68 32h41"/><rect class="lib-mini-node" x="111" y="18" width="59" height="29"/><text x="38" y="36">/users/42</text><text x="140" y="36">RESOURCE</text><text x="90" y="57">HTTP → DATA MODEL</text>',
  '04/REST/status and error contracts': '<rect class="lib-mini-node" x="5" y="18" width="50" height="28"/><path class="lib-mini-flow" d="M56 32h32"/><rect class="lib-mini-node lib-mini-hot" x="90" y="18" width="36" height="28"/><path class="lib-mini-flow" d="M127 32h14"/><rect class="lib-mini-node" x="143" y="18" width="34" height="28"/><text x="30" y="35">ACTION</text><text x="108" y="35">409</text><text x="160" y="35">CLIENT</text>',
  '04/GraphQL/query cost limits': '<circle class="lib-mini-point" cx="16" cy="12" r="5"/><path class="lib-mini-branch" d="M20 12h24m0 0v14m0-14v28m0-14h26m-26 14h26"/><circle class="lib-mini-point" cx="74" cy="12" r="4"/><circle class="lib-mini-point" cx="74" cy="26" r="4"/><circle class="lib-mini-point" cx="74" cy="40" r="4"/><rect class="lib-mini-node lib-mini-hot" x="101" y="18" width="67" height="27"/><text x="133" y="35">COST CHECK</text><text x="16" y="59">NESTED QUERY</text>',
  '04/Contracts/OpenAPI': '<path class="lib-mini-doc" d="M24 9h34l13 13v34H24zM58 9v14h13"/><path class="lib-mini-flow" d="M73 32h33"/><rect class="lib-mini-node lib-mini-hot" x="108" y="18" width="62" height="30"/><text x="43" y="34">OPENAPI</text><text x="139" y="31">CLIENT</text><text x="139" y="41">SERVER</text><text x="91" y="56">ONE CONTRACT</text>',
  '04/Contracts/schema validation': '<rect class="lib-mini-node" x="4" y="15" width="46" height="34"/><path class="lib-mini-flow" d="M51 32h29"/><path class="lib-mini-check" d="m88 32 7 7 13-16"/><path class="lib-mini-flow" d="M111 32h19"/><rect class="lib-mini-node lib-mini-hot" x="132" y="17" width="44" height="30"/><text x="27" y="29">JSON</text><text x="27" y="41">INPUT</text><text x="154" y="29">TYPED</text><text x="154" y="41">VALUE</text><text x="97" y="57">VALIDATE</text>'
};

const libraryTopics = domain => [...new Set(domain.subs.map(concept => concept.topic))];
const libraryPath = id => {
  const concept = ALL[id];
  if (!concept) return 'library';
  return `library-${concept.d.n}-${libraryTopics(concept.d).indexOf(concept.topic)}-${concept.d.subs.filter(item => item.topic === concept.topic).indexOf(concept)}`;
};
const libraryDomainPath = domain => `library-${domain.n}`;
const libraryGroupPath = (domain, topic) => `library-${domain.n}-${libraryTopics(domain).indexOf(topic)}`;
const libraryDemoPath = id => `library-demo-${id}`;
const libraryLessonFor = concept => LESSONS[`${concept.topic}/${concept.name}`];
const libraryLessonCount = domain => domain.subs.filter(concept => !!libraryLessonFor(concept)).length;
const libraryStatus = id => {
  const record = db.concepts[id];
  if (record?.studied) return 'Studied';
  if (db.assess.some(item => item.cid === id)) return 'Assessed';
  return 'Not studied';
};
const librarySummary = concept => {
  const lesson = libraryLessonFor(concept);
  if (!lesson) return '';
  if (lesson.deep) {
    const prose = lesson.deep.split('\n').find(line => line.trim() && !/^#{1,6}\s/.test(line));
    return prose || '';
  }
  if (lesson.full) return lesson.full[2] || '';
  return lesson.s?.[0] || '';
};
function libraryTeaser(concept) {
  const text = librarySummary(concept).trim().replace(/\s+/g, ' ');
  const firstSentence = text.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] || text;
  const words = firstSentence.split(/\s+/);
  return words.length > 19 ? `${words.slice(0, 19).join(' ').replace(/[,.!?;:]$/, '')}…` : firstSentence;
}
const libraryLessonKind = concept => {
  const lesson = libraryLessonFor(concept);
  return lesson?.deep ? 'Long-form lesson' : lesson?.full ? '14-part lesson' : lesson ? 'Short lesson' : 'Mapped topic';
};
const libraryAccent = index => ['#e7835b', '#a8c978', '#6baec3', '#d2aa57', '#b491d0'][index % 5];

function libraryTopicRow(concept, number = '') {
  const lesson = libraryLessonFor(concept);
  return `<a class="lib-topic-row" href="#${libraryPath(concept.id)}">
    <span class="lib-topic-no">${number || '↗'}</span>
    <span class="lib-topic-copy"><strong>${esc(LIBRARY_TOPIC_TITLES[concept.id] || concept.name)}</strong>${libraryTeaser(concept) ? `<span>${esc(libraryTeaser(concept))}</span>` : ''}</span>
    <span class="lib-topic-state ${lesson ? 'has-lesson' : ''}">${libraryLessonKind(concept)}</span>
  </a>`;
}

function libraryMiniDiagram(item) {
  const key = item.demo || item.id;
  const art = LIBRARY_PREVIEW_ART[key];
  if (!art) return '';
  const marker = `lib-mini-arrow-${key.replace(/[^a-z0-9]+/gi, '-')}`;
  const directedArt = art.replace(/class="([^"]*\blib-mini-(?:flow|arrow)\b[^"]*)"/g, `class="$1" marker-end="url(#${marker})"`);
  return `<span class="lib-question-visual"><svg viewBox="0 0 180 64" focusable="false" aria-hidden="true">
    <defs><marker id="${marker}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><path class="lib-mini-tip" d="M0 0 6 3 0 6z"/></marker></defs>${directedArt}
  </svg></span>`;
}

function librarySidebar() {
  const saved = (db.settings.bookmarks || []).map(id => ALL[id]).filter(Boolean);
  if (!saved.length) return '';
  return `<aside class="lib-side">
    ${saved.length ? `<section class="lib-side-section"><div class="lib-side-heading"><span>Saved topics</span><span>${saved.length}</span></div>${saved.slice(0, 5).map(concept => `<a class="lib-side-topic" href="#${libraryPath(concept.id)}">${esc(concept.name)}<small>${esc(concept.d.name)}</small></a>`).join('')}</section>` : ''}
  </aside>`;
}

function librarySearchResults() {
  const query = libraryQuery.trim().toLocaleLowerCase();
  const includesTerms = text => query.split(/\s+/).every(term => text.includes(term));
  const curriculumMatches = ids().filter(id => {
    const concept = ALL[id], lesson = libraryLessonFor(concept);
    const text = `${LIBRARY_TOPIC_TITLES[id] || ''} ${concept.name} ${concept.topic} ${concept.d.name} ${librarySummary(concept)}`.toLocaleLowerCase();
    return includesTerms(text) && (libraryShowUnwritten || lesson);
  });
  const demoMatches = LIBRARY_DEMOS.filter(demo => includesTerms(`${demo.title} ${demo.summary} ${demo.area}`.toLocaleLowerCase()));
  const matches = [...demoMatches.map(demo => ({ demo })), ...curriculumMatches.map(id => ({ concept: ALL[id] }))];
  if (!matches.length) return `<div class="lib-empty"><span>SEARCH / NO AUTHORED MATCHES</span><h2>No available lesson found for “${esc(libraryQuery)}”.</h2><p>Try another term or include mapped concepts that do not yet have authored lessons.</p>${!libraryShowUnwritten ? `<button type="button" data-library-unwritten>Show mapped concepts without lessons</button>` : ''}</div>`;
  const shown = libraryMore ? matches : matches.slice(0, 80);
  const hidden = ids().filter(id => !libraryLessonFor(ALL[id]) && includesTerms(`${LIBRARY_TOPIC_TITLES[id] || ''} ${ALL[id].name} ${ALL[id].topic} ${ALL[id].d.name}`.toLocaleLowerCase())).length;
  return `<div class="lib-section-top"><span>SEARCH / MATCHING TOPICS</span><span>${matches.length} AVAILABLE</span></div>
    <h2 class="lib-section-title">“${esc(libraryQuery)}”</h2>
    <div class="lib-topic-list">${shown.map((entry, index) => entry.demo ? libraryQuestionRow(entry.demo, String(index + 1).padStart(2, '0')) : libraryTopicRow(entry.concept, String(index + 1).padStart(2, '0'))).join('')}</div>
    ${matches.length > shown.length ? `<button class="lib-more" data-library-more>Show ${matches.length - shown.length} more results</button>` : ''}
    ${!libraryShowUnwritten && hidden ? `<p class="lib-mapped-note">${hidden} matching mapped concepts do not have authored lessons yet. <button type="button" data-library-unwritten>Include them</button></p>` : ''}`;
}

function libraryQuestionRow(item, number = '') {
  const demo = typeof item.demo === 'string' ? LIBRARY_DEMOS.find(entry => entry.id === item.demo) : item.demo || LIBRARY_DEMOS.find(entry => entry.id === item.id);
  if (demo) return `<a class="lib-question-row lib-question-demo" href="#${libraryDemoPath(demo.id)}">
    <span class="lib-question-no">${number || '↗'}</span><span class="lib-question-copy"><strong>${esc(demo.title)}</strong><small>${esc(demo.summary)}</small></span>${libraryMiniDiagram({ demo: demo.id })}<span class="lib-question-kind">INTERACTIVE</span><span class="lib-question-arrow" aria-hidden="true">↗</span>
  </a>`;
  const concept = ALL[item.id];
  if (!concept || !libraryLessonFor(concept)) return '';
  return `<a class="lib-question-row" href="#${libraryPath(item.id)}">
    <span class="lib-question-no">${number || '↗'}</span><span class="lib-question-copy"><strong>${esc(item.title || LIBRARY_TOPIC_TITLES[item.id] || concept.name)}</strong><small>${esc(item.description || libraryTeaser(concept) || concept.d.name)}</small></span>${libraryMiniDiagram(item)}<span class="lib-question-kind">LESSON</span><span class="lib-question-arrow" aria-hidden="true">↗</span>
  </a>`;
}

function libraryFeaturedTopics() {
  const interactive = { id: 'interactive', title: 'Interactive studies', items: LIBRARY_DEMOS.map(demo => ({ demo: demo.id })) };
  const lessonsOnly = LIBRARY_COLLECTIONS.map(group => ({ ...group, items: group.items.filter(item => !item.demo) }));
  const groups = libraryFilter === 'all' ? [interactive, ...lessonsOnly]
    : libraryFilter === 'interactive' ? [interactive]
    : LIBRARY_COLLECTIONS.filter(group => group.id === libraryFilter);
  return `${groups.map(group => `<section class="lib-question-group">
    <div class="lib-question-heading"><span>${esc(group.title)}</span><span>${group.items.filter(item => item.demo || ALL[item.id] && libraryLessonFor(ALL[item.id])).length} topics</span></div>
    <div class="lib-question-list">${group.items.map(item => libraryQuestionRow(item)).join('')}</div>
  </section>`).join('')}
  <button type="button" class="lib-all-topics-toggle" data-library-all-topics>Browse all ${ids().length} mapped concepts <span>↓</span></button>
  <p class="lib-mapped-note">${Object.keys(LESSONS).length} authored lessons across ${ids().length} mapped concepts. The map is broader than the written library.</p>`;
}

function libraryAllTopics() {
  return `<div class="lib-section-top"><span>COMPLETE TOPIC MAP</span><span>${ids().length} CONCEPTS / ${Object.keys(LESSONS).length} AUTHORED LESSONS</span></div>
    <div class="lib-domain-contents">${CUR.map(domain => `<details class="lib-domain-all">
      <summary><span>${esc(domain.name)}</span><small>${libraryLessonCount(domain)} lessons / ${domain.subs.length} topics</small></summary>
      <div class="lib-topic-list">${domain.subs.map((concept, index) => libraryTopicRow(concept, String(index + 1).padStart(2, '0'))).join('')}</div>
    </details>`).join('')}</div>
    <button type="button" class="lib-all-topics-toggle" data-library-all-topics>Back to featured questions <span>↑</span></button>`;
}

function libraryDomainPage(domain) {
  const groups = libraryTopics(domain);
  return `<div class="lib-crumb"><a href="#library">Topic Library</a><span>/</span><span>${domain.n} · ${esc(domain.name)}</span></div>
    <header class="lib-domain-head" style="--domain-accent:${libraryAccent(+domain.n)}">
      <div class="lib-kicker">DOMAIN ${domain.n} / ${groups.length} TOPIC GROUPS / ${domain.subs.length} CONCEPTS</div>
      <h2>${esc(domain.name)}</h2><p>${esc(INFO[+domain.n - 1] || '')}</p>
      <div class="lib-domain-coverage"><span>${libraryLessonCount(domain)} authored lessons</span><span>Explore any question directly</span></div>
    </header>
    <div class="lib-groups">${groups.map((topic, index) => {
      const concepts = domain.subs.filter(concept => concept.topic === topic);
      return `<a class="lib-group-row" href="#${libraryGroupPath(domain, topic)}">
        <span class="lib-topic-no">${String(index + 1).padStart(2, '0')}</span><span><strong>${esc(topic)}</strong><small>${concepts.map(concept => esc(concept.name)).join(' · ')}</small></span>
        <span class="lib-group-meta">${concepts.length} ${concepts.length === 1 ? 'concept' : 'concepts'} <i aria-hidden="true">→</i></span>
      </a>`;
    }).join('')}</div>`;
}

function libraryGroupPage(domain, topic) {
  const concepts = domain.subs.filter(concept => concept.topic === topic);
  return `<div class="lib-crumb"><a href="#library">Topic Library</a><span>/</span><a href="#${libraryDomainPath(domain)}">${esc(domain.name)}</a><span>/</span><span>${esc(topic)}</span></div>
    <header class="lib-domain-head lib-group-head" style="--domain-accent:${libraryAccent(+domain.n)}">
      <div class="lib-kicker">${domain.n} / ${esc(domain.name)} / ${concepts.length} QUESTIONS</div>
      <h2>${esc(topic)}</h2><p>Choose the question you want to understand. There is no prerequisite order.</p>
    </header>
    <div class="lib-topic-list">${concepts.map((concept, index) => libraryTopicRow(concept, String(index + 1).padStart(2, '0'))).join('')}</div>`;
}

function libraryBookmarkButton(id) {
  const saved = (db.settings.bookmarks || []).includes(id);
  return `<button class="lib-bookmark" data-library-bookmark="${esc(id)}" aria-pressed="${saved}" aria-label="${saved ? 'Remove bookmark' : 'Bookmark topic'}">${saved ? 'Saved topic' : 'Save topic'}</button>`;
}

function libraryRelated(concept) {
  const neighbors = concept.d.subs.filter(item => item.topic === concept.topic && item.id !== concept.id).slice(0, 4);
  return neighbors.length ? `<section class="lib-related"><div class="lib-section-top"><span>NEARBY QUESTIONS / SAME DOMAIN GROUP</span><a href="#${libraryGroupPath(concept.d, concept.topic)}">View all →</a></div>
    ${neighbors.map(item => `<a href="#${libraryPath(item.id)}">${esc(item.name)}<span>↗</span></a>`).join('')}</section>` : '';
}

function libraryTopicPage(concept) {
  const id = concept.id;
  const lesson = libraryLessonFor(concept);
  const demo = Object.entries(LIBRARY_RELATED).find(([, target]) => target === id)?.[0];
  const demoPanel = demo ? libraryDemoPanel(demo) : '';
  const body = lesson ? libraryLessonRenderer(concept) : `<section class="lib-not-written">
    <span class="lib-kicker">MAPPED CONCEPT / LESSON NOT YET AUTHORED</span>
    <h2>This topic is part of the knowledge map.</h2>
    <p>The curriculum includes this concept, but a written lesson is not available yet. It remains searchable so you can find its place in the wider system map.</p>
    <button class="pri" data-start="${esc(id)}">Start a study session</button>
  </section>`;
  return `<div class="lib-page lib-reading">
    <div class="lib-crumb"><a href="#library">Topic Library</a><span>/</span><a href="#${libraryDomainPath(concept.d)}">${esc(concept.d.name)}</a><span>/</span><a href="#${libraryGroupPath(concept.d, concept.topic)}">${esc(concept.topic)}</a></div>
    <header class="lib-topic-head">
      <div class="lib-kicker">${esc(concept.d.name)} / ${esc(concept.topic)} / ${libraryLessonKind(concept).toUpperCase()}</div>
      <h1>${esc(LIBRARY_TOPIC_TITLES[id] || concept.name)}</h1>
      <div class="lib-topic-actions">${libraryBookmarkButton(id)}<button class="pri" data-start="${esc(id)}">Study this topic</button><span class="lib-study-state">${libraryStatus(id)}</span></div>
    </header>
    ${demoPanel}
    <article class="lib-lesson">${body}</article>
    ${libraryRelated(concept)}
  </div>`;
}

function libraryLessonSections(concept) {
  const rendered = lesson(concept);
  const article = rendered.match(/^<article\b[^>]*>([\s\S]*)<\/article>\s*$/);
  const content = (article ? article[1] : rendered).replace(/href="#curriculum(-\d+-\d+-\d+)"/g, 'href="#library$1"');
  const headings = [...content.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
  if (!headings.length) return [{ title: 'Lesson', body: content }];
  const plainTitle = heading => heading.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const sections = [];
  if (content.slice(0, headings[0].index).trim()) sections.push({ title: 'Start here', body: content.slice(0, headings[0].index).trim() });
  headings.forEach((heading, index) => {
    const start = heading.index + heading[0].length;
    const end = headings[index + 1]?.index ?? content.length;
    sections.push({ title: plainTitle(heading[1]).trim(), body: content.slice(start, end).trim() });
  });
  const lessonData = libraryLessonFor(concept);
  const groups = lessonData?.full ? [
    { title: 'Start here', headings: ['Start here', 'Learning objectives', 'Prerequisites', 'Introduction'] },
    { title: 'How it works', headings: ['Core explanation', 'Internal working'] },
    { title: 'In a system', headings: ['Real-world examples', 'Code', 'Architecture and system design'] },
    { title: 'Limits and failure', headings: ['Common mistakes', 'Trade-offs', 'Production considerations'] },
    { title: 'Try it', headings: ['Practical exercise', 'Knowledge assessment'] },
    { title: 'Key takeaway', headings: ['Summary', 'References'] }
  ] : !lessonData?.deep ? [
    { title: 'The core idea', headings: ['Start here', 'Definition', 'Why it exists'] },
    { title: 'How it works', headings: ['How it works', 'Architecture', 'Real-world use'] },
    { title: 'See it in practice', headings: ['Examples', 'Code', 'In a project'] },
    { title: 'Limits and failure', headings: ['Trade-offs', 'Failure scenarios', 'Common mistakes', 'Best practices', 'Edge cases', 'Performance'] },
    { title: 'Try it', headings: ['Check yourself', 'Exercise'] },
    { title: 'References', headings: ['References'] }
  ] : null;
  if (!groups) return sections;
  const used = new Set();
  const grouped = groups.map(group => {
    const members = sections.filter((section, index) => {
      const title = section.title.replace(/^\d+\.\s*/, '');
      if (!group.headings.includes(title) || used.has(index)) return false;
      used.add(index);
      return true;
    });
    if (!members.length) return null;
    return {
      title: group.title,
      body: members.map(section => members.length > 1 ? `<h3>${esc(section.title.replace(/^\d+\.\s*/, ''))}</h3>${section.body}` : section.body).join('\n')
    };
  }).filter(Boolean);
  const remaining = sections.filter((_, index) => !used.has(index));
  if (remaining.length) grouped.push({ title: 'Further detail', body: remaining.map(section => `<h3>${esc(section.title)}</h3>${section.body}`).join('\n') });
  return grouped;
}

function libraryLessonState(concept, sectionCount) {
  const record = db.concepts[concept.id] || {};
  const current = Math.max(0, Math.min(sectionCount - 1, Number.isInteger(record.librarySection) ? record.librarySection : 0));
  const visited = Array.isArray(record.librarySections) ? record.librarySections.filter(index => Number.isInteger(index) && index >= 0 && index < sectionCount) : [];
  return { current, visited: [...new Set(visited)] };
}

function libraryLessonRenderer(concept) {
  const sections = libraryLessonSections(concept);
  const { current, visited } = libraryLessonState(concept, sections.length);
  const section = sections[current];
  const seen = new Set(visited);
  const remaining = sections.length - seen.size;
  return `<div class="lib-reader">
    <div class="lib-reader-progress">
      <span>SECTION ${String(current + 1).padStart(2, '0')} / ${String(sections.length).padStart(2, '0')}</span>
      <span>${seen.size} visited · ${remaining} remaining</span>
      <progress max="${sections.length}" value="${current + 1}" aria-label="Lesson position, section ${current + 1} of ${sections.length}"></progress>
    </div>
    <details class="lib-section-nav" ${librarySectionNavOpen ? 'open' : ''}>
      <summary><span class="lib-kicker">LESSON MAP / ${sections.length} SECTIONS</span><strong>${esc(section.title)}</strong></summary>
      <ol aria-label="Lesson sections">${sections.map((item, index) => `<li><button type="button" data-library-section="${index}" ${index === current ? 'aria-current="step"' : ''} ${seen.has(index) ? 'data-visited="true"' : ''}><span>${String(index + 1).padStart(2, '0')}</span>${esc(item.title)}</button></li>`).join('')}</ol>
    </details>
    <section class="lib-reader-current" aria-live="polite">
      <div class="lib-kicker">PART ${current + 1} / ${sections.length}</div>
      <h2>${esc(section.title)}</h2>
      <div class="lib-section-copy">${section.body}</div>
      <div class="lib-reader-controls">
        <button type="button" data-library-section-step="-1" ${current === 0 ? 'disabled' : ''}>← Previous</button>
        <button type="button" data-library-section-complete>${seen.has(current) ? 'Section visited ✓' : 'Mark section visited'}</button>
        <button type="button" data-library-section-step="1" ${current === sections.length - 1 ? 'disabled' : ''}>Next section →</button>
      </div>
    </section>
  </div>`;
}

function libraryHome() {
  const sidebar = librarySidebar();
  return `<div class="lib-page">
    <header class="lib-home-head">
      <div><span class="lib-kicker">BACKEND CRAFT / FIELD NOTES FOR SOFTWARE SYSTEMS</span><h1>What happens<br><em>beneath the software?</em></h1>
        <p>From the CPU to production systems, follow how software behaves. Choose any question; there is no prescribed route.</p></div>
    </header>
    ${libraryQuery.trim() ? `<section class="lib-search-results" aria-live="polite">${librarySearchResults()}</section>` : `<div class="lib-filter-row" role="group" aria-label="Filter featured topics">
      <button type="button" data-library-filter="all" aria-label="All questions" aria-pressed="${libraryFilter === 'all'}"><span class="lib-filter-full" aria-hidden="true">All questions</span><span class="lib-filter-short" aria-hidden="true">All</span></button>
      <button type="button" data-library-filter="interactive" aria-pressed="${libraryFilter === 'interactive'}">Interactive</button>
      ${LIBRARY_COLLECTIONS.map(group => `<button type="button" data-library-filter="${group.id}" aria-label="${esc(group.title)}" aria-pressed="${libraryFilter === group.id}"><span class="lib-filter-full" aria-hidden="true">${esc(group.title)}</span><span class="lib-filter-short" aria-hidden="true">${esc(group.shortTitle)}</span></button>`).join('')}
    </div>
    <div class="lib-question-layout${sidebar ? ' has-side' : ''}">
      <section class="lib-featured" aria-live="polite">${libraryShowAllTopics ? libraryAllTopics() : libraryFeaturedTopics()}</section>
      ${sidebar}
    </div>`}
    <footer class="lib-footer"><span>${Object.keys(LESSONS).length} authored lessons / ${ids().length} mapped concepts</span><a href="#content">Check lesson coverage ↗</a>
      ${libraryShowAllTopics ? '<span>The topic map includes entries without a written lesson.</span>' : '<span>Start with any question; no sequence required.</span>'}
    </footer>
  </div>`;
}

function libraryDemoPanel(id) {
  const demo = LIBRARY_DEMOS.find(item => item.id === id);
  if (!demo) return '';
  return `<section class="lib-mechanism-link"><div><span class="lib-kicker">INTERACTIVE MECHANISM</span><h2>${esc(demo.title)}</h2><p>${esc(demo.summary)}</p></div><a href="#${libraryDemoPath(id)}">Open the interactive study <span>↗</span></a></section>`;
}

function libraryDemoHeader(demo) {
  return `<div class="lib-page lib-demo-page" data-demo="${demo.id}">
    <div class="lib-crumb"><a href="#library">Topic Library</a><span>/</span><span>Interactive field study</span></div>
    <header class="lib-demo-head"><span class="lib-kicker">${esc(demo.area)} / MECHANISM STUDY</span><h1>${esc(demo.title)}</h1><p>${esc(demo.summary)}</p></header>`;
}

function libraryDemoFooter(demoId) {
  const links = (LIBRARY_DEMO_RELATED[demoId] || []).map(id => ALL[id] ? `<a href="#${libraryPath(id)}">${esc(ALL[id].name)} <span>↗</span></a>` : '').join('');
  return `<div class="lib-demo-related"><span class="lib-kicker">RELATED CONCEPTS</span>${links}<a href="#library">Choose another question ↗</a></div></div>`;
}

const CPU_PROGRAM = [
  { op: 'LOADI R2, 7', kind: 'immediate', dest: 'R2', value: 7 },
  { op: 'LOADI R3, 5', kind: 'immediate', dest: 'R3', value: 5 },
  { op: 'ADD R1, R2, R3', kind: 'add', dest: 'R1', left: 'R2', right: 'R3' },
  { op: 'STORE [0x0100], R1', kind: 'store', source: 'R1', address: 0x0100 }
];
const CPU_STAGES = [
  ['Fetch', 'The program counter addresses the next instruction. Instruction bytes arrive from the instruction cache; the data cache is not involved in this register-only work.'],
  ['Decode', 'The decoder interprets the opcode and selects which registers or immediate values the instruction needs.'],
  ['Read operands', 'The register file supplies the current source values. A load or store would also calculate an address for the data path.'],
  ['Execute', 'The selected execution unit performs the operation. For ADD, the ALU computes the sum; for STORE, it forms the destination address.'],
  ['Write-back', 'The result updates architectural state. A register result is written to the register file; a store sends data through the data cache toward memory.']
];

function libraryCpuTrace() {
  const state = { pc: 0x40, ir: '—', decode: '—', left: '—', right: '—', alu: '—', r1: 0, r2: 0, r3: 0, memory: 0 };
  const events = [];
  CPU_PROGRAM.forEach((instruction, index) => {
    const address = 0x40 + index * 4;
    for (let stage = 0; stage < CPU_STAGES.length; stage++) {
      if (stage === 0) { state.pc = address; state.ir = instruction.op; }
      if (stage === 1) state.decode = instruction.kind === 'add' ? 'ADD · R2, R3 → R1' : instruction.kind === 'store' ? 'STORE · R1 → [0x0100]' : `LOADI · ${instruction.dest}`;
      if (stage === 2) {
        state.left = instruction.kind === 'add' ? state[instruction.left.toLowerCase()] : instruction.kind === 'store' ? state[instruction.source.toLowerCase()] : instruction.value;
        state.right = instruction.kind === 'add' ? state[instruction.right.toLowerCase()] : instruction.kind === 'store' ? instruction.address : '—';
      }
      if (stage === 3) state.alu = instruction.kind === 'add' ? Number(state.left) + Number(state.right) : instruction.kind === 'store' ? `address 0x${instruction.address.toString(16).padStart(4, '0')}` : instruction.value;
      if (stage === 4) {
        if (instruction.kind === 'immediate' || instruction.kind === 'add') state[instruction.dest.toLowerCase()] = instruction.kind === 'add' ? Number(state.alu) : instruction.value;
        if (instruction.kind === 'store') state.memory = Number(state.left);
        state.pc = address + 4;
      }
      events.push({ instruction: instruction.op, instructionIndex: index, stage, state: { ...state } });
    }
  });
  return events;
}

function libraryCpuDiagram(event) {
  const state = event.state;
  const active = event.stage;
  const component = (stage, x, y, width, title, value, detail, cls = '') => `<g class="lib-cpu-part ${cls} ${active === stage ? 'is-active' : ''}" data-library-stage="${stage}" role="button" tabindex="0" aria-label="Inspect ${title}">
    <rect x="${x}" y="${y}" width="${width}" height="76" rx="2"/><text class="lib-svg-label" x="${x + 12}" y="${y + 22}">${title}</text><text class="lib-svg-value" x="${x + 12}" y="${y + 47}">${esc(String(value))}</text><text class="lib-svg-detail" x="${x + 12}" y="${y + 65}">${detail}</text></g>`;
  return `<svg class="lib-diagram lib-cpu-diagram" viewBox="0 0 1000 300" role="img" aria-labelledby="cpu-svg-title cpu-svg-desc">
    <title id="cpu-svg-title">CPU instruction execution simulator</title><desc id="cpu-svg-desc">Instruction bytes flow from the instruction cache through the program counter, decoder, register file and ALU. Results return to registers or travel through the data cache to memory.</desc>
    <defs><marker id="libCpuArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8" fill="none" stroke="#8fa59a"/></marker></defs>
    <text class="lib-svg-caption" x="22" y="24">INSTRUCTION ${String(event.instructionIndex + 1).padStart(2, '0')} / ${CPU_PROGRAM.length} · ${event.instruction}</text>
    <rect class="lib-cpu-boundary" x="20" y="42" width="960" height="218" rx="3"/><text class="lib-svg-caption" x="37" y="63">PROCESSOR STATE / REGISTER-ONLY OPERATIONS DO NOT READ DATA MEMORY</text>
    ${component(0, 40, 100, 140, 'PC', `0x${state.pc.toString(16).padStart(4, '0')}`, 'next instruction address', 'lib-cpu-dark')}
    ${component(0, 218, 100, 190, 'Instruction register', state.ir, 'fetched instruction')}
    ${component(1, 446, 100, 150, 'Decoder', state.decode, 'opcode and controls', 'lib-cpu-warm')}
    ${component(2, 632, 100, 150, 'Register file', `R1 ${state.r1} · R2 ${state.r2} · R3 ${state.r3}`, 'read source operands')}
    ${component(3, 818, 100, 140, 'ALU', String(state.alu), 'selected operation', 'lib-cpu-dark')}
    <path d="M180 139h36m192 0h36m150 0h36m150 0h36" class="lib-flow" marker-end="url(#libCpuArrow)"/>
    ${component(4, 632, 198, 150, 'Write-back', `R1 ${state.r1} · R2 ${state.r2} · R3 ${state.r3}`, 'commit result to state', 'lib-cpu-warm')}
    <g class="lib-cpu-part ${active === 4 && event.instruction.startsWith('STORE') ? 'is-active' : ''}" data-library-stage="4" role="button" tabindex="0" aria-label="Inspect data memory write-back">
      <rect x="818" y="198" width="140" height="76" rx="2"/><text class="lib-svg-label" x="830" y="220">Data memory</text><text class="lib-svg-value" x="830" y="245">[0x0100] ${state.memory}</text><text class="lib-svg-detail" x="830" y="263">via D-cache for STORE</text></g>
    <path d="M888 176v19m-74 17h-25" class="lib-flow" marker-end="url(#libCpuArrow)"/>
  </svg>`;
}

function libraryStageButtons(demo, stages, selected) {
  return `<div class="lib-stage-strip" role="group" aria-label="Select a mechanism stage">${stages.map((stage, index) => `<button type="button" data-library-stage="${index}" aria-pressed="${index === selected}"><span>${String(index + 1).padStart(2, '0')}</span>${esc(stage[0])}</button>`).join('')}</div>`;
}

function libraryCpuPage(demo) {
  const events = libraryCpuTrace();
  const selected = Math.min(librarySteps.cpu, events.length - 1);
  const event = events[selected];
  const stage = CPU_STAGES[event.stage];
  return `${libraryDemoHeader(demo)}
    <section class="lib-sim-intro"><p>The core below runs four teaching instructions. Advance one pipeline stage at a time and watch the program counter, registers and memory change. This is a simplified single-issue, in-order model—not a modern CPU pipeline.</p>
      <div class="lib-code-list">${CPU_PROGRAM.map((instruction, index) => `<span class="${event.instructionIndex === index ? 'is-current' : ''}"><i>0x${(0x40 + index * 4).toString(16).padStart(4, '0')}</i><code>${instruction.op}</code></span>`).join('')}</div>
    </section>
    ${libraryStageButtons('cpu', CPU_STAGES, event.stage)}
    <section class="lib-workbench" aria-label="CPU instruction state">
      <div class="lib-visual-field"><div class="lib-diagram-scroll">${libraryCpuDiagram(event)}</div><div class="lib-signal"><span>ACTIVE OPERATION</span><strong>${esc(event.instruction)} · ${esc(stage[0])}</strong></div></div>
      <aside class="lib-inspector" aria-live="polite"><span class="lib-kicker">INSTRUCTION ${String(event.instructionIndex + 1).padStart(2, '0')} / STAGE ${String(event.stage + 1).padStart(2, '0')}</span>
        <h2>${esc(stage[0])}</h2><p>${esc(stage[1])}</p><dl><dt>PC</dt><dd>0x${event.state.pc.toString(16).padStart(4, '0')}</dd><dt>IR</dt><dd>${esc(event.state.ir)}</dd><dt>Registers</dt><dd>R1=${event.state.r1} · R2=${event.state.r2} · R3=${event.state.r3}</dd><dt>Memory</dt><dd>[0x0100]=${event.state.memory}</dd></dl>
        <div class="lib-step-controls"><button data-library-step="-1" data-library-demo="cpu" ${selected === 0 ? 'disabled' : ''}>← Previous</button><span>${selected + 1} / ${events.length}</span><button data-library-step="1" data-library-demo="cpu" ${selected === events.length - 1 ? 'disabled' : ''}>Next →</button></div>
      </aside>
    </section>
    <p class="lib-technical-note"><b>Model boundary.</b> Real processors overlap stages, predict branches and may execute independent instructions out of order. Here, each stage is separated so the state change is visible. An ADD reads registers; only the final STORE uses the data-memory path.</p>
    ${libraryDemoFooter('cpu')}`;
}

const PROGRAM_MODES = {
  native: {
    label: 'C · native',
    source: 'C source',
    code: 'int total(int a, int b) { return a + b; }',
    translator: 'compiler + linker',
    representation: 'native machine code',
    artifact: 'ELF / executable',
    runtime: 'OS loader',
    process: 'mapped code · stack · heap',
    cpu: 'application instructions',
    note: 'Compilation happens before launch. The loader maps a native executable into a new process.'
  },
  cpython: {
    label: 'Python · CPython',
    source: 'Python source',
    code: 'def total(a, b): return a + b',
    translator: 'parser + compiler',
    representation: 'bytecode / code object',
    artifact: '.pyc may cache code',
    runtime: 'CPython evaluation loop',
    process: 'interpreter process · objects',
    cpu: 'CPython native instructions',
    note: 'CPython compiles code objects to bytecode, then interprets them. The CPU executes CPython machine instructions—not Python bytecode directly.'
  },
  jvm: {
    label: 'Java · JVM',
    source: 'Java source',
    code: 'int total(int a, int b)',
    translator: 'javac',
    representation: 'JVM bytecode',
    artifact: '.class / JAR',
    runtime: 'JVM interpreter / JIT',
    process: 'JVM process · managed heap',
    cpu: 'JVM native instructions',
    note: 'javac produces bytecode. A JVM can interpret it and compile frequently used code to native instructions at runtime.'
  }
};
const PROGRAM_STAGES = [
  ['Source', 'A source file is input, not a running process. It expresses a program in a language; no application instruction has executed yet.'],
  ['Translate', 'The implementation checks and transforms the source. A compiler may run before launch; an interpreter or runtime may also compile after process startup.'],
  ['Representation', 'Native machine code is defined by a CPU instruction set. Bytecode belongs to a virtual machine and is not automatically CPU machine code.'],
  ['Process + runtime', 'The operating system creates a process and address space. A loader or language runtime maps code, initializes state and provides execution machinery.'],
  ['CPU + kernel', 'The CPU executes native instructions. File and network work crosses into the kernel through system calls; the scheduler shares CPU time among runnable threads.']
];

function libraryProgramDiagram(mode, selected) {
  const labels = [mode.source, mode.translator, mode.representation, mode.runtime, mode.cpu];
  const x = [30, 232, 434, 636, 838];
  const classFor = index => `lib-program-node ${selected === index ? 'is-active' : ''} ${index === 3 ? 'is-runtime' : ''}`;
  return `<svg class="lib-diagram lib-program-diagram" viewBox="0 0 1040 310" role="img" aria-labelledby="program-svg-title program-svg-desc">
    <title id="program-svg-title">${esc(mode.label)} execution path</title><desc id="program-svg-desc">Source text is translated into a language-specific representation, loaded into an operating-system process, then executed by the CPU through the selected runtime.</desc>
    <defs><marker id="libProgramArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8" fill="none" stroke="#8fa59a"/></marker></defs>
    <text class="lib-svg-caption" x="24" y="26">SELECTED IMPLEMENTATION / BUILD PHASE ≠ RUN PHASE</text>
    ${labels.map((label, index) => `<g class="${classFor(index)}" data-library-stage="${index}" role="button" tabindex="0" aria-label="Inspect ${PROGRAM_STAGES[index][0]}">
      <rect x="${x[index]}" y="80" width="172" height="82" rx="2"/><text class="lib-svg-detail" x="${x[index] + 13}" y="102">${PROGRAM_STAGES[index][0].toUpperCase()}</text><text class="lib-svg-value" x="${x[index] + 13}" y="130">${esc(label)}</text>
    </g>`).join('')}
    ${x.slice(0, 4).map((position, index) => `<path d="M${position + 172} 121h30" class="lib-flow ${selected === index + 1 ? 'is-active' : ''}" marker-end="url(#libProgramArrow)"/>`).join('')}
    <rect class="lib-process-boundary ${selected >= 3 ? 'is-active' : ''}" x="230" y="199" width="780" height="76" rx="2"/>
    <text class="lib-svg-caption" x="248" y="220">OPERATING-SYSTEM PROCESS / VIRTUAL ADDRESS SPACE</text>
    <text class="lib-svg-value" x="248" y="249">${esc(mode.process)}</text>
    <text class="lib-svg-detail" x="712" y="249">HEAP · STACK · MAPPED CODE · SYSTEM CALLS</text>
    <path d="M722 162v36" class="lib-flow ${selected === 3 ? 'is-active' : ''}" marker-end="url(#libProgramArrow)"/>
  </svg>`;
}

function libraryProgramPage(demo) {
  const mode = PROGRAM_MODES[libraryProgramMode];
  const selected = Math.min(librarySteps.program, PROGRAM_STAGES.length - 1);
  const stage = PROGRAM_STAGES[selected];
  return `${libraryDemoHeader(demo)}
    <div class="lib-mode-switch" role="group" aria-label="Choose a language implementation">${Object.entries(PROGRAM_MODES).map(([key, item]) => `<button data-library-mode="${key}" aria-pressed="${libraryProgramMode === key}">${esc(item.label)}</button>`).join('')}</div>
    <section class="lib-sim-intro"><p>There is no single “run a program” pipeline. Select an implementation; the source, intermediate form, runtime and work done by the CPU change.</p><div class="lib-code-sample"><span>EXAMPLE SOURCE</span><code>${esc(mode.code)}</code></div></section>
    ${libraryStageButtons('program', PROGRAM_STAGES, selected)}
    <section class="lib-workbench" aria-label="Program execution stages"><div class="lib-visual-field"><div class="lib-diagram-scroll">${libraryProgramDiagram(mode, selected)}</div>
      <div class="lib-signal"><span>SELECTED PATH</span><strong>${esc(mode.source)} → ${esc(mode.representation)} → ${esc(mode.runtime)}</strong></div></div>
      <aside class="lib-inspector" aria-live="polite"><span class="lib-kicker">${esc(mode.label)} / STAGE ${String(selected + 1).padStart(2, '0')}</span><h2>${esc(stage[0])}</h2><p>${esc(stage[1])}</p>
        <dl><dt>Tool</dt><dd>${esc(mode.translator)}</dd><dt>Artifact</dt><dd>${esc(mode.artifact)}</dd><dt>Runtime</dt><dd>${esc(mode.runtime)}</dd><dt>CPU executes</dt><dd>${esc(mode.cpu)}</dd></dl>
        <div class="lib-step-controls"><button data-library-step="-1" data-library-demo="program" ${selected === 0 ? 'disabled' : ''}>← Previous</button><span>${selected + 1} / ${PROGRAM_STAGES.length}</span><button data-library-step="1" data-library-demo="program" ${selected === PROGRAM_STAGES.length - 1 ? 'disabled' : ''}>Next →</button></div>
      </aside>
    </section>
    <p class="lib-technical-note"><b>Important distinction.</b> The interpreter is itself a native program. For CPython, the CPU executes CPython's machine instructions while the evaluation loop reads Python bytecode and applies its semantics.</p>
    ${libraryDemoFooter('program')}`;
}

const HTTP_STAGES = [
  ['Client', 'The client parses scheme, host, port and path. It prepares HTTP intent but needs an address and a usable connection before it can send.'],
  ['DNS', 'A resolver may satisfy the name from cache or query DNS. Name resolution is separate from TCP and may not happen for every request.'],
  ['IP network', 'Packets are forwarded hop by hop using destination prefixes. IP does not guarantee delivery, order or a fixed route.'],
  ['TCP', 'For a new TCP connection, SYN, SYN-ACK and ACK establish endpoint sequence state. TCP provides an ordered byte stream, not HTTP message boundaries.'],
  ['TLS', 'TLS authenticates the peer and negotiates traffic keys. HTTP data is protected inside TLS records; TLS is not the application protocol.'],
  ['HTTP', 'HTTP contributes method, target, fields and message semantics. For HTTPS, the HTTP bytes are encrypted while on the wire.'],
  ['Server socket', 'The server host receives packets. The kernel reassembles the TCP stream and makes bytes available through a socket to a listening process.'],
  ['TLS + parser', 'A TLS endpoint decrypts records, then an HTTP parser identifies the request. TLS often terminates at a proxy rather than in application code.'],
  ['Proxy / route', 'A reverse proxy or load balancer may select a service and forward the request. This hop is common but not required.'],
  ['Application', 'The server runtime dispatches the parsed request to a handler, which validates input, authorizes work and applies application rules.'],
  ['Database', 'The handler may read or commit data. A database call is application work, not an HTTP or TCP layer. The response then travels back through the established path.']
];

function libraryHttpDiagram(selected) {
  const node = (stage, x, y, width, label, detail, kind = '') => `<g class="lib-http-node ${selected === stage ? 'is-active' : ''} ${kind}" data-library-stage="${stage}" role="button" tabindex="0" aria-label="Inspect ${label}">
    <rect x="${x}" y="${y}" width="${width}" height="52" rx="2"/><text class="lib-svg-label" x="${x + 10}" y="${y + 20}">${label}</text><text class="lib-svg-detail" x="${x + 10}" y="${y + 39}">${detail}</text></g>`;
  return `<svg class="lib-diagram lib-http-diagram" viewBox="0 0 1120 390" role="img" aria-labelledby="http-svg-title http-svg-desc">
    <title id="http-svg-title">HTTP request path from client through network to an application</title>
    <desc id="http-svg-desc">A browser resolves a name, routes IP packets through network hops, establishes TCP and TLS, sends HTTP data to a server socket, parser, optional proxy and application handler.</desc>
    <defs><marker id="libHttpArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8" fill="none" stroke="#8fa59a"/></marker></defs>
    <text class="lib-svg-caption" x="20" y="25">HTTPS OVER TCP / NAME LOOKUP, CONNECTION SETUP AND REQUEST DATA ARE DISTINCT EVENTS</text>
    <rect class="lib-http-zone" x="18" y="48" width="210" height="300" rx="2"/><text class="lib-svg-caption" x="34" y="70">CLIENT HOST</text>
    ${node(0, 35, 91, 174, 'Browser / client', 'URL → request intent', 'lib-http-client-node')}
    ${node(1, 35, 157, 174, 'DNS resolver', 'cached or queried', 'lib-http-warm')}
    <text class="lib-svg-detail" x="38" y="242">DNS IS A SEPARATE LOOKUP</text>
    <path d="M125 143v12" class="lib-flow" marker-end="url(#libHttpArrow)"/>
    <path d="M229 121C285 121 290 91 339 91s61 60 108 60 60-62 108-62 55 63 102 63" class="lib-flow ${selected === 2 ? 'is-active' : ''}" marker-end="url(#libHttpArrow)"/>
    ${node(2, 284, 205, 88, 'Router 1', 'next hop', 'lib-http-route')}
    ${node(2, 423, 205, 88, 'Router 2', 'forwarding', 'lib-http-route')}
    ${node(2, 562, 205, 88, 'Router 3', 'destination', 'lib-http-route')}
    <path d="M372 231h50m89 0h50" class="lib-flow" marker-end="url(#libHttpArrow)"/>
    <path d="M338 86C430 42 566 42 659 86" class="lib-flow lib-flow-dash ${selected === 3 ? 'is-active' : ''}" marker-end="url(#libHttpArrow)"/>
    <text class="lib-svg-detail" x="415" y="54">TCP: SYN ↔ SYN-ACK ↔ ACK</text>
    <path d="M343 324C442 365 564 365 664 324" class="lib-flow lib-flow-dash ${selected === 4 ? 'is-active' : ''}" marker-end="url(#libHttpArrow)"/>
    <text class="lib-svg-detail" x="419" y="370">TLS: AUTHENTICATE + AGREE KEYS</text>
    <rect class="lib-http-zone" x="675" y="48" width="426" height="300" rx="2"/><text class="lib-svg-caption" x="694" y="70">SERVER ENDPOINT / LAYERS INSIDE THE HOST</text>
    ${node(5, 697, 89, 180, 'HTTP message', 'encrypted on the wire', 'lib-http-warm')}
    ${node(6, 895, 89, 181, 'NIC + kernel socket', 'TCP receive queue', 'lib-http-node-dark')}
    ${node(7, 697, 155, 180, 'TLS termination', 'decrypt records', 'lib-http-warm')}
    ${node(7, 895, 155, 181, 'HTTP parser', 'method · target · body', 'lib-http-node-dark')}
    ${node(8, 697, 221, 180, 'Reverse proxy', 'optional routing hop', 'lib-http-node-dark')}
    ${node(9, 895, 221, 181, 'Application handler', 'dispatch + policy', 'lib-http-client-node')}
    ${node(10, 796, 287, 181, 'Database / response', 'optional application work', 'lib-http-warm')}
    <path d="M877 115h17m-105 66v37m198-71v-11m-90 52h15m-108 92v-12m198-52v54" class="lib-flow" marker-end="url(#libHttpArrow)"/>
    <circle class="lib-http-packet" cx="${selected < 2 ? 229 : selected < 3 ? 340 : selected < 4 ? 423 : selected < 5 ? 562 : selected < 8 ? 697 : 895}" cy="${selected < 2 ? 121 : selected < 3 ? 91 : selected < 5 ? 231 : selected < 8 ? 115 : 247}" r="6"/>
  </svg>`;
}

function libraryHttpPage(demo) {
  const selected = Math.min(librarySteps.http, HTTP_STAGES.length - 1);
  const stage = HTTP_STAGES[selected];
  return `${libraryDemoHeader(demo)}${libraryStageButtons('http', HTTP_STAGES, selected)}
    <section class="lib-workbench" aria-label="HTTP request route"><div class="lib-visual-field"><div class="lib-diagram-scroll">${libraryHttpDiagram(selected)}</div>
      <div class="lib-signal"><span>REQUEST TRACE / STAGE ${String(selected + 1).padStart(2, '0')}</span><strong>${esc(stage[0])} · ${esc(stage[1].split('.')[0])}</strong></div></div>
      <aside class="lib-inspector" aria-live="polite"><span class="lib-kicker">LAYER ${String(selected + 1).padStart(2, '0')} / ${HTTP_STAGES.length}</span><h2>${esc(stage[0])}</h2><p>${esc(stage[1])}
        ${selected === 3 ? '<br><br><b>Handshake state:</b> the SYN consumes one sequence number; the SYN-ACK acknowledges the next expected client byte.' : ''}
        ${selected === 4 ? '<br><br><b>Layer boundary:</b> TLS protects the channel. HTTP defines the request and response carried through it.' : ''}</p>
        <dl><dt>Transport</dt><dd>${selected < 3 ? 'Not established yet' : selected < 6 ? 'TCP byte stream' : 'Kernel socket bytes'}</dd><dt>Connection</dt><dd>${selected < 3 ? 'Resolve and route' : selected < 4 ? 'SYN exchange' : 'Established or reused'}</dd><dt>Optional hop</dt><dd>${selected >= 8 ? 'Proxy / load balancer' : 'May be absent'}</dd></dl>
        <div class="lib-step-controls"><button data-library-step="-1" data-library-demo="http" ${selected === 0 ? 'disabled' : ''}>← Previous</button><span>${selected + 1} / ${HTTP_STAGES.length}</span><button data-library-step="1" data-library-demo="http" ${selected === HTTP_STAGES.length - 1 ? 'disabled' : ''}>Next →</button></div>
      </aside>
    </section>
    <p class="lib-technical-note"><b>Connection reuse matters.</b> A browser may reuse a TCP/TLS connection, so DNS, TCP and TLS setup are not necessarily repeated for every HTTP request. This trace shows a new HTTPS-over-TCP connection; HTTP/3 uses QUIC over UDP instead.</p>
    ${libraryDemoFooter('http')}`;
}

const TCP_STAGES = [
  { name: 'SYN', client: 'SYN-SENT', server: 'LISTEN', clientSeq: 1000, serverSeq: '—', ack: '—', explanation: 'The client chooses initial sequence number 1000 and sends SYN. The SYN consumes one sequence number. The server has not yet acknowledged the client.' },
  { name: 'SYN-ACK', client: 'SYN-SENT', server: 'SYN-RECEIVED', clientSeq: 1000, serverSeq: 9000, ack: 1001, explanation: 'The server chooses initial sequence number 9000 and acknowledges 1001: the next client sequence number it expects. It records half-open connection state.' },
  { name: 'ACK', client: 'ESTABLISHED', server: 'ESTABLISHED', clientSeq: 1001, serverSeq: 9000, ack: 9001, explanation: 'The client acknowledges 9001, the next server sequence number expected. Both endpoints now consider the connection established; application data can follow.' }
];

function libraryTcpDiagram(selected) {
  return `<svg class="lib-diagram lib-tcp-diagram" viewBox="0 0 900 300" role="img" aria-labelledby="tcp-svg-title tcp-svg-desc">
    <title id="tcp-svg-title">TCP three-way handshake with sequence and acknowledgment numbers</title>
    <desc id="tcp-svg-desc">Client and server exchange SYN, SYN-ACK and ACK. Sequence numbers are consumed by SYN and acknowledgments name the next byte expected.</desc>
    <defs><marker id="libTcpArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8" fill="none" stroke="#8fa59a"/></marker></defs>
    <text class="lib-svg-caption" x="24" y="26">NEW TCP CONNECTION / PURE HANDSHAKE EXAMPLE</text>
    <text class="lib-svg-value" x="98" y="63">CLIENT</text><text class="lib-svg-value" x="722" y="63">SERVER</text>
    <path d="M130 78v190m650-190v190" class="lib-tcp-lifeline"/>
    ${TCP_STAGES.map((stage, index) => {
      const y = 110 + index * 67;
      const current = selected === index;
      const direction = index === 1 ? `M780 ${y}H130` : `M130 ${y}H780`;
      const labelX = index === 1 ? 330 : 530;
      return `<g class="lib-tcp-message ${current ? 'is-active' : ''}" data-library-stage="${index}" role="button" tabindex="0" aria-label="Inspect ${stage.name} handshake message">
        <path d="${direction}" marker-end="url(#libTcpArrow)"/><text x="${labelX}" y="${y - 10}">${stage.name}</text>
        <text class="lib-tcp-seq" x="${labelX}" y="${y + 14}">${index === 0 ? 'seq=1000' : index === 1 ? 'seq=9000 · ack=1001' : 'seq=1001 · ack=9001'}</text></g>`;
    }).join('')}
    <text class="lib-svg-detail" x="24" y="289">SYN CONSUMES A SEQUENCE NUMBER · ACK = NEXT BYTE EXPECTED</text>
  </svg>`;
}

function libraryTcpPage(demo) {
  const selected = Math.min(librarySteps.tcp, TCP_STAGES.length - 1);
  const stage = TCP_STAGES[selected];
  return `${libraryDemoHeader(demo)}${libraryStageButtons('tcp', TCP_STAGES.map(item => [item.name]), selected)}
    <section class="lib-workbench"><div class="lib-visual-field"><div class="lib-diagram-scroll">${libraryTcpDiagram(selected)}</div><div class="lib-endpoint-state">
      <div><span>CLIENT STATE</span><b>${stage.client}</b><small>next seq ${stage.clientSeq}</small></div><div><span>SERVER STATE</span><b>${stage.server}</b><small>${stage.serverSeq === '—' ? 'no initial sequence yet' : `initial seq ${stage.serverSeq}`}</small></div>
    </div></div><aside class="lib-inspector" aria-live="polite"><span class="lib-kicker">HANDSHAKE MESSAGE ${selected + 1} / 3</span><h2>${stage.name}</h2><p>${stage.explanation}</p><dl><dt>Sequence</dt><dd>${stage.clientSeq}</dd><dt>Acknowledgment</dt><dd>${stage.ack}</dd><dt>Server state</dt><dd>${stage.server}</dd></dl>
      <div class="lib-step-controls"><button data-library-step="-1" data-library-demo="tcp" ${selected === 0 ? 'disabled' : ''}>← Previous</button><span>${selected + 1} / 3</span><button data-library-step="1" data-library-demo="tcp" ${selected === 2 ? 'disabled' : ''}>Next →</button></div>
    </aside></section>
    <p class="lib-technical-note"><b>Scope.</b> This is the three-message setup, not connection teardown. Real initial sequence numbers are selected dynamically, and TCP options can be negotiated in the SYN exchange. An ACK acknowledges the next sequence number expected, not a packet identity.</p>
    ${libraryDemoFooter('tcp')}`;
}

function libraryScheduleTimeline(policy) {
  const jobs = [{ id: 'P1', arrival: 0, burst: 5 }, { id: 'P2', arrival: 2, burst: 3 }, { id: 'P3', arrival: 3, burst: 1 }];
  const segments = [];
  if (policy === 'fcfs') {
    let time = 0;
    for (const [index, job] of jobs.entries()) {
      const start = Math.max(time, job.arrival);
      const end = start + job.burst;
      segments.push({ id: job.id, start, end, remainingAfter: 0, queueAfter: jobs.slice(index + 1).filter(next => next.arrival <= end).map(next => next.id) });
      time = start + job.burst;
    }
  } else {
    const remaining = Object.fromEntries(jobs.map(job => [job.id, job.burst]));
    const ready = [];
    let time = 0, next = 0;
    while (jobs.some(job => remaining[job.id] > 0)) {
      while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++].id);
      if (!ready.length) { time = jobs[next].arrival; continue; }
      const id = ready.shift(), start = time, duration = Math.min(2, remaining[id]);
      time += duration;
      remaining[id] -= duration;
      while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++].id);
      if (remaining[id]) ready.push(id);
      segments.push({ id, start, end: time, remainingAfter: remaining[id], queueAfter: [...ready] });
    }
  }
  return segments;
}

function librarySchedulePage(demo) {
  const segments = libraryScheduleTimeline(librarySchedulePolicy);
  const selected = Math.min(libraryScheduleSegment, segments.length - 1);
  const segment = segments[selected];
  const width = Math.max(0, segment.end - segment.start);
  return `${libraryDemoHeader(demo)}
    <div class="lib-mode-switch" role="group" aria-label="Select CPU scheduling policy"><button data-library-policy="fcfs" aria-pressed="${librarySchedulePolicy === 'fcfs'}">First come, first served</button><button data-library-policy="rr" aria-pressed="${librarySchedulePolicy === 'rr'}">Round robin · quantum 2</button></div>
    <section class="lib-sim-intro"><p>Three jobs arrive with different CPU bursts. Select a policy, then inspect each run interval. Round robin preempts a job after its time slice and returns it to the ready queue if it still has work.</p><div class="lib-code-list"><span><i>ARRIVAL</i><code>P1 0 / 5 units</code></span><span><i>ARRIVAL</i><code>P2 2 / 3 units</code></span><span><i>ARRIVAL</i><code>P3 3 / 1 unit</code></span></div></section>
    <section class="lib-schedule"><div class="lib-schedule-label"><span>CPU TIME / ${librarySchedulePolicy === 'fcfs' ? 'NON-PREEMPTIVE' : 'PREEMPTIVE QUANTUM 2'}</span><span>0 → ${segments.at(-1).end}</span></div>
      <div class="lib-time-axis">${Array.from({ length: segments.at(-1).end + 1 }, (_, index) => `<span>${index}</span>`).join('')}</div>
      <div class="lib-timeline" role="group" aria-label="Scheduled CPU intervals">${segments.map((item, index) => `<button class="lib-time-segment ${index === selected ? 'is-active' : ''}" style="flex:0 0 ${100 * (item.end - item.start) / segments.at(-1).end}%;--segment-color:${item.id === 'P1' ? '#e7835b' : item.id === 'P2' ? '#78b3c2' : '#b6cb79'}" data-library-segment="${index}" aria-pressed="${index === selected}" aria-label="${item.id} runs from ${item.start} to ${item.end}">${item.id}<small>${item.start}–${item.end}</small></button>`).join('')}</div>
    </section>
    <section class="lib-workbench lib-schedule-workbench">    <div class="lib-queue-view"><div><span>READY AFTER INTERVAL</span><div class="lib-queue">${segment.queueAfter.map(id => `<b>${id}</b>`).join('') || '<i>empty at this instant</i>'}</div></div><div class="lib-running"><span>CPU / RUNNING</span><b>${segment.id}</b><small>time ${segment.start}–${segment.end} · ${width} unit${width === 1 ? '' : 's'}</small></div><div><span>REMAINING AFTER THIS SLICE</span><b>${segment.remainingAfter} units</b></div></div>
      <aside class="lib-inspector" aria-live="polite"><span class="lib-kicker">DISPATCH ${selected + 1} / ${segments.length}</span><h2>${segment.id} runs</h2><p>${librarySchedulePolicy === 'fcfs' ? 'FCFS keeps the CPU with the first arrived job until its burst completes. A later short task waits behind the long one.' : `The scheduler gives ${segment.id} up to two CPU time units, then appends it to the ready queue if work remains.`}</p>
        <dl><dt>Start</dt><dd>${segment.start}</dd><dt>Stop</dt><dd>${segment.end}</dd><dt>Policy</dt><dd>${librarySchedulePolicy === 'fcfs' ? 'FCFS' : 'Round robin'}</dd></dl>
        <div class="lib-step-controls"><button data-library-segment="${Math.max(0, selected - 1)}" ${selected === 0 ? 'disabled' : ''}>← Previous</button><span>${selected + 1} / ${segments.length}</span><button data-library-segment="${Math.min(segments.length - 1, selected + 1)}" ${selected === segments.length - 1 ? 'disabled' : ''}>Next →</button></div>
      </aside></section>
    <p class="lib-technical-note"><b>Model boundary.</b> This is a single CPU with no I/O blocking, priorities or context-switch overhead. Real scheduler policies are OS-specific; the timeline isolates only arrival order and preemption.</p>
    ${libraryDemoFooter('schedule')}`;
}

function libraryBtreeState() {
  if (!libraryBtreeInserted) return { root: [30, 60], leaves: [[10, 20], [40, 50, 55], [70, 80]], path: libraryBtreeSearch < 30 ? [0, 3] : libraryBtreeSearch < 60 ? [0, 4] : [0, 5] };
  return { root: [30, 50, 60], leaves: [[10, 20], [40], [52, 55], [70, 80]], path: libraryBtreeSearch < 30 ? [0, 4] : libraryBtreeSearch < 50 ? [0, 5] : libraryBtreeSearch < 60 ? [0, 6] : [0, 7] };
}

function libraryBtreePage(demo) {
  const value = Number(libraryBtreeSearch);
  const state = libraryBtreeState();
  const leaf = state.leaves.findIndex(keys => value >= keys[0] && value <= keys.at(-1));
  const selectedLeaf = leaf < 0 ? state.leaves.length - 1 : leaf;
  const found = state.leaves[selectedLeaf].includes(value);
  const rootKeys = state.root.map(key => `<span>${key}</span>`).join('');
  const leaves = state.leaves.map((keys, index) => `<div class="lib-tree-node ${state.path.includes(index + 4) ? 'is-active' : ''}"><span>${keys.join('  ·  ')}</span><small>leaf page ${index + 1}</small></div>`).join('');
  const pathText = `${state.path.map(index => index === 0 ? `root [${state.root.join(', ')}]` : `leaf [${state.leaves[index - 4].join(', ')}]`).join(' → ')} → ${found ? `found ${value}` : `${value} not present`}`;
  return `${libraryDemoHeader(demo)}
    <section class="lib-sim-intro"><p>Choose a search key and watch the comparisons narrow the page range. Then insert 52. The middle leaf is full, so a B-tree split promotes its median key into the parent before descent.</p>
      <label class="lib-tree-search">Search key <select id="library-btree-search">${[20, 52, 70, 99].map(key => `<option ${String(key) === libraryBtreeSearch ? 'selected' : ''}>${key}</option>`).join('')}</select></label>
      <button class="lib-insert" data-library-insert ${libraryBtreeInserted ? 'disabled' : ''}>${libraryBtreeInserted ? '52 inserted' : 'Insert 52'}</button>
    </section>
    <section class="lib-btree-field" aria-live="polite">
      <div class="lib-tree-root"><span class="lib-tree-caption">ROOT / INTERNAL PAGE</span><div class="lib-tree-node ${state.path.includes(0) ? 'is-active' : ''}">${rootKeys}</div></div>
      <svg class="lib-tree-branches" viewBox="0 0 800 90" aria-hidden="true"><path d="${libraryBtreeInserted ? 'M400 0V28M100 28H700M100 28V88M300 28V88M500 28V88M700 28V88' : 'M400 0V28M160 28H640M160 28V88M400 28V88M640 28V88'}"/></svg>
      <div class="lib-tree-leaves">${leaves}</div>
      <div class="lib-tree-result"><span>LOOKUP PATH</span><code>${esc(pathText)}</code><strong>${found ? 'KEY FOUND' : 'KEY NOT FOUND'}</strong></div>
    </section>
    ${libraryBtreeInserted ? `<p class="lib-technical-note"><b>Split transition.</b> Before descending into the full middle child, [50] moved into the parent. The left child keeps [40], the new right child keeps [55], and [52] is inserted in sorted order. The existing left and right branches stay in place.</p>` : `<p class="lib-technical-note"><b>Model boundary.</b> This is a small B-tree with minimum degree 2: nodes hold up to three keys. PostgreSQL's B-tree is a page-oriented implementation with sibling links and additional concurrency and storage details; this diagram isolates search and split logic.</p>`}
    ${libraryDemoFooter('btree')}`;
}

function libraryDemoPage(id) {
  const demo = LIBRARY_DEMOS.find(item => item.id === id);
  if (!demo) return `<div class="lib-page"><div class="lib-crumb"><a href="#library">Topic Library</a></div><h1>That study is not available.</h1></div>`;
  if (typeof GUIDES !== 'undefined' && GUIDES[id]) return studyPage(demo);
  if (id === 'cpu') return libraryCpuPage(demo);
  if (id === 'program') return libraryProgramPage(demo);
  if (id === 'http') return libraryHttpPage(demo);
  if (id === 'tcp') return libraryTcpPage(demo);
  if (id === 'schedule') return librarySchedulePage(demo);
  return libraryBtreePage(demo);
}

function libraryView() {
  if (libraryDemoId) return libraryDemoPage(libraryDemoId);
  if (sel && ALL[sel]) return libraryTopicPage(ALL[sel]);
  if (dom) {
    const domain = CUR.find(item => item.n === dom);
    if (domain) {
      if (tp) return libraryGroupPage(domain, tp);
      return `<div class="lib-page">${libraryDomainPage(domain)}</div>`;
    }
  }
  return libraryHome();
}

function resetLibraryDemo(id) {
  if (libraryPreviousDemo === id) return;
  libraryPreviousDemo = id;
  if (id && Object.hasOwn(librarySteps, id)) librarySteps[id] = 0;
  if (id === 'program') libraryProgramMode = 'cpython';
  if (id === 'schedule') { librarySchedulePolicy = 'fcfs'; libraryScheduleSegment = 0; }
  if (id === 'btree') { libraryBtreeInserted = false; libraryBtreeSearch = '52'; }
}

function librarySelectStage(stage, demo) {
  const max = { cpu: libraryCpuTrace().length, program: PROGRAM_STAGES.length, http: HTTP_STAGES.length, tcp: TCP_STAGES.length }[demo];
  if (!max) return;
  librarySteps[demo] = Math.max(0, Math.min(max - 1, Number(stage)));
}

function libraryActivateStage(stage) {
  const index = Number(stage);
  if (libraryDemoId === 'cpu') {
    const instruction = Math.floor(librarySteps.cpu / CPU_STAGES.length);
    librarySteps.cpu = instruction * CPU_STAGES.length + Math.max(0, Math.min(CPU_STAGES.length - 1, index));
  } else librarySelectStage(index, libraryDemoId);
}

function libraryAdvance(delta) {
  if (Object.hasOwn(librarySteps, libraryDemoId)) {
    librarySelectStage(librarySteps[libraryDemoId] + delta, libraryDemoId);
  } else if (libraryDemoId === 'schedule') {
    const count = libraryScheduleTimeline(librarySchedulePolicy).length;
    libraryScheduleSegment = Math.max(0, Math.min(count - 1, libraryScheduleSegment + delta));
  }
}

function libraryJumpSection(id, target) {
  const concept = ALL[id];
  if (!concept || !libraryLessonFor(concept)) return;
  const count = libraryLessonSections(concept).length;
  if (!Number.isInteger(target) || target < 0 || target >= count) return;
  const record = db.concepts[id] || (db.concepts[id] = {});
  const { current } = libraryLessonState(concept, count);
  if (target === current) return;
  const visited = new Set(libraryLessonState(concept, count).visited);
  visited.add(current);
  record.librarySection = target;
  record.librarySections = [...visited].sort((a, b) => a - b);
  save();
}

function libraryStepSection(id, delta) {
  const concept = ALL[id];
  if (!concept || !libraryLessonFor(concept)) return;
  const count = libraryLessonSections(concept).length;
  const { current } = libraryLessonState(concept, count);
  libraryJumpSection(id, Math.max(0, Math.min(count - 1, current + delta)));
}

function libraryCompleteSection(id) {
  const concept = ALL[id];
  if (!concept || !libraryLessonFor(concept)) return;
  const count = libraryLessonSections(concept).length;
  const record = db.concepts[id] || (db.concepts[id] = {});
  const visited = new Set(libraryLessonState(concept, count).visited);
  visited.add(libraryLessonState(concept, count).current);
  record.librarySections = [...visited].sort((a, b) => a - b);
  save();
}

function libraryToggleBookmark(id) {
  if (!ALL[id]) return;
  const saved = new Set(db.settings.bookmarks || []);
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  db.settings.bookmarks = [...saved];
  save();
}
