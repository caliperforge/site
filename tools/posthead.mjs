import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const overrides = {
  '32a': {
    title: 'Checks that blamed a change for faults already on main',
    lede: 'The design and SUSHI checks refused on faults that were already on main, network errors filled the build cap, and a time cap killed a suite with no failing test.',
  },
  '32b': {
    title: 'Research runs refused for what the seat could not see or do',
    lede: 'The sentence check cut cited lines in two, measurement asks went to a seat with no shell, a ruling never reached the researcher, and network drops counted against jobs.',
  },
};

const back = '  </div>\n  <p class="post-back"><a href="/blog/">← Every log entry</a></p>\n';

export function posthead(html, file) {
  const done = html.match(/Work completed (\d{4}-\d\d-\d\d)/);
  if (!done) return html;
  const o = overrides[file.match(/^\d\d[a-z]?/)[0]];
  if (o) {
    html = html
      .replace(/<title>[^<]*<\/title>/, `<title>${o.title} | CaliperForge</title>`)
      .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${o.lede}">`);
  }
  const title = o?.title ?? html.match(/<h1>([^<]*)<\/h1>/)[1];
  const lede = html.match(/<meta name="description" content="([^"]*)">/)[1];
  if (!lede) throw new Error(`${file}: empty meta description`);
  const date = new Date(done[1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const end = html.indexOf('</main>');
  const body = html.slice(html.indexOf('<p class="dateline">'), end);
  return html.slice(0, html.indexOf('  <header class="post-head">')) +
    '  <header class="post-head">\n' +
    `    <p class="eyebrow"><a href="/blog/">The log</a> · ${date}</p>\n` +
    `    <h1>${title}</h1>\n` +
    `    <p class="post-lede">${lede}</p>\n` +
    '  </header>\n  <div class="post-body">\n' +
    (body.endsWith(back) ? body.slice(0, -back.length) : body) + back + html.slice(end);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = new URL('../blog/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const n = f.match(/^(\d\d[a-z]?)_.*\.html$/);
    if (!n || parseInt(n[1]) < 24) continue;
    const html = readFileSync(new URL(f, dir), 'utf8');
    const out = posthead(html, f);
    if (out !== html) writeFileSync(new URL(f, dir), out);
  }
}
