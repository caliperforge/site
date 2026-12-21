import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const date = (d, o) => d.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const full = { day: 'numeric', month: 'long', year: 'numeric' };
const numbers = (text) => text.match(/\d+(?:\.\d+)?/g) ?? [];
const card = (cls, line, name, t, d) =>
  `<article class="${cls}">\n<p class="dateline">${line}</p>\n<h2><a href="${name}.html">${t}</a></h2>\n<p class="summary">${d}</p>\n</article>\n`;

function arc(root, index, post, name) {
  const s = index.indexOf('<section class="log-arcs"');
  if (s < 0) throw new Error(`${name}: blog/index.html has no log-arcs section`);
  const data = new URL('data/', root);
  const known = new Set(readdirSync(data).filter((f) => f.endsWith('.json')).flatMap((f) => numbers(readFileSync(new URL(f, data), 'utf8'))));
  for (const n of numbers(post.dek)) if (!known.has(n)) throw new Error(`${name}: ${n} in the dek is in no data/*.json`);
  const mon = new Date(post.work_date.slice(-10));
  const sun = new Date(mon.getTime() + 6 * 864e5);
  const same = sun.toISOString().slice(0, 7) === mon.toISOString().slice(0, 7);
  const line = `Weekly arc · ${date(mon, same ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} to ${date(sun, full)}`;
  const end = index.indexOf('</section>', s);
  const first = index.indexOf('<article class="cf-arc-card"', s);
  const at = first >= 0 && first < end ? first : end;
  return index.slice(0, at) + card('cf-arc-card', line, name, esc(post.title), esc(post.dek)) + index.slice(at);
}

function render(tpl, index, post, name) {
  const end = tpl.search(/<\/(article|main|body)>/);
  if (end < 0) throw new Error('blog template has no </article>, </main> or </body>');
  const at = index.indexOf('<article class="cf-blog-card"');
  if (at < 0) throw new Error('blog/index.html has no cf-blog-card');
  const t = esc(post.title), d = esc(post.dek);
  const day = date(new Date(post.work_date.slice(-10)), full);
  const blocks = post.body.replace(/\s*\[(landed|refusal):\d+\]/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
    .map((b) => (b.startsWith('## ') ? `<h2>${esc(b.slice(3))}</h2>\n` : `<p>${esc(b)}</p>\n`));
  const page = tpl.slice(0, tpl.indexOf('<header class="post-head"'))
    .replace(/<title>[^<]*<\/title>/, () => `<title>${t}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${d}">`) +
    `\n<header class="post-head">\n<p class="eyebrow"><a href="/blog/">The log</a> · ${day}</p>\n<h1>${t}</h1>\n<p class="post-lede">${d}</p>\n</header>\n` +
    blocks.join('') + tpl.slice(end);
  return { page, index: index.slice(0, at) + card('cf-blog-card', day, name, t, d) + index.slice(at) };
}

export function publish(root) {
  const blog = new URL('blog/', root);
  const queue = new URL('queue/', root);
  const files = (existsSync(queue) ? readdirSync(queue) : []).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ f, post: JSON.parse(readFileSync(new URL(f, queue), 'utf8')) }))
    .sort((a, b) => (a.post.work_date > b.post.work_date) - (a.post.work_date < b.post.work_date));
  if (!files.length) return [];
  const tpl = readFileSync(new URL('05_jito-tippayment-and-ai-invariant-suggester-live.html', blog), 'utf8');
  let index = readFileSync(new URL('index.html', blog), 'utf8');
  let n = Math.max(...readdirSync(blog).map((f) => +(f.match(/^(\d+)[a-z]?_/)?.[1] ?? 0)));
  const pages = [];
  for (const { post } of files) {
    const name = `${String(++n).padStart(2, '0')}_${post.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (post.kind === 'weekly') index = arc(root, index, post, name);
    const out = render(tpl, index, post, name);
    index = out.index;
    pages.push([name, out.page]);
  }
  for (const [name, page] of pages) writeFileSync(new URL(name + '.html', blog), page);
  writeFileSync(new URL('index.html', blog), index);
  for (const { f } of files) unlinkSync(new URL(f, queue));
  return pages.map(([name]) => name);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(publish(new URL('../', import.meta.url)).join(' '));
}
