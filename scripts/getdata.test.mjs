import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import { getData, DATA_REPO, SAVED_DIR } from './getdata.js';

test('getData fetches a file once, however many data files ask for it', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({ a: [1] }) }; };
  try {
    const url = DATA_REPO + 'test-once.json';
    const [one, two] = await Promise.all([getData(url), getData(url)]);
    const three = await getData(url);
    assert.equal(calls, 1);
    assert.deepEqual(three, { a: [1] });
    one.a.push(2);
    assert.deepEqual(two, { a: [1] }, 'each caller gets its own copy');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('build jobs read the copy the prepare job saved', async () => {
  const file = 'test-saved.json';
  const realFetch = globalThis.fetch;
  const before = process.env.SKIP_DATA_PREP;
  globalThis.fetch = async () => { throw new Error('should not fetch'); };
  fs.mkdirSync(SAVED_DIR, { recursive: true });
  fs.writeFileSync(SAVED_DIR + file, JSON.stringify({ saved: true }));
  process.env.SKIP_DATA_PREP = '1';
  try {
    assert.deepEqual(await getData(DATA_REPO + file), { saved: true });
  } finally {
    globalThis.fetch = realFetch;
    if (before === undefined) delete process.env.SKIP_DATA_PREP; else process.env.SKIP_DATA_PREP = before;
    fs.rmSync(SAVED_DIR + file);
  }
});
