import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publish } from '../tools/publish.mjs';

const real = (p) => new URL('../' + p, import.meta.url);
const next = Math.max(...readdirSync(real('blog/')).map((f) => parseInt(f)).filter(Number.isFinite)) + 1;

function site(data) {
  const dir = mkdtempSync(join(tmpdir(), 'publish-'));
  for (const p of ['blog', 'tools/posthead.mjs', 'tests/posts.test.mjs']) cpSync(real(p), join(dir, p), { recursive: true });
  if (data) {
    mkdirSync(join(dir, 'data'));
    writeFileSync(join(dir, 'data/n.json'), JSON.stringify(data));
  }
  return pathToFileURL(dir + '/');
}
const read = (root, p) => readFileSync(new URL(p, root), 'utf8');
const arcSection = /(<section class="log-arcs"[^>]*>)[\s\S]*?<\/section>/;
const queue = (root, f, post) => {
  mkdirSync(new URL('queue/', root), { recursive: true });
  writeFileSync(new URL('queue/' + f, root), JSON.stringify({ written_date: '2026-12-21', ...post }));
};

test('a daily post becomes a page and a card at the top of the log', () => {
  const root = site();
  const before = read(root, 'blog/index.html');
  assert.deepEqual(publish(root), []);
  queue(root, 'x.json', {
    title: 'Rails & rulings held',
    dek: 'Two plans "landed" & one held.',
    body: 'First block [landed:3]\n\n## A heading & more\n  \nLast <b> line [refusal:12]\n\n',
    work_date: '2026-12-20',
  });
  const name = `${next}_rails-rulings-held`;
  assert.deepEqual(publish(root), [name]);
  const page = read(root, `blog/${name}.html`);
  assert.ok(page.includes('<title>Rails &amp; rulings held</title>\n<meta name="description" content="Two plans &quot;landed&quot; &amp; one held.">\n'));
  assert.ok(page.includes('<main class="site-wrap post">\n  \n<header class="post-head">\n<p class="eyebrow"><a href="/blog/">The log</a> · 20 December 2026</p>\n<h1>Rails &amp; rulings held</h1>\n<p class="post-lede">Two plans &quot;landed&quot; &amp; one held.</p>\n</header>\n<p>First block</p>\n<h2>A heading &amp; more</h2>\n<p>Last &lt;b&gt; line</p>\n</main>\n'));
  const at = before.indexOf('<article class="cf-blog-card"');
  assert.equal(read(root, 'blog/index.html'), before.slice(0, at) + `<article class="cf-blog-card">\n<p class="dateline">20 December 2026</p>\n<h2><a href="${name}.html">Rails &amp; rulings held</a></h2>\n<p class="summary">Two plans &quot;landed&quot; &amp; one held.</p>\n</article>\n` + before.slice(at));
  assert.deepEqual(readdirSync(new URL('queue/', root)), []);
  assert.deepEqual(publish(root), []);
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  assert.equal(spawnSync(process.execPath, ['--test', 'tests/posts.test.mjs'], { cwd: fileURLToPath(root), env }).status, 0);
});

test('weekly posts get arc cards in work_date order', () => {
  const root = site({ n: 12 });
  writeFileSync(new URL('blog/index.html', root), read(root, 'blog/index.html').replace(arcSection, '$1</section>'));
  queue(root, 'a.json', { title: 'Week two', dek: 'Held 12.', body: 'b', work_date: '2026-12-28', kind: 'weekly' });
  queue(root, 'b.json', { title: 'Week one', dek: 'Held 12.', body: 'b', work_date: '2026-12-14', kind: 'weekly' });
  assert.deepEqual(publish(root), [`${next}_week-one`, `${next + 1}_week-two`]);
  const arcs = (name, line, t) => `<article class="cf-arc-card">\n<p class="dateline">Weekly arc · ${line}</p>\n<h2><a href="${name}.html">${t}</a></h2>\n<p class="summary">Held 12.</p>\n</article>\n`;
  assert.ok(read(root, 'blog/index.html').includes('<section class="log-arcs" aria-label="Weekly arcs">' +
    arcs(`${next + 1}_week-two`, '28 December to 3 January 2027', 'Week two') +
    arcs(`${next}_week-one`, '14 to 20 December 2026', 'Week one') + '</section>'));
});

test('a refused post writes nothing', () => {
  const cases = [
    [{ kind: 'weekly', dek: 'Held 4.5.' }, (i) => i, /4\.5 in the dek/],
    [{}, (i) => i.replaceAll('cf-blog-card', 'card'), /no cf-blog-card/],
    [{ kind: 'weekly', dek: 'Held 12.' }, (i) => i.replace(arcSection, ''), /no log-arcs/],
  ];
  for (const [post, edit, error] of cases) {
    const root = site({ n: 12 });
    writeFileSync(new URL('blog/index.html', root), edit(read(root, 'blog/index.html')));
    const index = read(root, 'blog/index.html');
    const blog = readdirSync(new URL('blog/', root));
    queue(root, 'x.json', { title: 'T', dek: 'D', body: 'b', work_date: '2026-12-20', ...post });
    assert.throws(() => publish(root), error);
    assert.equal(read(root, 'blog/index.html'), index);
    assert.deepEqual(readdirSync(new URL('blog/', root)), blog);
    assert.ok(existsSync(new URL('queue/x.json', root)));
  }
});
