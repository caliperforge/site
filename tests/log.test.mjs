import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const source = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const page = source('blog/index.html');
const between = (html, open) => { const a = html.indexOf(open); return html.slice(a, html.indexOf('</section>', a)); };
const count = (html, re) => (html.match(re) || []).length;
const posts = readdirSync(new URL('../blog/', import.meta.url)).filter((f) => /^\d\d[a-z]?_.*\.html$/.test(f));
const card = /<article class="cf-blog-card">\s*<p class="dateline">(\d{1,2} \w+ \d{4})<\/p>\s*<h2><a href="([^"]+)">([^<]+)<\/a><\/h2>\s*<p class="summary">([^<]+)<\/p>\s*<\/article>/g;
const link = /<li><a href="([^"]+)">[^<]+<\/a><span>([^<]+)<\/span><\/li>/g;

function check(html) {
  const daily = between(html, '<section class="log-daily"');
  const arcs = between(html, '<section class="log-arcs"');
  const archive = between(html, '<section class="log-archive"');
  const cards = [...daily.matchAll(card)];
  const links = [...archive.matchAll(link)];

  assert.equal(cards.length, count(daily, /<article/g));
  assert.ok(cards.length >= 8);
  for (const [, date, , title] of cards) {
    assert.doesNotMatch(title, /^Learnings for/);
    assert.ok(Date.parse(date), date);
  }
  const dates = cards.map((c) => Date.parse(c[1]));
  assert.deepEqual([...dates].sort((a, b) => b - a), dates);

  const start = html.indexOf('<section class="log-daily"');
  const first = html.indexOf('<article class="cf-blog-card">');
  assert.equal(html.indexOf('<article', start), first);
  assert.ok(first < start + daily.length);
  assert.ok(!arcs.includes('cf-blog-card'));
  assert.equal(count(arcs, /<article/g), count(arcs, /<article class="cf-arc-card">/g));

  assert.doesNotMatch(archive, /<article/, 'log-archive holds a card');
  assert.equal(links.length, count(archive, /<li>/g));
  for (const [, , date] of links) assert.ok(Date.parse(date), date);

  const hrefs = [...cards.map((c) => c[2]), ...links.map((l) => l[1])];
  assert.deepEqual([...hrefs].sort(), [...posts].sort(), 'each post listed once');

  assert.match(html, /<nav[^]*href="\/research"[^]*<a href="\/astronomy">Astronomy<\/a>[^]*href="\/blog\/"[^]*<\/nav>/);
  assert.equal(count(html, /href="\/astronomy"/g), 1);
  assert.equal(count(html, /aria-current/g), 1);
  assert.match(html, /<a href="\/blog\/" aria-current="page">Log<\/a>/);
  assert.match(html, /<link rel="stylesheet" href="\/site.css">/);
  assert.match(html, /<link rel="stylesheet" href="\/blog\/log.css">/);
  assert.match(html, /<footer class="site-footer">/);
  assert.doesNotMatch(html, /\/output"|Start an engagement/);
}

const origins = '<li><a href="01_caliperforge-origins.html">cf-invariants, building the missing layer in Cairo testing</a><span>1 June 2026</span></li>';
const originsCard = '<article class="cf-blog-card">\n<p class="dateline">1 June 2026</p>\n<h2><a href="01_caliperforge-origins.html">cf-invariants, building the missing layer in Cairo testing</a></h2>\n<p class="summary">A Rust CLI sidecar that adds stateful invariant testing to Cairo 2.x.</p>\n</article>\n';

test('log page', () => check(page));

test('an archived post with a card fails', () => {
  assert.throws(() => check(page.replace(origins, originsCard)), /log-archive holds a card/);
});

test('a post listed twice fails', () => {
  const end = page.indexOf('</section>', page.indexOf('<section class="log-daily"'));
  assert.throws(() => check(page.slice(0, end) + originsCard + page.slice(end)), /each post listed once/);
});
