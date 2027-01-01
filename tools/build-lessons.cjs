// Compiles content/**/*.md into lessons-os.js. Run: npm run build:lessons
// Source format: "=== Topic/concept" starts a lesson; "?? question" / ">> answer" add a
// self-check; "@@ label | url" adds a reference.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function parse(text) {
  const out = [];
  let lesson, fenced = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (!fenced && line.startsWith('=== ')) {
      out.push(lesson = { key: line.slice(4).trim(), md: [], quiz: [], refs: [] });
    } else if (!lesson) continue;
    else if (!fenced && line.startsWith('?? ')) lesson.quiz.push([line.slice(3), '']);
    else if (!fenced && line.startsWith('>> ')) lesson.quiz.at(-1)[1] = line.slice(3);
    else if (!fenced && line.startsWith('@@ ')) lesson.refs.push(line.slice(3).split(' | '));
    else lesson.md.push(line);
  }
  return out.map(l => ({ ...l, md: l.md.join('\n').trim() }));
}

function generate() {
  const dir = path.join(root, 'content');
  const files = fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.md')).sort();
  const lessons = files.flatMap(f => parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return '// GENERATED from content/**/*.md by tools/build-lessons.cjs. Edit the Markdown, not this file.\n' +
    lessons.map(l => `LESSONS[${JSON.stringify(l.key)}]=${JSON.stringify({ deep: l.md, quiz: l.quiz, refs: l.refs })};`).join('\n') + '\n';
}

if (require.main === module) fs.writeFileSync(path.join(root, 'lessons-os.js'), generate());
module.exports = { generate, parse };
