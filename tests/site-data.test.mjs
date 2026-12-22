import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const T1 = '2026-12-21T06:04:05.123Z';
const T2 = '2026-12-22T07:15:00.000Z';

function page(files) {
  const els = [{ textContent: '—' }, { textContent: '—' }];
  const ctx = vm.createContext({
    fetch: (url) => new Promise((resolve) => {
      const file = files[url.replace(/^\/data\/|\.json$/g, '')];
      if (!file) return resolve({ ok: false });
      setTimeout(() => resolve({ ok: true, json: async () => file[0] }), file[1]);
    }),
    document: { querySelectorAll: (sel) => (sel === '[data-written]' ? els : []) },
  });
  vm.runInContext(source('site-data.js'), ctx);
  return { els, siteData: ctx.siteData };
}

const texts = (els) => els.map((el) => el.textContent);

test('prints the stamp of the file it loads', async () => {
  const { els, siteData } = page({ a: [{ written_at: T1 }, 0] });
  await siteData('a');
  assert.deepEqual(texts(els), ['21 Dec 2026, 06:04 UTC', '21 Dec 2026, 06:04 UTC']);
});

test('a newer committed file shows on the next load', async () => {
  const before = page({ a: [{ written_at: T1 }, 0] });
  await before.siteData('a');
  assert.deepEqual(texts(before.els), ['21 Dec 2026, 06:04 UTC', '21 Dec 2026, 06:04 UTC']);
  const after = page({ a: [{ written_at: T2 }, 0] });
  await after.siteData('a');
  assert.deepEqual(texts(after.els), ['22 Dec 2026, 07:15 UTC', '22 Dec 2026, 07:15 UTC']);
});

test('shows the newest stamp whichever file resolves first', async () => {
  for (const [older, newer] of [[0, 10], [10, 0]]) {
    const { els, siteData } = page({ a: [{ written_at: T1 }, older], b: [{ written_at: T2 }, newer] });
    await Promise.all([siteData('a'), siteData('b')]);
    assert.deepEqual(texts(els), ['22 Dec 2026, 07:15 UTC', '22 Dec 2026, 07:15 UTC']);
  }
});

test('a missing or unparseable stamp changes nothing', async () => {
  for (const body of [{ metric: 'a' }, { written_at: 'not a date' }, { written_at: null }]) {
    const { els, siteData } = page({ a: [body, 0] });
    assert.equal(await siteData('a'), body);
    assert.deepEqual(texts(els), ['—', '—']);
  }
  const { els, siteData } = page({});
  assert.equal(await siteData('a'), null);
  assert.deepEqual(texts(els), ['—', '—']);
});

test('each metrics page holds one stamp', () => {
  for (const file of ['index.html', 'research.html', 'work.html']) {
    assert.equal(source(file).match(/data-written/g).length, 1, file);
    assert.match(source(file), /<span data-written>—<\/span>/, file);
  }
});
