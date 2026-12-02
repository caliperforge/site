import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { posthead } from '../tools/posthead.mjs';

const posts = readdirSync(new URL('../blog/', import.meta.url)).filter((f) => /^\d\d[a-z]?_.*\.html$/.test(f));
const read = (f) => readFileSync(new URL('../blog/' + f, import.meta.url), 'utf8');
const count = (html, s) => html.split(s).length - 1;

test('site shell', () => {
  for (const f of posts) {
    const html = read(f);
    assert.equal(count(html, 'href="/site.css"'), 1, f);
    assert.match(html, /<a (href="\/blog\/" aria-current="page"|aria-current="page" href="\/blog\/")>Log<\/a>/, f);
    assert.match(html, /<a href="\/work">Work<\/a>/, f);
    assert.doesNotMatch(html, /caliper\.css|cf-opstrip|Start an engagement|href="\/what-we-caught"/, f);
  }
});

test('one headline', () => {
  for (const f of posts) assert.equal(count(read(f), '<h1'), 1, f);
});

test('dated', () => {
  for (const f of posts.filter((f) => !f.startsWith('20_'))) {
    const m = read(f).match(/The log<\/a> · (\d{1,2} \w+ \d{4})<\/p>/);
    assert.ok(m && Date.parse(m[1]), f);
  }
});

test('daily notes in plain form', () => {
  for (const f of posts.filter((f) => +f.slice(0, 2) >= 24)) {
    const html = read(f);
    assert.doesNotMatch(html, /\[(refusal|landed):\d+\]/, f);
    assert.doesNotMatch(html, /<h1>Learnings for/, f);
    assert.match(html, /<p class="post-lede">[^<]+<\/p>/, f);
  }
});

const utc = (d) => new Date(d + ' UTC').toISOString().slice(0, 10);
const head = /<header class="post-head">\s*<p class="eyebrow"><a href="\/blog\/">The log<\/a> · (\d{1,2} \w+ \d{4})<\/p>\s*<h1>[^<]+<\/h1>\s*<p class="post-lede">[^<]+<\/p>\s*<\/header>/;

test('post head', () => {
  for (const f of posts.filter((f) => +f.slice(0, 2) >= 24)) {
    const html = read(f);
    assert.equal(count(html, '<header class="post-head">'), 1, f);
    const m = html.match(head);
    assert.ok(m, f);
    const done = html.match(/Work completed (\d{4}-\d\d-\d\d)/);
    if (done) assert.equal(utc(m[1]), done[1], f);
  }
  const html = read(posts.find((f) => f.startsWith('69_')));
  assert.doesNotMatch(html.replace(/\s*<p class="post-lede">[^<]*<\/p>/, ''), head);
  assert.doesNotMatch(html.replace(/(<p class="post-lede">)[^<]*/, '$1'), head);
});

test('posts match posthead output', () => {
  for (const f of posts.filter((f) => +f.slice(0, 2) >= 24)) assert.equal(posthead(read(f), f), read(f), f);
  const f = posts.find((f) => f.startsWith('69_'));
  const empty = read(f).replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="">');
  assert.throws(() => posthead(empty, f), new RegExp(f));
});
