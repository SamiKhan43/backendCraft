const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function makeApp() {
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
    localStorage: { getItem: () => null, setItem: () => {} },
  };
  vm.createContext(context);
  for (const file of [
    'curriculum.js',
    'store.js',
    'lessons.js',
    'lessons-http.js',
    'lessons-api.js',
    'lesson-markdown.js',
    'lessons-os.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  vm.runInContext(`build(); globalThis.esc = value => String(value ?? '').replace(/[&<>"']/g, char => '&#' + char.charCodeAt(0) + ';');`, context);
  return context;
}

test('all Computing and OS concepts have substantial Markdown lessons', () => {
  const app = makeApp();
  const lessons = JSON.parse(vm.runInContext(`JSON.stringify(ids().filter(id => id.startsWith('01/')).map(id => {
    const concept = ALL[id], lesson = LESSONS[concept.topic + '/' + concept.name];
    return {
      id,
      words: lesson?.deep?.split(/\\s+/).length,
      questions: lesson?.quiz.filter(([question, answer]) => question && answer).length,
      references: lesson?.refs.filter(([, url]) => /^https:/.test(url)).length,
      rendered: lesson ? deepLesson(lesson, concept.d.n) : ''
    };
  }))`, app));

  assert.equal(lessons.length, 31);
  for (const lesson of lessons) {
    assert.ok(lesson.words > 300 && lesson.questions >= 2 && lesson.references >= 2, lesson.id);
    assert.ok(lesson.rendered.includes('data-study'), lesson.id);
    const prose = lesson.rendered.replace(/<pre>[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>/g, '');
    assert.doesNotMatch(prose, /\[\[|\*\*|```/, `unrendered markup in ${lesson.id}`);
  }
});

test('compiled Computing and OS lessons match their Markdown sources', () => {
  const { generate } = require('../tools/build-lessons.cjs');
  assert.equal(fs.readFileSync(path.join(root, 'lessons-os.js'), 'utf8'), generate());
});
