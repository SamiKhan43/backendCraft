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
