const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
function makeApp() {
  const values = new Map();
  const context = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Object,
    Array,
    String,
    Number,
    RegExp,
    Error,
    storage: values,
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
  };
  vm.createContext(context);
  for (const file of ['curriculum.js', 'store.js', 'lessons.js', 'lessons-http.js', 'lessons-api.js', 'lesson-markdown.js', 'lessons-os.js', 'topic-library.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return context;
}

function makeLibraryApp() {
  const app = makeApp();
  vm.runInContext(`build();
    globalThis.INFO = Array(22).fill('Technical domain description.');
    globalThis.esc = value => String(value ?? '').replace(/[&<>"']/g, char => '&#' + char.charCodeAt(0) + ';');
    let dom = '', tp = '', sel = null;`, app);
  return app;
}

test('curriculum builds the measured domain, topic, and concept inventory', () => {
  const app = makeApp();
  vm.runInContext('build()', app);
  const result = vm.runInContext(`({
    domains: CUR.length,
    topicGroups: CUR.reduce((n, d) => n + topics(d).length, 0),
    conceptEntries: CUR.reduce((n, d) => n + d.subs.length, 0),
    concepts: ids().length,
    uniqueIds: new Set(ids()).size,
    hasRuntimeTrack: CUR.some(d => d.name.includes('Language') && d.subs.some(s => s.topic === 'Runtime'))
  })`, app);
  assert.equal(result.domains, 22);
  assert.equal(result.topicGroups, 129);
  assert.equal(result.conceptEntries, 554);
  assert.equal(result.concepts, 554);
  assert.equal(result.uniqueIds, result.concepts);
  assert.equal(result.hasRuntimeTrack, true);
});

test('written lessons are registered and expose assessment prompts', () => {
  const app = makeApp();
  const result = vm.runInContext(`({
    count: Object.keys(LESSONS).length,
    hasTransactions: !!LESSONS['Transactions/ACID'],
    hasIsolation: !!LESSONS['Transactions/isolation levels'],
    hasExercise: !!LESSONS['Transactions/ACID'].ex,
    hasQuestion: !!LESSONS['Transactions/ACID'].q.length
  })`, app);
  assert.equal(result.count, 64);
  assert.equal(result.hasTransactions, true);
  assert.equal(result.hasIsolation, true);
  assert.equal(result.hasExercise, true);
  assert.equal(result.hasQuestion, true);
});

test('all registered lessons map uniquely to the curriculum and match the measured formats', () => {
  const app = makeApp();
  const result = JSON.parse(vm.runInContext(`build(); JSON.stringify((() => {
    const entries = Object.entries(LESSONS);
    const keys = entries.map(([key]) => key);
    return {
      count: entries.length,
      deep: entries.filter(([, lesson]) => !!lesson.deep).length,
      full: entries.filter(([, lesson]) => !!lesson.full).length,
      compact: entries.filter(([, lesson]) => !lesson.deep && !lesson.full).length,
      unwritten: ids().filter(id => !LESSONS[ALL[id].topic + '/' + ALL[id].name]).length,
      mismatches: keys.filter(key => ids().filter(id => id.endsWith('/' + key)).length !== 1)
    };
  })())`, app));
  assert.equal(result.count, 64);
  assert.equal(result.deep, 31);
  assert.equal(result.full, 23);
  assert.equal(result.compact, 10);
  assert.equal(result.unwritten, 490);
  assert.deepEqual(result.mismatches, []);
});

test('API contract lessons use exact concept keys, 14 parts, quizzes, and linked references', () => {
  const app = makeApp();
  app.esc = value => String(value ?? '').replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
  const results = JSON.parse(vm.runInContext(`build(); JSON.stringify([
    ['GraphQL/query cost limits', '04/GraphQL/query cost limits'],
    ['Contracts/OpenAPI', '04/Contracts/OpenAPI'],
    ['Contracts/schema validation', '04/Contracts/schema validation']
  ].map(([key, cid]) => {
    const lesson = LESSONS[key];
    return {
      key, cid,
      conceptMatches: ids().filter(id => id === cid).length,
      lessonExists: !!lesson,
      parts: lesson?.full?.length,
      nonempty: lesson?.full?.every(part => part.trim().length > 0),
      quizCount: lesson?.quiz?.length,
      refs: lesson?.refs?.map(ref => ref[1]),
      content: lesson?.full?.join('\\n'),
      renderedRefs: lesson ? fullLesson(lesson) : ''
    };
  }))`, app));

  assert.deepEqual(results.map(({ key, cid, conceptMatches, lessonExists, parts, nonempty, quizCount }) =>
    ({ key, cid, conceptMatches, lessonExists, parts, nonempty, quizCount })), [
    { key: 'GraphQL/query cost limits', cid: '04/GraphQL/query cost limits', conceptMatches: 1, lessonExists: true, parts: 14, nonempty: true, quizCount: 3 },
    { key: 'Contracts/OpenAPI', cid: '04/Contracts/OpenAPI', conceptMatches: 1, lessonExists: true, parts: 14, nonempty: true, quizCount: 3 },
    { key: 'Contracts/schema validation', cid: '04/Contracts/schema validation', conceptMatches: 1, lessonExists: true, parts: 14, nonempty: true, quizCount: 3 },
  ]);
  const expectedRefs = [
    [
      'https://spec.graphql.org/draft/#sec-Validation',
      'https://spec.graphql.org/draft/#sec-Coercing-Variables',
    ],
    [
      'https://spec.openapis.org/oas/v3.1.0.html',
      'https://spec.openapis.org/oas/v3.1.0.html#schema-object',
    ],
    [
      'https://json-schema.org/draft/2020-12/json-schema-core.html',
      'https://json-schema.org/understanding-json-schema/reference/object.html',
      'https://spec.openapis.org/oas/v3.1.0.html#schema-object',
    ],
  ];
  for (const [index, lesson] of results.entries()) {
    assert.deepEqual(lesson.refs, expectedRefs[index]);
    for (const ref of lesson.refs) assert.ok(lesson.renderedRefs.includes(`href="${ref}"`));
  }
  assert.match(results[0].content, /coerce_arguments/);
  assert.match(results[0].content, /Aliases create distinct response keys/);
  assert.match(results[0].content, /fragments and honor @include/);
  assert.match(results[0].content, /non-production and incomplete/);
  assert.match(results[1].content, /operationId is unique/);
  assert.match(results[1].content, /customer_id/);
  assert.match(results[1].content, /additionalProperties: false/);
  for (const status of ['201', '400', '409']) assert.ok(results[1].content.includes(status));
  assert.match(results[1].content, /Parse and lint/);
  assert.match(results[2].content, /customer_id/);
  assert.match(results[2].content, /additionalProperties: false/);
  assert.match(results[2].content, /unknown_field/);
  assert.match(results[2].content, /insufficient_stock/);
});

test('assessment evidence is persisted and revision is scheduled', () => {
  const app = makeApp();
  vm.runInContext('build(); addAssessment({cid: ids()[0], type:"Concept explanation", dim:DIMS[0], result:2, notes:"Explained the mechanism."})', app);
  const result = vm.runInContext(`({
    assessments: db.assess.length,
    eventType: db.events.at(-1).type,
    hasNextReview: !!db.concepts[ids()[0]].next,
    evidence: db.assess[0].notes
  })`, app);
  assert.equal(result.assessments, 1);
  assert.equal(result.eventType, 'assessment');
  assert.equal(result.hasNextReview, true);
  assert.equal(result.evidence, 'Explained the mechanism.');
});

test('record creation requires a title and persists valid entries', () => {
  const app = makeApp();
  const result = vm.runInContext(`({
    missingTitle: saveRecord('lab', null, {Problem:'A queue'}),
    saved: saveRecord('lab', null, {title:'Queue worker', Status:'Planned', Problem:'A durable queue'}),
    count: db.records.lab.length
  })`, app);
  assert.equal(result.missingTitle, null);
  assert.equal(result.saved.title, 'Queue worker');
  assert.equal(result.count, 1);
});

test('backup validation rejects malformed assessment results', () => {
  const app = makeApp();
  const result = vm.runInContext(`(() => {
    const backup = blank();
    backup.assess.push({id:'bad-1', date:today(), cid:'x', result:7});
    try { checkBackup(backup); return false; } catch (_) { return true; }
  })()`, app);
  assert.equal(result, true);
});

test('full lessons have all 14 parts and a quiz', () => {
  const app = makeApp();
  const bad = vm.runInContext(`build(); Object.entries(LESSONS).filter(([k,l]) => l.full && (l.full.length!==14 || l.full.some(t=>!t.trim()) || !l.quiz.length || !ids().some(i=>i.endsWith(k)))).map(([k])=>k)`, app);
  assert.equal(bad.length, 0);
});

test('domain 01 has a complete lesson for every concept that renders cleanly', () => {
  const app = makeApp();
  app.esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  app.path = id => 'p-' + id;
  const results = JSON.parse(vm.runInContext(`build(); JSON.stringify(ids().filter(i => i.startsWith('01/')).map(id => {
    const s = ALL[id], l = LESSONS[s.topic + '/' + s.name];
    return { id, ok: !!l?.deep, words: l?.deep?.split(/\\s+/).length, quiz: l?.quiz.filter(q => q[0] && q[1]).length,
      refs: l?.refs.filter(r => /^https:/.test(r[1])).length, html: l ? deepLesson(l, s.d.n) : '' };
  }))`, app));
  assert.equal(results.length, 31);
  for (const r of results) {
    assert.ok(r.ok && r.words > 300 && r.quiz >= 2 && r.refs >= 2, r.id);
    assert.ok(r.html.includes('data-study'), r.id);
    const prose = r.html.replace(/<pre>[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>/g, '');
    assert.doesNotMatch(prose, /\[\[|\*\*|```/, `unrendered markup in ${r.id}`);
  }
});

test('lessons-os.js matches the Markdown sources', () => {
  const { generate } = require('../tools/build-lessons.cjs');
  assert.equal(fs.readFileSync(path.join(root, 'lessons-os.js'), 'utf8'), generate());
});

test('library discovery leads with authored questions and searches into mapped concepts', () => {
  const app = makeLibraryApp();
  const rootPage = vm.runInContext('libraryView()', app);
  assert.match(rootPage, /What happens<br><em>beneath the software/);
  assert.match(rootPage, /How Does a CPU Execute Instructions/);
  assert.match(rootPage, /How do event loops wait for ready sockets/);
  assert.match(rootPage, /href="#library-demo-cpu"/);
  assert.match(rootPage, /href="#library-demo-http"/);
  assert.match(rootPage, /SYN-ACK/);
  assert.match(rootPage, /MUTEX/);
  assert.doesNotMatch(rootPage, /This module explains the units of execution/);
  assert.doesNotMatch(rootPage, /class="lib-domain-entry"/);
  const missingFeatured = JSON.parse(vm.runInContext(`JSON.stringify(LIBRARY_COLLECTIONS.flatMap(group =>
    group.items.filter(item => item.demo ? !LIBRARY_DEMOS.some(demo => demo.id === item.demo) : !ALL[item.id] || !libraryLessonFor(ALL[item.id]))
  ))`, app));
  assert.deepEqual(missingFeatured, []);
  const missingPreviews = JSON.parse(vm.runInContext(`JSON.stringify(LIBRARY_COLLECTIONS.flatMap(group =>
    group.items.filter(item => !libraryMiniDiagram(item).includes('<svg'))
  ))`, app));
  assert.deepEqual(missingPreviews, []);

  vm.runInContext(`libraryQuery = 'TCP handshake';`, app);
  const results = vm.runInContext('libraryView()', app);
  assert.match(results, /How Does the TCP Three-Way Handshake Work/);
  assert.match(results, /library-demo-tcp/);

  vm.runInContext(`libraryQuery = 'DNS records'; libraryShowUnwritten = false;`, app);
  const mappedSearch = vm.runInContext('libraryView()', app);
  assert.match(mappedSearch, /Show mapped concepts without lessons/);
  vm.runInContext(`libraryShowUnwritten = true;`, app);
  assert.match(vm.runInContext('libraryView()', app), /href="#library-02-2-0"/);

  vm.runInContext(`dom = '01'; tp = 'Processes and threads'; sel = '01/Processes and threads/process lifecycle';`, app);
  const lesson = vm.runInContext('libraryView()', app);
  assert.match(lesson, /process lifecycle/i);
  assert.match(lesson, /lib-reader/);
  assert.match(lesson, /LESSON MAP/);
});

test('authored lessons reveal one grouped section at a time and persist reading progress', () => {
  const app = makeLibraryApp();
  const id = '01/Processes and threads/process lifecycle';
  const result = JSON.parse(vm.runInContext(`JSON.stringify((() => {
    const concept = ALL['${id}'];
    const sections = libraryLessonSections(concept);
    const first = libraryLessonRenderer(concept);
    const activeBody = first.slice(first.indexOf('<div class="lib-section-copy">'), first.indexOf('<div class="lib-reader-controls">'));
    libraryJumpSection('${id}', 1);
    const second = libraryLessonRenderer(concept);
    libraryCompleteSection('${id}');
    return {
      count: sections.length,
      titles: sections.map(section => section.title),
      firstShowsLaterSection: activeBody.includes(sections[1].body),
      secondCurrent: libraryLessonState(concept, sections.length).current,
      visited: libraryLessonState(concept, sections.length).visited,
      remaining: libraryLessonRenderer(concept).includes((sections.length - 2) + ' remaining')
    };
  })())`, app));
  assert.ok(result.count > 1 && result.count < 14);
  assert.equal(result.firstShowsLaterSection, false);
  assert.equal(result.secondCurrent, 1);
  assert.deepEqual(result.visited, [0, 1]);
  assert.equal(result.remaining, true);
});

test('interactive mechanism models expose meaningful state transitions', () => {
  const app = makeLibraryApp();
  const result = JSON.parse(vm.runInContext(`JSON.stringify((() => {
    const cpu = libraryCpuTrace();
    const fcfs = libraryScheduleTimeline('fcfs').map(({id, start, end}) => [id, start, end]);
    const roundRobin = libraryScheduleTimeline('rr').map(({id, start, end}) => [id, start, end]);
    libraryBtreeInserted = true;
    return {
      cpuEvents: cpu.length,
      addWriteback: cpu[14].state.r1,
      storeWriteback: cpu[19].state.memory,
      finalPC: cpu[19].state.pc,
      tcp: TCP_STAGES.map(stage => [stage.client, stage.server, stage.ack]),
      fcfs,
      roundRobin,
      btreeContainsInsertedKey: libraryBtreeState().leaves.some(keys => keys.includes(52))
    };
  })())`, app));
  assert.equal(result.cpuEvents, 20);
  assert.equal(result.addWriteback, 12);
  assert.equal(result.storeWriteback, 12);
  assert.equal(result.finalPC, 80);
  assert.deepEqual(result.tcp, [['SYN-SENT', 'LISTEN', '—'], ['SYN-SENT', 'SYN-RECEIVED', 1001], ['ESTABLISHED', 'ESTABLISHED', 9001]]);
  assert.deepEqual(result.fcfs, [['P1', 0, 5], ['P2', 5, 8], ['P3', 8, 9]]);
  assert.deepEqual(result.roundRobin, [['P1', 0, 2], ['P2', 2, 4], ['P1', 4, 6], ['P3', 6, 7], ['P2', 7, 8], ['P1', 8, 9]]);
  assert.equal(result.btreeContainsInsertedKey, true);
});

test('bookmarks survive saving, old-data migration, and backup validation', () => {
  const app = makeLibraryApp();
  const id = '01/Processes and threads/process lifecycle';
  vm.runInContext(`libraryToggleBookmark('${id}')`, app);
  const saved = JSON.parse(app.storage.get('bep-v1'));
  assert.deepEqual(saved.settings.bookmarks, [id]);

  vm.runInContext(`db.settings = {lang:'Generic', intervals:[1,3,7], theme:'light'}; migrate();`, app);
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(db.settings.bookmarks)', app)), []);
  const result = vm.runInContext(`(() => {
    const backup = blank();
    backup.settings.bookmarks = ['${id}'];
    checkBackup(backup);
    backup.settings.bookmarks = [null];
    try { checkBackup(backup); return false; } catch (_) { return true; }
  })()`, app);
  assert.equal(result, true);
});
