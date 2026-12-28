// Plain language shortcodes (WCAG 3.1.3 unusual words, 3.1.4 abbreviations).
// Maintained in ScanGov/components and copied to each Eleventy site's _config/.
// The words live in _data/abbreviations.json and _data/glossary.json, also
// copied from components.
//
//   {% abbr "WCAG" %}            -> <abbr title="Web Content Accessibility Guidelines">WCAG</abbr>
//   {% term "crawler" %}         -> a link to the crawler entry in the docs glossary
//   {% term "crawler", "bots" %} -> the same link with other words
//
// Use each on the first time the word appears on a page. An unknown key stops
// the build, so a typo never ships as plain text.
//
// eleventyConfig.addPlugin(plainLanguage) on every site; docs passes
// { glossaryUrl: "/glossary/" } so its own links stay on the site.

import { readFileSync } from 'node:fs';
import path from 'node:path';

function readJson(file) {
  return JSON.parse(readFileSync(path.join(process.cwd(), '_data', file), 'utf8'));
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function plainLanguage(eleventyConfig, options = {}) {
  const glossaryUrl = options.glossaryUrl || 'https://docs.scangov.org/glossary/';
  const abbreviations = readJson('abbreviations.json');
  const glossary = new Map(readJson('glossary.json').map((entry) => [entry.slug, entry]));

  eleventyConfig.addShortcode('abbr', (key) => {
    const title = abbreviations[key];
    if (!title) throw new Error(`abbr: "${key}" is not in _data/abbreviations.json`);
    return `<abbr title="${escapeHtml(title)}">${escapeHtml(key)}</abbr>`;
  });

  eleventyConfig.addShortcode('term', (slug, text) => {
    const entry = glossary.get(slug);
    if (!entry) throw new Error(`term: "${slug}" is not in _data/glossary.json`);
    return `<a href="${glossaryUrl}#${slug}">${escapeHtml(text || entry.term)}</a>`;
  });
}
