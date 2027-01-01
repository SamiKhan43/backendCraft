// Small Markdown renderer for long-form lessons. All source text is HTML-escaped.
// Supports ##/### headings, paragraphs, fenced code, tables, lists, "> " callouts,
// `code`, **bold** and [[Topic/concept]] links within the same domain.
function mdInline(text, domain) {
  return text.split(/(`[^`]*`)/).map((part, i) => {
    if (i % 2) return `<code>${esc(part.slice(1, -1))}</code>`;
    return esc(part)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[\[(.+?)\]\]/g, (whole, key) => {
        const id = domain + '/' + key;
        return ALL[id] ? `<a href="#${path(id)}">${ALL[id].name}</a>` : whole;
      });
  }).join('');
}
function mdRender(md, domain) {
  const lines = md.split('\n'), out = [], inline = t => mdInline(t, domain);
  const cells = row => row.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim().replace(/\\\|/g, '|')));
  const starts = l => /^(```|#{2,3} |\||> |- |\d+\. )/.test(l);
  const take = test => { const got = []; while (i < lines.length && test(lines[i])) got.push(lines[i++]); return got; };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) i++;
    else if (line.startsWith('```')) {
      i++;
      const code = take(l => !l.startsWith('```'));
      i++;
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    } else if (/^#{2,3} /.test(line)) {
      const level = line.indexOf(' ');
      out.push(`<h${level}>${inline(line.slice(level + 1))}</h${level}>`);
      i++;
    } else if (line.startsWith('|')) {
      const [head, , ...rows] = take(l => l.startsWith('|'));
      out.push(`<div class="md-table"><table><thead><tr>${cells(head).map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (line.startsWith('> ')) {
      out.push(`<blockquote class="callout">${inline(take(l => l.startsWith('> ')).map(l => l.slice(2)).join(' '))}</blockquote>`);
    } else if (/^(- |\d+\. )/.test(line)) {
      const tag = line.startsWith('- ') ? 'ul' : 'ol';
      const items = take(l => (tag == 'ul' ? /^- / : /^\d+\. /).test(l));
      out.push(`<${tag}>${items.map(l => `<li>${inline(l.replace(/^(- |\d+\. )/, ''))}</li>`).join('')}</${tag}>`);
    } else {
      const para = [lines[i++], ...take(l => l.trim() && !starts(l))];
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}
const deepLesson = (l, domain) => `<article class="doc deep">${mdRender(l.deep, domain)}
<h2>Check your reasoning</h2>${l.quiz.map(([q, a]) => `<details><summary>${mdInline(q, domain)}</summary><p>${mdInline(a, domain)}</p></details>`).join('')}
<h2>References</h2><ul>${l.refs.map(([label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a></li>`).join('')}</ul>
<div class="bar"><button class="pri" data-study>Mark as studied</button><button data-make="lab">Start an experiment in Lab</button></div></article>`;
