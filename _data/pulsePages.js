// One entry per Scores page (once called Pulse): the whole list at /scores/, then one
// page per rankings group at /scores/{group}/, in the homepage tab order. Each entry
// carries the group's summary (scripts/group-summary.js: counts, averages,
// charts, top failures) plus the copy slots the template needs. Pagination
// source for content/report/index.html. Default export only: a named export
// would make Eleventy paginate the module's export names.

import { default as siteSummary } from './siteSummary.js';
import { default as groupSummaries } from './groupSummaries.js';
import { default as topicsData } from './topics.js';
import { default as sorts } from './sorts.js';
import { default as stateData } from './states.js';
import { default as countyData } from './counties.js';
import { default as cityData } from './cities.js';
import { default as federalData } from './federal.js';
import { default as eduData } from './edu.js';

// noun: plural for counts ("N county sites"); scope: what we scan, for the
// intro and the data footnote; descNoun: the population in meta descriptions;
// prefix: the start of the h1, "County website" in "County website scores"
// (indicator pages: "County website accessibility scores").
const TOP = 100;
// The browser title after the h1: the search terms the page covers.
const SEO_TOPICS = 'accessibility, security, usability, and more';
const DATA = { states: stateData, counties: countyData, cities: cityData, federal: federalData, edu: eduData };

const COPY = {
    cities: { noun: 'city sites', scope: 'every city site on our list', descNoun: 'city websites', prefix: 'City website' },
    counties: { noun: 'county sites', scope: 'every county site on our list', descNoun: 'county websites', prefix: 'County website' },
    states: { noun: 'state sites', scope: 'the main site of each U.S. state and the District of Columbia', descNoun: 'state websites', prefix: 'State website' },
    federal: { noun: 'federal sites', scope: 'every federal site on our list', descNoun: 'federal websites', prefix: 'Federal website' },
    edu: { noun: 'education sites', scope: 'every public college and university site on our list', descNoun: 'public college and university websites', prefix: 'College and university website' },
};

// Pulse nests each failures chart under an h2 section and an h3 indicator
// heading, so the chart title takes h4 (the hubs, which share these specs,
// keep the default). A shallow copy: the summary object is shared.
function withFailuresHeading(summary, headingLevel) {
    const failures = {};
    for (const [topic, spec] of Object.entries(summary.charts.failures)) failures[topic] = { ...spec, headingLevel };
    return { ...summary, charts: { ...summary.charts, failures } };
}

// The meta description, also the lead under the h1: what the page covers, so it
// does not repeat the summary note's numbers.
function describe({ population, count, topicSentence }) {
    return `Scores, grades, and the most common failures for ${count.toLocaleString('en-US')} ${population} on Project ScanGov, checked for ${topicSentence}.`;
}

export default async function () {
    const all = await siteSummary();
    const groups = await groupSummaries();
    const topicSentence = (await topicsData()).sentence;
    const pages = [{
        key: 'all',
        label: 'All',
        isAll: true,
        prefix: 'Website',
        title: 'Website scores',
        seoTitle: `Website scores: ${SEO_TOPICS}`,
        permalink: '/scores/',
        hub: '/rankings/',
        noun: 'sites',
        descNoun: 'websites',
        scope: 'every site on our list',
        description: describe({ population: 'websites', count: all.count, topicSentence }),
        rankingsLink: 'All rankings',
        topRows: sorts().overall.slice(0, TOP),
        summary: all,
    }];
    for (const g of groups) {
        const copy = COPY[g.key];
        if (!copy) throw new Error(`pulsePages: no copy for group ${g.key}`);
        pages.push({
            key: g.key,
            label: g.label,
            isAll: false,
            prefix: copy.prefix,
            title: `${copy.prefix} scores`,
            seoTitle: `${copy.prefix} scores: ${SEO_TOPICS}`,
            permalink: `/scores/${g.key}/`,
            hub: g.hub,
            noun: copy.noun,
            descNoun: copy.descNoun,
            scope: copy.scope,
            description: describe({ population: copy.descNoun, count: g.count, topicSentence }),
            rankingsLink: `All ${g.singular} rankings`,
            topRows: DATA[g.key]().slice(0, TOP),
            summary: withFailuresHeading(g, 4),
        });
    }
    return pages;
}
