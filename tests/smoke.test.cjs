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
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
  };
  vm.createContext(context);
  for (const file of ['curriculum.js', 'store.js', 'lessons.js', 'lessons-http.js', 'lessons-api.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return context;
}

test('curriculum builds 22 domains and stable concept identifiers', () => {
  const app = makeApp();
  vm.runInContext('build()', app);
  const result = vm.runInContext(`({
    domains: CUR.length,
    concepts: ids().length,
    uniqueIds: new Set(ids()).size,
    hasRuntimeTrack: CUR.some(d => d.name.includes('Language') && d.subs.some(s => s.topic === 'Runtime'))
  })`, app);
  assert.equal(result.domains, 22);
  assert.ok(result.concepts > 400);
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
  assert.equal(result.count, 33);
  assert.equal(result.hasTransactions, true);
  assert.equal(result.hasIsolation, true);
  assert.equal(result.hasExercise, true);
  assert.equal(result.hasQuestion, true);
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
