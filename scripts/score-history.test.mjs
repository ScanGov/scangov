/**
 * Score history rebuilt from the change log. Run: node --test scripts/score-history.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreHistoryFor, dateKeyToMs } from './score-history.js';

const START = dateKeyToMs('20260625');
const SCAN = dateKeyToMs('20261108') + 8 * 60 * 60 * 1000;

function domain(overrides = {}) {
    return {
        urlkey: 'example.gov',
        status: 200,
        time: SCAN,
        overallScore: 82,
        scores: {
            accessibility: { all: 27, correct: 27, score: 100 },
            botability: { all: 10, correct: 9, score: 90 },
            security: { all: 8, correct: 8, score: 100 },
            usability: { all: 15, correct: 6, score: 40 },
            readability: { all: 1, correct: 0, score: 0 },
        },
        ...overrides,
    };
}

test('a domain with no changes is a flat line from the start of tracking', () => {
    const points = scoreHistoryFor(domain(), undefined, START);
    assert.equal(points.length, 2);
    assert.equal(points[0].d, START);
    assert.equal(points[1].d, SCAN);
    assert.deepEqual({ ...points[0], d: 0 }, { ...points[1], d: 0 });
    assert.deepEqual(points[1], { d: SCAN, o: 82, a: 100, b: 90, s: 100, u: 40, r: 0 });
});

test('walks back through changes, newest first', () => {
    const changes = {
        '20260801': [{ topic: 'usability', oldScore: 4, newScore: 5, oldTotal: 15, newTotal: 15 }],
        '20261001': [
            { topic: 'usability', oldScore: 5, newScore: 6, oldTotal: 15, newTotal: 15 },
            { topic: 'botability', oldScore: 7, newScore: 9, oldTotal: 11, newTotal: 10 },
        ],
    };
    const points = scoreHistoryFor(domain(), changes, START);
    assert.deepEqual(points.map(p => p.d), [START, dateKeyToMs('20260801'), dateKeyToMs('20261001'), SCAN]);
    // Before any change: usability 4/15, botability 7/11.
    assert.equal(points[0].u, 26);
    assert.equal(points[0].b, 63);
    // After 8/1: usability 5/15 (rounds down to 33).
    assert.equal(points[1].u, 33);
    assert.equal(points[1].b, 63);
    // After 10/1: the current counts.
    assert.equal(points[2].u, 40);
    assert.equal(points[2].b, 90);
    // Overall: checks passed over checks run, rounded. 27+7+8+4+0 = 46 of 62.
    assert.equal(points[0].o, 74);
});

test('an indicator that did not exist yet is null', () => {
    const changes = { '20260901': [{ topic: 'readability', oldScore: 0, newScore: 0, oldTotal: 0, newTotal: 1 }] };
    const points = scoreHistoryFor(domain(), changes, START);
    assert.equal(points[0].r, null);
    assert.equal(points[1].r, 0);
});

test('a change on the scan day gives way to the scan', () => {
    const changes = { '20261108': [{ topic: 'usability', oldScore: 5, newScore: 6, oldTotal: 15, newTotal: 15 }] };
    const points = scoreHistoryFor(domain(), changes, START);
    assert.deepEqual(points.map(p => p.d), [START, SCAN]);
    assert.equal(points[0].u, 33);
    assert.equal(points[1].u, 40);
});

test('the first change on the first day of tracking needs no extra start point', () => {
    const changes = { '20260625': [{ topic: 'usability', oldScore: 5, newScore: 6, oldTotal: 15, newTotal: 15 }] };
    const points = scoreHistoryFor(domain(), changes, START);
    assert.deepEqual(points.map(p => p.d), [START, SCAN]);
});

test('a domain that was not scanned has no history', () => {
    assert.equal(scoreHistoryFor(domain({ status: 404 }), undefined, START), null);
});
