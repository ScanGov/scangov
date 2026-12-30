import {
    IdAttributePlugin,
    InputPathToUrlTransformPlugin,
    HtmlBasePlugin,
} from '@11ty/eleventy'
import { feedPlugin } from '@11ty/eleventy-plugin-rss'
import pluginSyntaxHighlight from '@11ty/eleventy-plugin-syntaxhighlight'
import pluginNavigation from '@11ty/eleventy-navigation'
import { eleventyImageTransformPlugin } from '@11ty/eleventy-img'
import { EleventyRenderPlugin } from '@11ty/eleventy'
import * as fs from 'fs'
import pluginFilters from './_config/filters.js'
import fontAwesomePlugin from '@11ty/font-awesome'
import { loadAudits } from './scripts/load-audits.js'
import { indexAttributes, directWcag, wcagSummary } from './scripts/wcag.js'
import { sitemapSectionFor } from './scripts/sitemap-sections.js';
import slimHtmlPlugin from './_config/slim-html.js';
import { isCore, isProfiles, isSingle, describeRole } from './_config/build-role.js';
import { prepareData } from './scripts/prepare-data.js';
import { renderOgMap } from './scripts/og-map.js';
import { renderIssueOgMaps } from './scripts/og-issue-map.js';
import { renderChart } from './scripts/charts/render.js';
import { domainScoresSpec, pieFromGradeBar, groupsPieSpec, orgGradesPieSpec, orgScoresSpec, orgFailuresSpec, statusTypesPieSpec, statusCodesBarsSpec, statusByGroupSpec, statusCodeFocusSpec } from './scripts/charts/specs.js';
import { humanizeLabel, slugify as chartSlugify } from './scripts/charts/format.js';
import { domainScoreHistory } from './scripts/score-history.js';
import { renderScoreTrend } from './scripts/charts/score-trend.js';
import { shortName, byShortName } from './scripts/standard-name.js';
import { domainIssues } from './scripts/domain-issues.js';
import { ordinal } from './scripts/counties.js';
import { gradeSentence, groupsSentence, indicatorPatternSentence, topFailureSentence, scoreSummary, topFailure, countNoun, singularNoun } from './scripts/narrative.js';
import { readdirSync, statSync } from 'fs';
import orgsData from './_data/orgs.js';
import plainLanguage from './_config/plain-language.js'

