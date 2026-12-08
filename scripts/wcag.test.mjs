import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexAttributes, directWcag, countsToward22AA, wcagSummary } from './wcag.js';

// No real counts or attribute names: audits.json comes from the data repo, so
// the tests state what must hold for any mapping.
// FUZZ=5000 tries more inputs; a failure prints the FUZZ_SEED that repeats it.
const RUNS = Number(process.env.FUZZ) || 300;
const FIRST_SEED = process.env.FUZZ_SEED ? Number(process.env.FUZZ_SEED) : 1;

function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function many(check) {
    for (let i = 0; i < RUNS; i++) {
        const seed = FIRST_SEED + i;
        try {
            check(seeded(seed));
        } catch (e) {
            e.message = `FUZZ_SEED=${seed} FUZZ=1 ${e.message}`;
            throw e;
        }
    }
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const JUNK = [undefined, null, '', 'AA', 0, 2.1, NaN, [], {}, [null], [{}], '3.0', 'aa', true];
const CRITERION = { num: '1.4.10', name: 'Reflow', id: 'reflow' };
const GOOD = { level: 'AA', version: '2.2', criteria: [CRITERION] };

function randomWcag(rand) {
    if (rand() < 0.15) return pick(rand, JUNK);
    const or = (good) => (rand() < 0.8 ? good : pick(rand, JUNK));
    return {
        level: or(pick(rand, ['A', 'AA', 'AAA'])),
        version: or(pick(rand, ['2.0', '2.1', '2.2', '3.0'])),
        related: rand() < 0.2,
        criteria: or(rand() < 0.1 ? [] : [{ ...CRITERION, num: or(CRITERION.num) }]),
    };
}

const NAMES = ['a', 'b', 'c', 'd', 'e', 'f', undefined];
function randomAttributes(rand) {
    return Array.from({ length: Math.floor(rand() * 8) }, () => ({
        key: pick(rand, NAMES), scorekey: pick(rand, NAMES), wcag: randomWcag(rand),
    }));
}

test('a complete mapping counts; each way it can be wrong does not', () => {
    assert.equal(directWcag(GOOD), GOOD);
    assert.equal(countsToward22AA(GOOD), true);
    for (const level of [undefined, '', 'aa', 'AAAA', 'A ']) assert.equal(directWcag({ ...GOOD, level }), null);
    for (const criteria of [undefined, null, [], {}, [null], [{}], [{ ...CRITERION, num: 1.4 }]]) {
        assert.equal(directWcag({ ...GOOD, criteria }), null);
    }
    assert.equal(directWcag({ ...GOOD, related: true }), null);
    for (const version of [undefined, '', null, '3.0', '2.3', 'x']) assert.equal(countsToward22AA({ ...GOOD, version }), false);
});

test('a AAA check shows its rule but does not count', () => {
    const wcag = { ...GOOD, level: 'AAA' };
    assert.equal(directWcag(wcag), wcag);
    assert.equal(countsToward22AA(wcag), false);
});

test('only falsy results of counted checks are failures', () => {
    const attributes = indexAttributes({ t: { attributes: [
        { key: 'a', wcag: GOOD }, { key: 'b', scorekey: 'bee', wcag: GOOD }, { key: 'c' },
    ] } }).get('t');
    assert.deepEqual(wcagSummary({ a: true, bee: false, c: false, other: false }, attributes), { tested: 2, failing: 1 });
});

test('missing data gives zero, not an error', () => {
    for (const audits of [undefined, null, {}, { t: null }, { t: {} }]) {
        const attributes = indexAttributes(audits).get('t');
        for (const results of [undefined, null, {}, { a: false }]) {
            assert.deepEqual(wcagSummary(results, attributes), { tested: 0, failing: 0 });
        }
    }
});

test('every counted check has a direct rule to show in its row', () => many((rand) => {
    const wcag = randomWcag(rand);
    if (!countsToward22AA(wcag)) return;
    assert.ok(directWcag(wcag));
    assert.ok(['A', 'AA'].includes(wcag.level));
    assert.ok(['2.0', '2.1', '2.2'].includes(wcag.version));
}));

test('the card adds up its rows', () => many((rand) => {
    const attributes = indexAttributes({ t: { attributes: randomAttributes(rand) } }).get('t');
    const results = {};
    for (const name of NAMES.filter(Boolean)) if (rand() < 0.7) results[name] = pick(rand, [true, false, null, 0, 1]);
    const counted = Object.keys(results).filter((name) => countsToward22AA(attributes.get(name)?.wcag));
    assert.deepEqual(wcagSummary(results, attributes), {
        tested: counted.length,
        failing: counted.filter((name) => !results[name]).length,
    });
}));

test('the index finds what a scan of the list finds', () => many((rand) => {
    const list = randomAttributes(rand);
    const attributes = indexAttributes({ t: { attributes: list } }).get('t');
    for (const name of NAMES.filter(Boolean)) {
        assert.equal(attributes.get(name), list.find((attr) => attr.key === name || attr.scorekey === name));
    }
}));
