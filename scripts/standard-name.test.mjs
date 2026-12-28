import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortName, byShortName } from './standard-name.js';

test('shortName uses shortName, falls back to displayName, and is empty for nothing', () => {
  assert.equal(shortName({ displayName: 'Touch targets have sufficient size and spacing', shortName: 'Touch target size' }), 'Touch target size');
  assert.equal(shortName({ displayName: 'Page title' }), 'Page title');
  assert.equal(shortName(undefined), '');
});

test('byShortName sorts by the shown name without changing the list', () => {
  const attrs = [
    { key: 'b', displayName: 'Zebra long name', shortName: 'Apple' },
    { key: 'a', displayName: 'Mango' },
  ];
  assert.deepEqual(byShortName(attrs).map(a => a.key), ['b', 'a']);
  assert.deepEqual(attrs.map(a => a.key), ['b', 'a'], 'the original order is kept');
  assert.deepEqual(byShortName(undefined), []);
});
