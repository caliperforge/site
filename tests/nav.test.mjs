import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const count = (html, s) => html.split(s).length - 1;
const LINK = /<a href="\/astronomy"( aria-current="page")?>Astronomy<\/a>/g;
const LOC = '<loc>https://caliperforge.com/astronomy</loc>';
const pages = {
  'index.html': null,
  'research.html': '/research',
  'work.html': '/work',
  'astronomy.html': '/astronomy',
  'blog/index.html': '/blog/',
  'blog/05_jito-tippayment-and-ai-invariant-suggester-live.html': '/blog/',
};

function navLinksAstronomy(html, current) {
  const nav = html.match(/<nav class="site-nav"[^>]*>[^]*?<\/nav>/)[0];
  const links = [...nav.matchAll(LINK)];
  return links.length === 1 && links[0].index > nav.indexOf('<a href="/research"') && links[0].index < nav.indexOf('<a href="/blog/"')
    && count(html, 'aria-current') === (current ? 1 : 0) && (!current || nav.includes(`<a href="${current}" aria-current="page">`));
}

test('each page nav links /astronomy once between Research and Log, and only its own link is current', () => {
  for (const [file, current] of Object.entries(pages)) {
    const html = source(file);
    const [link] = html.match(LINK);
    assert.ok(navLinksAstronomy(html, current), file);
    assert.ok(!navLinksAstronomy(html.replace(link, ''), current), file);
    assert.ok(!navLinksAstronomy(html.replace(link, link + link), current), file);
    assert.ok(!navLinksAstronomy(html.replace(link, '').replace('<a href="/research"', link + '<a href="/research"'), current), file);
    assert.ok(!navLinksAstronomy(html.replace(link, link + '<a href="/astronomy" aria-current="page">Astronomy</a>'), current), file);
    assert.ok(!navLinksAstronomy(current ? html.replace(' aria-current="page"', '') : html.replace('<a href="/work"', '<a href="/work" aria-current="page"'), current), file);
  }
});

test('sitemap.xml lists /astronomy once, and a sitemap without it fails', () => {
  const sitemap = source('sitemap.xml');
  const listed = (xml) => count(xml, LOC) === 1;
  assert.ok(listed(sitemap));
  assert.ok(!listed(sitemap.replace(LOC, '')));
});
