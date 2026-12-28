// Corpus and recent-cohort attribute distribution guard for scangov.org builds.
// Mirrors auditor/src/shared/distribution-guard.mjs so local/CI builds of scangov
// surface constant 0%/100% checks, dead 0-presence audits.json entries, unmapped
// emitted keys, and recent-batch (24h / newest 150) pass-rate swings without
// breaking the deploy.
//
// Standalone usage (read-only against committed dataset):
//   node scripts/distribution-guard.js

import { pathToFileURL } from 'node:url';
import * as fs from 'fs';

export const DEFAULT_MIN_CORPUS_SAMPLE = 200;
export const DEFAULT_RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_MIN_RECENT_COHORT = 100;
export const DEFAULT_TARGET_RECENT_COHORT = 150;
export const DEFAULT_MAX_RECENT_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const DEFAULT_MIN_RECENT_ATTR_SAMPLE = 30;
export const DEFAULT_RECENT_SWING_PTS = 20;
export const DEFAULT_SNAPSHOT_SWING_PTS = 15;
export const DEFAULT_DISAPPEARED_BASELINE_PRESENCE_PCT = 20;

function isGradedRecord(r) {
  return Boolean(r && r.status === 200 && r.scores && typeof r.scores === 'object');
}

function tldBucket(record) {
  const host = String(record?.urlkey || '').toLowerCase();
  if (host.endsWith('.edu')) return 'edu';
  if (host.endsWith('.gov') || host.endsWith('.mil')) return 'gov';
  return 'other';
}

function tallyByBucket(records) {
  const groups = { edu: [], gov: [], other: [] };
  for (const r of records) groups[tldBucket(r)].push(r);
  return {
    edu: tallyCohort(groups.edu),
    gov: tallyCohort(groups.gov),
    other: tallyCohort(groups.other)
  };
}

export function tallyCohort(records) {
  const stats = {};
  for (const r of records) {
    if (!r?.scores) continue;
    for (const [topic, tObj] of Object.entries(r.scores)) {
      const attrs = tObj?.attributes;
      if (!attrs || typeof attrs !== 'object') continue;
      for (const [attr, val] of Object.entries(attrs)) {
        if (typeof val !== 'boolean') continue;
        const key = `${topic}.${attr}`;
        let entry = stats[key];
        if (!entry) {
          entry = { present: 0, pass: 0 };
          stats[key] = entry;
        }
        entry.present++;
        if (val) entry.pass++;
      }
    }
  }
  const summary = {};
  const denom = records.length || 1;
  for (const [key, s] of Object.entries(stats)) {
    summary[key] = {
      present: s.present,
      pass: s.pass,
      passRate: Number(((s.pass / s.present) * 100).toFixed(2)),
      presenceRate: Number(((s.present / denom) * 100).toFixed(2))
    };
  }
  return summary;
}

export function splitRecentAndBaseline(gradedRecords, {
  now = Date.now(),
  recentWindowMs = DEFAULT_RECENT_WINDOW_MS,
  minRecentCohort = DEFAULT_MIN_RECENT_COHORT,
  targetRecentCohort = DEFAULT_TARGET_RECENT_COHORT,
  maxRecentAgeMs = DEFAULT_MAX_RECENT_AGE_MS
} = {}) {
  const withTime = gradedRecords
    .filter(r => Number.isFinite(r.time) && r.time > 0)
    .sort((a, b) => b.time - a.time);

  if (withTime.length === 0 || (now - withTime[0].time) > maxRecentAgeMs) {
    return { recent: [], baseline: gradedRecords, mode: 'stale-or-untimed' };
  }

  const cutoff = now - recentWindowMs;
  const in24h = withTime.filter(r => r.time >= cutoff);
  if (in24h.length >= minRecentCohort && in24h.length < withTime.length) {
    const recentSet = new Set(in24h);
    return {
      recent: in24h,
      baseline: gradedRecords.filter(r => !recentSet.has(r)),
      mode: 'last-24h'
    };
  }

  if (withTime.length >= minRecentCohort * 2) {
    const sliceCount = Math.min(targetRecentCohort, Math.floor(withTime.length / 2));
    const recent = withTime.slice(0, sliceCount);
    const recentSet = new Set(recent);
    return {
      recent,
      baseline: gradedRecords.filter(r => !recentSet.has(r)),
      mode: `newest-${sliceCount}`
    };
  }

  return { recent: [], baseline: gradedRecords, mode: 'corpus-too-small' };
}

