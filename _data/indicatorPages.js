// One entry per indicator in audits.json and per Pulse population: the page about the
// indicator for every site at /{topic}/, and for one rankings group at /{topic}/{group}/
// (content/indicators/hub.html). Each entry carries the population's summary and copy
// from _data/pulsePages.js (the same numbers Pulse shows), plus the five highest and five
// lowest scoring sites for the indicator, from the same ranked lists as the rankings
// pages. Pagination source. Default export only.

import { default as topicRankings } from './topicRankings.js';
import { default as pulsePages } from './pulsePages.js';
import { loadAudits } from '../scripts/load-audits.js';
import { topicKeysFrom } from '../scripts/topics.js';

const SIZE = 5;

export default async function () {
    const audits = await loadAudits();
    const rankings = await topicRankings();
    const populations = await pulsePages();
    const pages = [];
    for (const topic of topicKeysFrom(audits)) {
        for (const pp of populations) {
            const chunks = (rankings[pp.isAll ? 'overall' : pp.key] || []).filter(c => c.topic === topic);
            const first = chunks[0];
            const last = chunks[chunks.length - 1];
            pages.push({
                topic,
                key: pp.key,
                isAll: pp.isAll,
                label: pp.label,
                noun: pp.noun,
                scope: pp.scope,
                descNoun: pp.descNoun,
                prefix: pp.prefix,
                hub: pp.hub,
                permalink: pp.isAll ? `/${topic}/` : `/${topic}/${pp.key}/`,
                rankingsUrl: pp.isAll ? `/rankings/${topic}/` : `${pp.hub}${topic}/`,
                summary: pp.summary,
                top: first ? first.member.slice(0, SIZE) : [],
                bottom: last ? last.member.slice(-SIZE) : [],
            });
        }
    }
    return pages;
}