/** @param {import("@11ty/eleventy").UserConfig} eleventyConfig */
export default async function(eleventyConfig) {
    // {% abbr %} and {% term %} shortcodes (WCAG 3.1.3, 3.1.4)
    eleventyConfig.addPlugin(plainLanguage)
    eleventyConfig.addFilter('sitemapSection', (url) => sitemapSectionFor(url));
    // Same cached audits.json as the `audits` global and the data files
    // (scripts/load-audits.js): local file on the dev server or with
    // SCANGOV_AUDITS_PATH, GitHub main otherwise.
    const audits = await loadAudits();
    const attributeIndex = indexAttributes(audits);

    eleventyConfig.addPlugin(fontAwesomePlugin)

    // Drafts, see also _data/eleventyDataSchema.js
    eleventyConfig.addPreprocessor('drafts', '*', (data, content) => {
        if (data.draft && process.env.ELEVENTY_RUN_MODE === 'build') {
            return false
        }
    })

    // Use symlinks on dev server to avoid race condition with eleventy.before writes to ./public/data/
    eleventyConfig.setServerPassthroughCopyBehavior('passthrough');

    // GitHub Pages sends this header, so scangov.com's compare tool can read
    // /data/compare.json. Send it on the dev server too, for local testing.
    eleventyConfig.setServerOptions({ headers: { 'Access-Control-Allow-Origin': '*' } });

    // Sharded builds (see _config/build-role.js): the core role skips the
    // per-domain profile templates, a profiles shard skips everything else.
    console.log(`build role: ${describeRole()}`);
    if (isCore) {
        eleventyConfig.ignores.add('content/profile/**');
    }
    if (isProfiles) {
        for (const entry of readdirSync('content')) {
            if (entry === 'profile' || entry === 'content.11tydata.js') continue;
            eleventyConfig.ignores.add(statSync(`content/${entry}`).isDirectory() ? `content/${entry}/**` : `content/${entry}`);
        }
    }

    // Copy the contents of the `public` folder to the output folder
    // For example, `./public/css/` ends up in `_site/css/`
    // (skipped in profile shards: the core build ships the static assets)
    if (!isProfiles) {
        eleventyConfig
            .addPassthroughCopy({
                './public/': '/',
                CNAME: 'CNAME',
            })
            .addPassthroughCopy('./content/feed/pretty-atom-feed.xsl')
            .addPassthroughCopy('./content/map/cities.js')
            .addPassthroughCopy({ './node_modules/leaflet/dist/': '/map/leaflet/' })
    }
    // Run Eleventy when these files change:
    // https://www.11ty.dev/docs/watch-serve/#add-your-own-watch-targets

    // Watch content images for the image pipeline.
    eleventyConfig.addWatchTarget('content/**/*.{svg,webp,png,jpeg}')

    // Per-page bundles, see https://github.com/11ty/eleventy-plugin-bundle
    // Adds the {% css %} paired shortcode
    eleventyConfig.addBundle('css', {
        toFileDirectory: 'dist',
    })
    // Adds the {% js %} paired shortcode
    eleventyConfig.addBundle('js', {
        toFileDirectory: 'dist',
    })

    // Official plugins
    eleventyConfig.addPlugin(pluginSyntaxHighlight, {
        preAttributes: { tabindex: 0 },
    })
    eleventyConfig.addPlugin(pluginNavigation)
    eleventyConfig.addPlugin(HtmlBasePlugin)
    eleventyConfig.addPlugin(InputPathToUrlTransformPlugin)

    // Filters
    eleventyConfig.addPlugin(pluginFilters)

    eleventyConfig.addPlugin(IdAttributePlugin, {
        // by default we use Eleventy’s built-in `slugify` filter:
        // slugify: eleventyConfig.getFilter("slugify"),
        // selector: "h1,h2,h3,h4,h5,h6", // default
    })

    eleventyConfig.addShortcode('currentBuildDate', () => {
        return new Date().toISOString()
    })

    // Build-time charts: {% chart spec %} renders a figure (HTML bars, or SVG
    // where CSS cannot draw the form) plus its data table from one spec object.
    // Pass a prebuilt spec variable, not an inline object literal; see
    // scripts/charts/render.js for the spec shape.
    eleventyConfig.addShortcode('chart', function (spec) {
        if (!spec || typeof spec !== 'object') {
            throw new Error(`chart: spec object required (got ${typeof spec} on ${this.page && this.page.url})`)
        }
        return renderChart(spec)
    })
    // The Pulse score trend, as on my.scangov.com: every series on the
    // dashboard, one indicator on its details page. Empty for a domain that
    // was not scanned, so the template can show the empty message instead.
    eleventyConfig.addShortcode('scoreTrend', function (domain, only) {
        const points = domainScoreHistory(domain)
        if (!points || points.length < 2) return ''
        return renderScoreTrend({ points, slug: chartSlugify(domain.urlkey), only })
    })
    eleventyConfig.addFilter('hasScoreTrend', (domain) => {
        const points = domainScoreHistory(domain)
        return !!(points && points.length > 1)
    })
    // The spec for the scores chart on a domain's dashboard (see domainScoresSpec).
    eleventyConfig.addFilter('domainScoresSpec', (domain, topicKeys, topicNames) => domainScoresSpec({ domain, topics: topicKeys, labels: topicNames }))
    // The single-row grade bar as a pie, and sites by group as a pie (see specs.js).
    // One CSV field: empty for nothing, a number as is, text quoted with its quotes doubled.
    eleventyConfig.addFilter('csvCell', (value) => {
        if (value === null || value === undefined) return ''
        if (typeof value === 'number' || typeof value === 'boolean') return String(value)
        return '"' + String(value).replace(/"/g, '""') + '"'
    })
    // Static charts for an organization's Pulse page (see specs.js).
    eleventyConfig.addFilter('orgGradesPie', (domains, headingLevel) => orgGradesPieSpec({ domains, headingLevel }))
    eleventyConfig.addFilter('orgScores', (domains, topicKeys, topicNames, slug, headingLevel) => orgScoresSpec({ domains, topics: topicKeys, labels: topicNames, slug, headingLevel }))
    eleventyConfig.addFilter('orgFailures', (domains, topic, auditsData, title, headingLevel) => orgFailuresSpec({ id: `org-fails-${topic}`, title, headingLevel, domains, topic, audits: auditsData }))
    // A copy of a chart spec with another heading level, for a chart that opens its own section.
    // A missing spec (a domain with no scores has none) stays missing, so `{% if spec %}` still works.
    eleventyConfig.addFilter('withHeading', (spec, level) => (spec ? { ...spec, headingLevel: level } : spec))
    eleventyConfig.addFilter('withTitleHref', (spec, href) => (spec ? { ...spec, titleHref: href } : spec))
    eleventyConfig.addFilter('withSubtitle', (spec, subtitle) => (spec ? { ...spec, subtitle } : spec))
    // Charts for the /status/ page (see specs.js).
    eleventyConfig.addFilter('statusTypesPie', (statuses, subtitle) => statusTypesPieSpec({ statuses, subtitle }))
    eleventyConfig.addFilter('statusCodesBars', (statuses, subtitle) => statusCodesBarsSpec({ statuses, subtitle }))
    eleventyConfig.addFilter('statusCodeFocus', (statuses, code, title, subtitle) => statusCodeFocusSpec({ statuses, code, title, subtitle }))
    eleventyConfig.addFilter('statusGroupPie', (groups, subtitle) => (groups && groups.length > 1 ? groupsPieSpec({ id: 'status-code-groups', title: 'Sites with this status, by type', subtitle, headingLevel: 2, groups }) : null))
    eleventyConfig.addFilter('statusByGroup', (groups, subtitle) => statusByGroupSpec({ groups, subtitle }))
    eleventyConfig.addFilter('pieFromGradeBar', (spec) => pieFromGradeBar(spec))
    eleventyConfig.addFilter('groupsPieSpec', (groups, id, title, subtitle, headingLevel) => groupsPieSpec({ id, title, subtitle, headingLevel, groups }))
    // "8" -> "8th"; audits.json display names without their angle brackets.
    eleventyConfig.addFilter('ordinal', (n) => ordinal(n))
    // 4105 -> "4,105"; leaves non-numbers untouched.
    eleventyConfig.addFilter('numberFormat', (n) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US').format(n) : n))
    eleventyConfig.addFilter('humanizeLabel', (label) => humanizeLabel(label))
    // A standard's plain-language name (audits.json shortName, else displayName),
    // and a list of standards sorted by it (scripts/standard-name.js).
    eleventyConfig.addFilter('shortName', (attr) => shortName(attr))
    eleventyConfig.addFilter('byShortName', (attrs) => byShortName(attrs))
    // Data-driven prose for Pulse (scripts/narrative.js).
    eleventyConfig.addFilter('gradeSentence', (summary, topicName, topic) => gradeSentence(summary, topicName, topic))
    eleventyConfig.addFilter('groupsSentence', (groups, topic) => groupsSentence(groups, topic))
    eleventyConfig.addFilter('indicatorPatternSentence', (groups, auditsData) => indicatorPatternSentence(groups, auditsData))
    eleventyConfig.addFilter('topFailureSentence', (summary, topic, topicName) => topFailureSentence(summary, topic, topicName))
    eleventyConfig.addFilter('scoreSummary', (summary, options) => scoreSummary(summary, options))
    eleventyConfig.addFilter('topFailure', (summary, topic) => topFailure(summary, topic))
    // "1 county site", "27 county sites" (scripts/narrative.js).
    eleventyConfig.addFilter('countNoun', (count, noun) => countNoun(count, noun))
    eleventyConfig.addFilter('singularNoun', (noun) => singularNoun(noun))

    // "People with ..." -> "people with ...", but "AI tools ..." stays: only a word whose
    // second letter is lowercase is lowered, so acronyms keep their case.
    eleventyConfig.addFilter('lowerFirst', (text) => {
        const t = String(text || '')
        return t.length > 1 && t[1] === t[1].toLowerCase() ? t[0].toLowerCase() + t.slice(1) : t
    })
    // "November 8, 2026" and "2026-11-08", for the dateline on report pages.
    eleventyConfig.addFilter('longDate', (time) => (Number.isFinite(Number(time)) && time ? new Date(Number(time)).toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'long', day: 'numeric' }) : ''))
    // "October 14 to 23, 2026", "October 14 to November 3, 2026", or both dates in full
    // when the years differ.
    eleventyConfig.addFilter('dateRange', (from, to) => {
        const opts = { timeZone: 'America/Los_Angeles' }
        const part = (ms, o) => new Date(Number(ms)).toLocaleDateString('en-US', { ...opts, ...o })
        if (!from || !to) return ''
        const [fy, ty] = [part(from, { year: 'numeric' }), part(to, { year: 'numeric' })]
        const [fm, tm] = [part(from, { month: 'long' }), part(to, { month: 'long' })]
        const [fd, td] = [part(from, { day: 'numeric' }), part(to, { day: 'numeric' })]
        if (fy !== ty) return `${fm} ${fd}, ${fy} to ${tm} ${td}, ${ty}`
        if (fm === tm) return fd === td ? `${fm} ${fd}, ${fy}` : `${fm} ${fd} to ${td}, ${fy}`
        return `${fm} ${fd} to ${tm} ${td}, ${ty}`
    })
    eleventyConfig.addFilter('isoDay', (time) => (Number.isFinite(Number(time)) && time ? new Date(Number(time)).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }) : ''))
    eleventyConfig.addFilter('standardFormatDate', (time) => {
        return new Date(time).toLocaleDateString('en-US', {
            timeZone: 'America/Los_Angeles',
        })
    })

    // Look up full attribute info from audits.json; returns null if not found
    function findAuditAttributeInfo(scorekey, attrKey) {
        return attributeIndex.get(scorekey)?.get(attrKey) || null
    }

    // Look up display name for an attribute key from audits.json; returns the key itself if not found
    function findAuditDisplayName(scorekey, attrKey) {
        const attrInfo = findAuditAttributeInfo(scorekey, attrKey)
        return attrInfo ? attrInfo.displayName : attrKey
    }

    eleventyConfig.addFilter('findAuditAttribute', (log, scorekey, attrKey) => {
        return findAuditAttributeInfo(scorekey, attrKey)
    })

    // WCAG 2.2 AA count for a site's accessibility results, and a check's WCAG
    // mapping for the WCAG column (scripts/wcag.js).
    eleventyConfig.addFilter('wcagSummary', (results) => wcagSummary(results, attributeIndex.get('accessibility')))
    eleventyConfig.addFilter('directWcag', (wcag) => directWcag(wcag))
    // A domain's failing standards (scripts/domain-issues.js), all or one indicator.
    eleventyConfig.addFilter('domainIssues', (domain, topicKeys, topic) => domainIssues(domain, topicKeys, attributeIndex, topic))

    eleventyConfig.addFilter('getCategoryGuidance', (scorekey) => {
        const seen = new Set()
        const result = []
        if (audits[scorekey] && audits[scorekey].attributes) {
            for (const attr of audits[scorekey].attributes) {
                for (const g of (attr.guidance || [])) {
                    if (!seen.has(g.url)) {
                        seen.add(g.url)
                        result.push(g)
                    }
                }
            }
        }
        return result
    })

    eleventyConfig.addFilter('scanResultWriteUp', (log, scorekey) => {
        let scoreAttributeCount = 0
        let numCorrect = 0
        for (var attr in log) {
            if (log[attr]) {
                numCorrect++
            }
            scoreAttributeCount++
        }
        let score = scoreAttributeCount > 0 ? Math.round((numCorrect / scoreAttributeCount) * 100) : 0
        return `Grade: ${gradeThis(
            score,
        )} / Score: ${score}% (${numCorrect} of ${scoreAttributeCount} tags)`
    })

    function escapeAttr(str) {
        return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    }

    function writeStatusIconsForAttribute(log, scorekey) {
        let output = ''
        if (!log) return output
        for (var attr in log) {
            let attrDisplayName = escapeAttr(findAuditDisplayName(scorekey, attr))
            let attrInfo = findAuditAttributeInfo(scorekey, attr)
            let icon = log[attr]
                ? `<i class="fa-solid fa-circle-check text-success"></i>`
                : `<i class="fa-solid fa-circle-xmark text-danger"></i>`
            if (attrInfo && attrInfo.key) {
                output += ` <a href="https://standards.scangov.org/${attrInfo.key}" title="${attrDisplayName} (${scorekey})">${icon}</a>`
            } else {
                output += ` <span title="${attrDisplayName} (${scorekey})">${icon}</span>`
            }
        }
        return output
    }
    eleventyConfig.addFilter('auditStatusIcons', (log, scorekey) => {
        let output = writeStatusIconsForAttribute(log, scorekey)
        return output
    })

    eleventyConfig.addFilter('allAuditStatusIcons', (domainData) => {
        let output = ''
        if (domainData.status !== 200) {
            output = `<span title="Not scanned, so not graded (status ${domainData.status})"><i class="fa-solid fa-circle-exclamation text-warning"></i></span>`
        } else {
            for (var a in domainData.scores) {
                output += writeStatusIconsForAttribute(domainData[a], a)
            }
        }
        return output
    })

    eleventyConfig.addFilter('averageElements', (data) => {
        let elementTally = 0
        let respondingDomains = 0
        let overallPossibleElements = data[0].overallScoreCount
        data.forEach((d) => {
            if (d.status === 200) {
                elementTally += d.overallPossibleScore;
                respondingDomains++
            }
        })
        let averageElements = Math.round(elementTally / respondingDomains)
        return `${averageElements} out of ${overallPossibleElements} elements`
    })

    eleventyConfig.addFilter('averageGrade', (data) => {
        let score = scoreCalc(data)
        let grade = gradeThis(score)
        return grade
    })

    function scoreCalc(data) {
        let totalScore = 0
        let respondingDomains = 0
        data.forEach((d) => {
            if (d.status === 200) {
                totalScore += d.overallScore
                respondingDomains++
            }
        })
        let averageScore = Math.round(totalScore / respondingDomains)
        return averageScore
    }

    eleventyConfig.addFilter('averageScore', (data) => {
        let output = scoreCalc(data)
        return output
    })

    // Average of one topic's score over the responding sites that carry it;
    // null when none does (a topic the auditor has not emitted yet).
    eleventyConfig.addFilter('specificAverageScore', (data, attribute = null) => {
        if (!attribute || attribute === 'overall') {
            return scoreCalc(data)
        } else {
            let totalScores = 0
            let totalItems = 0
            data.forEach((d) => {
                const s = d.status === 200 && d.scores && d.scores[attribute] ? d.scores[attribute].score : null
                if (hasScore(s)) {
                    totalScores += s
                    totalItems++
                }
            })
            return totalItems ? Math.round(totalScores / totalItems) : null
        }
    })

    eleventyConfig.addFilter('specificAverageElements', (data, attribute) => {
        let elementTally = 0
        let respondingDomains = 0

        data.forEach((d) => {
            if (d.status === 200 && d.scores[attribute]) {
                elementTally += d.scores[attribute].correct
                respondingDomains++
            }
        })
        let averageElements = respondingDomains > 0 ? Math.round(elementTally / respondingDomains) : 0
        let overallPossibleElements = data[0] && data[0].scores[attribute] ? data[0].scores[attribute].all : 0
        return `${averageElements} out of ${overallPossibleElements} elements`
    })

    eleventyConfig.addFilter('averageColor', (data) => {
        return gradeColor(scoreCalc(data))
    })

    eleventyConfig.addFilter('logger', (obj) => {
        console.log('logger output:', obj);
        return '';
    })

    eleventyConfig.addFilter('timeSort', (logs) => {
        if (logs) {
            return logs.sort((a, b) => b.time - a.time)
        }
        return []
    })

    eleventyConfig.addPlugin(EleventyRenderPlugin)

    // A site the scanner could not fully read has no score. It is never an F:
    // gradify shows a dash, colorify paints it with the inaccessible tone, and
    // percentify shows a dash, so every template renders the same ungraded
    // state without its own status check.
    function hasScore(score) {
        return typeof score === 'number' && Number.isFinite(score)
    }

    eleventyConfig.addFilter('gradify', (score) => {
        return gradeThis(score)
    })

    function gradeThis(score) {
        if (!hasScore(score)) return '-'
        if (score >= 90) return 'A'
        if (score >= 80) return 'B'
        if (score >= 70) return 'C'
        if (score >= 60) return 'D'
        return 'F'
    }

    eleventyConfig.addFilter('percentify', (score) => {
        return hasScore(score) ? Math.round(score) + '%' : '-'
    })

    function gradeColor(score) {
        if (!hasScore(score)) return 'inaccessible'
        if (score >= 90) return 'success'
        if (score >= 70) return 'warning'
        if (score >= 0) return 'danger'
        return 'inaccessible'
    }

    eleventyConfig.addFilter('colorify', (score) => {
        return gradeColor(score)
    })

    // Same grade buckets as colorify, but names a CSS custom property instead of a
    // Bootstrap utility class. Only the non-responding case differs: scangov.css
    // repurposes --bs-secondary as var(--bs-body-color) for secondary *text*, so an
    // SVG fill has to reach for --bs-inaccessible to match the legend swatch.
    eleventyConfig.addFilter('colorVar', (score) => {
        const color = gradeColor(score)
        return color === 'secondary' ? 'inaccessible' : color
    })

    // "/org/{slug}/" when the named org has a page (more than one site, see
    // _data/orgPages.js), else "" so the template renders plain text. Computed
    // on first use, after eleventy.before has refreshed the data file.
    let orgPageSlugs = null;
    eleventyConfig.addFilter('orgUrl', (name) => {
        if (!name) return '';
        if (!orgPageSlugs) orgPageSlugs = new Set(orgsData().filter((o) => o.multi).map((o) => o.slug));
        const slug = eleventyConfig.getFilter('slugify')(name);
        return orgPageSlugs.has(slug) ? `/org/${slug}/` : '';
    })

    eleventyConfig.addFilter('encodeParameter', (param) => {
        return encodeURIComponent(param.trim());
    })

    eleventyConfig.on("eleventy.before", async ({ dir, runMode, outputMode }) => {
        // Refresh audit data, append the changelog, write search.csv. The sharded
        // deploy does this once in its own job (scripts/prepare-data.js) and sets
        // SKIP_DATA_PREP=1 for every build job so they all see identical data.
        if (process.env.SKIP_DATA_PREP) {
            console.log('eleventy.before: SKIP_DATA_PREP set, using prepared data files');
            return;
        }
        await prepareData({ serve: process.env.ELEVENTY_RUN_MODE === 'serve' });
    });

    // Last, so it runs after every other transform (Font Awesome inlines its sprite in a transform).
    eleventyConfig.addPlugin(slimHtmlPlugin)

    eleventyConfig.on('eleventy.after', async ({ dir, directories }) => {
        const output = directories?.output || dir.output;
        // Social unfurl images. Pulse (scripts/og-map.js), once per build:
        // the core shard writes it and merge-shards carries it into the deploy.
        if (isCore || isSingle) await renderOgMap(output);
        // Same for the issue pages (scripts/og-issue-map.js), one image per page with a map.
        if (isCore || isSingle) await renderIssueOgMaps(output);
    });
}

export const config = {
    // Control which files Eleventy will process
    // e.g.: *.md, *.njk, *.html, *.liquid
    templateFormats: ['md', 'njk', 'html', 'liquid', '11ty.js'],

    // Pre-process *.md files with: (default: `liquid`)
    markdownTemplateEngine: 'njk',

    // Pre-process *.html files with: (default: `liquid`)
    htmlTemplateEngine: 'njk',

    // These are all optional:
    dir: {
        input: 'content', // default: "."
        includes: '../_includes', // default: "_includes" (`input` relative)
        data: '../_data', // default: "_data" (`input` relative)
        output: '_site',
    },
}



async function getGithubData(url) {
    return new Promise(async (resolve, reject) => {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Response status: ${response.status}`);
            }

            const json = await response.text();
            console.log('got ' + url);
            resolve(json);
        } catch (error) {
            reject(new Error(`Fetch error: ${error.message}`));
        }
    });
}