export function expectedAttributesFromAudits(auditsDefinition) {
  if (!auditsDefinition || typeof auditsDefinition !== 'object') return null;
  const keys = new Set();
  for (const [topic, topicDef] of Object.entries(auditsDefinition)) {
    if (!Array.isArray(topicDef?.attributes)) continue;
    for (const attr of topicDef.attributes) {
      if (attr?.key) keys.add(`${topic}.${attr.key}`);
    }
  }
  return keys.size > 0 ? keys : null;
}

export function evaluateDistribution(records, {
  auditsDefinition = null,
  previousSnapshot = null,
  now = Date.now(),
  minCorpusSample = DEFAULT_MIN_CORPUS_SAMPLE,
  minRecentAttrSample = DEFAULT_MIN_RECENT_ATTR_SAMPLE,
  recentSwingPts = DEFAULT_RECENT_SWING_PTS,
  snapshotSwingPts = DEFAULT_SNAPSHOT_SWING_PTS,
  disappearedBaselinePresencePct = DEFAULT_DISAPPEARED_BASELINE_PRESENCE_PCT
} = {}) {
  const graded = (records || []).filter(isGradedRecord);
  const corpusRates = tallyCohort(graded);
  const findings = [];

  for (const key of Object.keys(corpusRates).sort()) {
    const s = corpusRates[key];
    if (s.present < minCorpusSample) continue;
    if (s.pass === 0) {
      findings.push({
        kind: 'corpus-constant-0',
        attribute: key,
        message: `${key} passes 0.0% (0/${s.present}) across graded corpus`
      });
    } else if (s.pass === s.present) {
      findings.push({
        kind: 'corpus-constant-100',
        attribute: key,
        message: `${key} passes 100.0% (${s.pass}/${s.present}) across graded corpus`
      });
    }
  }

  const expectedKeys = expectedAttributesFromAudits(auditsDefinition);
  if (expectedKeys && graded.length >= minCorpusSample) {
    for (const key of [...expectedKeys].sort()) {
      if (!corpusRates[key] || corpusRates[key].present === 0) {
        findings.push({
          kind: 'dead-audit-definition',
          attribute: key,
          message: `${key} is defined in audits.json but emitted on 0/${graded.length} graded sites`
        });
      }
    }
    for (const key of Object.keys(corpusRates).sort()) {
      if (!expectedKeys.has(key)) {
        const s = corpusRates[key];
        findings.push({
          kind: 'unmapped-emitted-attribute',
          attribute: key,
          message: `${key} is emitted on ${s.present}/${graded.length} sites (pass ${s.passRate}%) but missing from audits.json`
        });
      }
    }
  }

  const split = splitRecentAndBaseline(graded, { now });
  const recentRates = split.recent.length ? tallyCohort(split.recent) : {};
  const baselineRates = split.baseline.length ? tallyCohort(split.baseline) : {};
  const recentBuckets = split.recent.length ? tallyByBucket(split.recent) : null;
  const baselineBuckets = split.baseline.length ? tallyByBucket(split.baseline) : null;

  if (split.recent.length >= minRecentAttrSample && split.baseline.length >= minCorpusSample) {
    for (const key of Object.keys(baselineRates).sort()) {
      const base = baselineRates[key];
      const rec = recentRates[key];

      if (base.presenceRate >= disappearedBaselinePresencePct && (!rec || rec.present === 0)) {
        findings.push({
          kind: 'recent-disappeared',
          attribute: key,
          message: `${key} dropped to 0/${split.recent.length} presence in ${split.mode} batch (was ${base.presenceRate}% of baseline)`
        });
        continue;
      }

      if (!rec || rec.present < minRecentAttrSample || base.present < minRecentAttrSample) continue;

      if (rec.pass === 0 && base.passRate > 2) {
        findings.push({
          kind: 'recent-constant-0',
          attribute: key,
          message: `${key} dropped to 0.0% (0/${rec.present}) in ${split.mode} batch vs ${base.passRate}% baseline`
        });
        continue;
      }
      if (rec.pass === rec.present && base.passRate < 98) {
        findings.push({
          kind: 'recent-constant-100',
          attribute: key,
          message: `${key} jumped to 100.0% (${rec.pass}/${rec.present}) in ${split.mode} batch vs ${base.passRate}% baseline`
        });
        continue;
      }

      let compPresent = 0;
      let compPass = 0;
      let expectedPass = 0;
      for (const b of ['edu', 'gov', 'other']) {
        const rb = recentBuckets[b][key];
        const bb = baselineBuckets[b][key];
        if (rb && bb && rb.present > 0 && bb.present >= 10) {
          compPresent += rb.present;
          compPass += rb.pass;
          expectedPass += rb.present * (bb.pass / bb.present);
        }
      }
      if (compPresent >= minRecentAttrSample) {
        const actualRate = Number(((compPass / compPresent) * 100).toFixed(2));
        const expectedRate = Number(((expectedPass / compPresent) * 100).toFixed(2));
        const delta = Number((actualRate - expectedRate).toFixed(2));
        if (Math.abs(delta) >= recentSwingPts) {
          const sign = delta > 0 ? '+' : '';
          findings.push({
            kind: 'recent-swing',
            attribute: key,
            message: `${key} shifted ${sign}${delta} pts in ${split.mode} batch (${actualRate}% on ${compPresent} recent vs ${expectedRate}% cohort-matched baseline)`
          });
        }
      }
    }
  }

  const prevRates = previousSnapshot?.attributes || null;
  if (prevRates && typeof prevRates === 'object' && graded.length >= minCorpusSample) {
    for (const key of Object.keys(corpusRates).sort()) {
      const curr = corpusRates[key];
      const prev = prevRates[key];
      if (!prev || curr.present < minRecentAttrSample || (prev.present || 0) < minRecentAttrSample) continue;
      const delta = Number((curr.passRate - prev.passRate).toFixed(2));
      if (Math.abs(delta) >= snapshotSwingPts) {
        const sign = delta > 0 ? '+' : '';
        findings.push({
          kind: 'snapshot-swing',
          attribute: key,
          message: `${key} corpus pass rate shifted ${sign}${delta} pts since last snapshot (${prev.passRate}% -> ${curr.passRate}%)`
        });
      }
    }
  }

  return {
    ok: findings.length === 0,
    gradedCount: graded.length,
    recentCohortMode: split.mode,
    recentCohortCount: split.recent.length,
    baselineCohortCount: split.baseline.length,
    findings,
    snapshot: {
      generatedAt: new Date(now).toISOString(),
      gradedCount: graded.length,
      recentCohortMode: split.mode,
      recentCohortCount: split.recent.length,
      attributes: corpusRates
    }
  };
}

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const dataPath = process.argv[2] || './public/data/myscangov_homepage_audits.json';
  const localAuditsPath = process.env.SCANGOV_AUDITS_PATH || '../data/standards/audits.json';
  const records = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const auditsDefinition = fs.existsSync(localAuditsPath) ? JSON.parse(fs.readFileSync(localAuditsPath, 'utf8')) : null;
  let previousSnapshot = null;
  if (fs.existsSync('./scripts/data/attribute-rates.json')) {
    try { previousSnapshot = JSON.parse(fs.readFileSync('./scripts/data/attribute-rates.json', 'utf8')); } catch { /* ignore */ }
  }
  const newestTime = records.reduce((m, r) => (Number.isFinite(r.time) && r.time > m ? r.time : m), 0);
  const report = evaluateDistribution(records, { auditsDefinition, previousSnapshot, now: newestTime || Date.now() });
  console.log(`Checked ${report.gradedCount} graded sites (recent cohort: ${report.recentCohortCount} [${report.recentCohortMode}]): ${report.findings.length} finding(s)`);
  for (const f of report.findings) {
    console.log(`  [${f.kind}] ${f.message}`);
  }
}
