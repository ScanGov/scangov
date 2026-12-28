import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDistribution } from './distribution-guard.js';

const NOW = 1_800_000_000_000;
const DAY_MS = 24 * 3600_000;

test('evaluateDistribution catches standing 100%, recent-batch 100%, and snapshot swings', () => {
  const records = [];
  for (let i = 0; i < 400; i++) {
    records.push({
      urlkey: `old-${i}.gov`,
      status: 200,
      time: NOW - 4 * DAY_MS - i * 1000,
      scores: {
        usability: { attributes: { cls: i % 2 === 0, viewport: true } }
      }
    });
  }
  for (let i = 0; i < 110; i++) {
    records.push({
      urlkey: `new-${i}.gov`,
      status: 200,
      time: NOW - i * 60_000,
      scores: {
        usability: { attributes: { cls: false, viewport: true } }
      }
    });
  }

  const prevSnapshot = {
    attributes: {
      'usability.cls': { present: 500, pass: 350, passRate: 70 }
    }
  };

  const report = evaluateDistribution(records, { previousSnapshot: prevSnapshot, now: NOW });
  const kinds = new Set(report.findings.map(f => `${f.kind}:${f.attribute}`));

  assert.equal(kinds.has('corpus-constant-100:usability.viewport'), true);
  assert.equal(kinds.has('recent-constant-0:usability.cls'), true);
  assert.equal(kinds.has('snapshot-swing:usability.cls'), true);
});
