// Compare scores tool. Single source of truth, maintained in ScanGov/components
// and copied to scangov-com (content/tools/compare/index.html) and scangov (the
// Compare view of a domain, content/profile/specific.html). Reads the scores
// file scangov.org publishes (/data/compare.json), shows the picked sites side
// by side, and keeps them in the address (?sites=a.gov,b.gov) so Copy link
// shares the comparison. The shared action bar (action-buttons.js) does Copy
// link, Copy, Download and Print; this file registers the table formats.
//
// A results box (#compare-results) with data-fixed-site="ca.gov" (the domain pages) always compares that
// site first. It is shown as text, not a field, is never in ?sites=, and leaves
// room for 3 more. Other query parameters (?attr=compare) are kept.

const MAX = 4;
const form = document.getElementById('compare-form');
const first = document.getElementById('site');
const list = document.getElementById('site-list');
const addButton = document.getElementById('add-site');
const submit = document.getElementById('submitbutton');
const suggestions = document.getElementById('compare-sites');
const results = document.getElementById('compare-results');
const heading = document.getElementById('compare-heading');
const tableWrap = document.getElementById('compare-table-wrap');
const topics = JSON.parse(document.getElementById('compare-topics').textContent);
const fixed = results.dataset.fixedSite || '';
const maxFields = fixed ? MAX - 1 : MAX;

// The scangov.org dev server (port 8080) serves the same file for local testing.
const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
// A relative source (scangov.org itself) needs no switch.
const source = local && /^https?:/.test(results.dataset.source) ? 'http://localhost:8080/data/compare.json' : results.dataset.source;
const profiles = results.dataset.profiles;

// ---- Fields ----
// Each website field sits in an input group with a Remove button, shown when
// there is more than one field. Removing a field moves the ones below it up,
// so the first field (from tool-form.html) can go too. Add website is off
// until every field is filled in, and at 4 fields.
function removeButton(input) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-outline-primary';
  button.dataset.remove = '';
  button.textContent = 'Remove';
  input.after(button);
}
function wrap(input) {
  const group = document.createElement('div');
  group.className = 'input-group';
  input.before(group);
  group.appendChild(input);
  removeButton(input);
  return group;
}
function fields() { return [first].concat(Array.from(list.querySelectorAll('input'))); }
function refresh() {
  const all = fields();
  all.forEach(function (input, index) {
    input.setAttribute('list', 'compare-sites');
    input.autocomplete = 'off';
    if (index) {
      input.id = 'site-' + (index + 1);
      input.setAttribute('aria-label', 'Website ' + (index + 1));
    }
    const button = input.parentElement.querySelector('[data-remove]');
    button.classList.toggle('d-none', all.length < 2);
    button.setAttribute('aria-label', 'Remove website ' + (index + 1));
  });
  addButton.disabled = all.length >= maxFields || all.some(function (input) { return !input.value.trim(); });
}
function addField(value) {
  const input = document.createElement('input');
  input.type = 'text';
  input.name = 'site';
  input.className = 'form-control form-control-lg';
  input.value = value || '';
  list.appendChild(wrap(input));
  refresh();
  return input;
}
function removeField(index) {
  window.sgFieldErrors.clear(form);
  const all = fields();
  const values = all.map(function (input) { return input.value; });
  values.splice(index, 1);
  all[all.length - 1].closest('.input-group').remove();
  fields().forEach(function (input, i) { input.value = values[i]; });
  refresh();
  const left = fields();
  left[Math.min(index, left.length - 1)].focus();
  // Keep a comparison on screen in step with the fields.
  if (!results.classList.contains('d-none')) compare(false);
}
wrap(first);
addButton.addEventListener('click', function () { addField().focus(); });
form.addEventListener('input', refresh);
form.addEventListener('click', function (event) {
  const button = event.target.closest('[data-remove]');
  if (button) removeField(fields().indexOf(button.parentElement.querySelector('input')));
});
refresh();

// ---- Data ----
let dataPromise = null;
function loadData() {
  if (!dataPromise) {
    dataPromise = fetch(source)
      .then(function (response) {
        if (!response.ok) throw new Error('compare.json: HTTP ' + response.status);
        return response.json();
      })
      .then(function (data) {
        const sites = data.rows.map(function (row) {
          const site = {};
          data.columns.forEach(function (column, i) { site[column] = row[i]; });
          return site;
        });
        const byDomain = new Map(sites.map(function (site) { return [site.domain.toLowerCase(), site]; }));
        const byName = new Map();
        for (const site of sites) {
          const key = site.name.toLowerCase();
          if (key) byName.set(key, byName.has(key) ? null : site);
        }
        return { sites: sites, byDomain: byDomain, byName: byName };
      })
      .catch(function (error) { dataPromise = null; throw error; });
  }
  return dataPromise;
}
// Start loading when someone starts on the form, for the suggestions.
form.addEventListener('focusin', function () { loadData().catch(function () {}); }, { once: true });

function normalize(value) {
  return value.trim().toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/^www\./, '')
    .replace(/\.$/, '');
}
function resolve(data, value) {
  const domain = normalize(value);
  return data.byDomain.get(domain) || data.byDomain.get('www.' + domain) || data.byName.get(value.trim().toLowerCase()) || null;
}

// Suggestions: up to 8 sites whose domain or name matches what was typed.
form.addEventListener('input', function (event) {
  if (!event.target.matches('input[list="compare-sites"]')) return;
  const query = normalize(event.target.value);
  loadData().then(function (data) {
    suggestions.replaceChildren();
    if (query.length < 2) return;
    const starts = [];
    const contains = [];
    for (const site of data.sites) {
      if (site.domain.startsWith(query)) starts.push(site);
      else if (site.domain.includes(query) || site.name.toLowerCase().includes(query)) contains.push(site);
      if (starts.length >= 8) break;
    }
    for (const site of starts.concat(contains).slice(0, 8)) {
      const option = document.createElement('option');
      option.value = site.domain;
      option.textContent = site.name;
      suggestions.appendChild(option);
    }
  }).catch(function () {});
});

// ---- Table ----
let picked = [];
const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

function grade(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}
function profileUrl(site) {
  return profiles + site.domain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '/overall/';
}
// Why a site was not scanned, by status code: { 403: { label, text } }.
const statuses = {};
for (const def of JSON.parse(document.getElementById('compare-statuses').textContent)) statuses[def.code] = def;
const statusPages = profiles.replace(/profile\/$/, 'status/');

// Badge colors, the same buckets as the rankings pages.
function color(score) {
  if (score >= 90) return 'success';
  if (score >= 70) return 'warning';
  return 'danger';
}
function reason(site) {
  const def = statuses[site.status];
  return { text: def ? def.text : "We couldn't scan this site.", label: def ? def.label : '', code: site.status };
}

// Rows of the table: a label, then one cell per site. Cells carry `text` for the copies
// and downloads.
function tableRows() {
  const rows = [{ label: 'Overall', key: 'overall', url: null, icon: null }].concat(topics.map(function (topic) {
    return { label: topic.name, key: topic.key, url: topic.url, icon: topic.icon };
  }));
  const out = rows.map(function (row) {
    const scores = picked.map(function (site) { return site[row.key]; });
    return {
      label: row.label,
      url: row.url,
      icon: row.icon,
      cells: scores.map(function (score, i) {
        if (typeof score === 'number') {
          return { kind: 'score', score: score, text: grade(score) + ' (' + score + ')' };
        }
        if (row.key !== 'overall') return { kind: 'none', text: '-' };
        const why = reason(picked[i]);
        return { kind: 'reason', why: why, text: 'Not scanned. ' + why.text + (why.code ? ' Status ' + why.code + (why.label ? ': ' + why.label : '') + '.' : '') };
      })
    };
  });
  out.push({
    label: 'Last scanned',
    url: null,
    icon: null,
    cells: picked.map(function (site) { return { kind: 'text', text: site.scanned ? dateFormat.format(new Date(site.scanned)) : '-' }; })
  });
  return out;
}

function badge(text, tone, title) {
  const span = document.createElement('span');
  span.className = 'badge text-bg-' + tone;
  span.title = title;
  span.textContent = text;
  return span;
}
function fillCell(td, cell) {
  if (cell.kind === 'score') {
    td.appendChild(badge(grade(cell.score), color(cell.score), cell.score + '%'));
    td.appendChild(document.createTextNode(' ' + cell.score));
  } else if (cell.kind === 'none') {
    const none = badge('-', 'inaccessible', 'Not scanned, so not graded');
    const hidden = document.createElement('span');
    hidden.className = 'visually-hidden';
    hidden.textContent = 'Not graded';
    none.prepend(hidden);
    td.appendChild(none);
  } else if (cell.kind === 'reason') {
    const note = document.createElement('span');
    note.className = 'small';
    note.textContent = 'Not scanned. ' + cell.why.text + ' ';
    if (cell.why.code) {
      const link = document.createElement('a');
      link.href = statusPages + cell.why.code + '/';
      link.textContent = 'Status ' + cell.why.code;
      note.appendChild(link);
    }
    td.appendChild(note);
  } else td.textContent = cell.text;
}

function render() {
  const table = document.createElement('table');
  table.className = 'table';
  table.id = 'compare-table';
  table.setAttribute('aria-labelledby', 'compare-heading');

  const head = table.createTHead().insertRow();
  const corner = document.createElement('th');
  corner.scope = 'col';
  corner.textContent = 'Score';
  head.appendChild(corner);
  for (const site of picked) {
    const th = document.createElement('th');
    th.scope = 'col';
    const link = document.createElement('a');
    link.href = profileUrl(site);
    link.className = 'font-monospace';
    link.textContent = site.domain;
    th.appendChild(link);
    if (site.name) {
      const name = document.createElement('div');
      name.className = 'small';
      name.textContent = site.name;
      th.appendChild(name);
    }
    head.appendChild(th);
  }

  const body = table.createTBody();
  for (const row of tableRows()) {
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    if (row.icon) {
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-' + row.icon + ' text-muted me-2';
      icon.setAttribute('aria-hidden', 'true');
      th.appendChild(icon);
    }
    if (row.url) {
      const link = document.createElement('a');
      link.href = row.url;
      link.textContent = row.label;
      th.appendChild(link);
    } else th.appendChild(document.createTextNode(row.label));
    tr.appendChild(th);
    for (const cell of row.cells) fillCell(tr.insertCell(), cell);
  }
  tableWrap.replaceChildren(table);

  // The action bar, once.
  const slot = document.getElementById('compare-actions');
  if (!slot.children.length) slot.appendChild(document.getElementById('compare-actions-template').content.cloneNode(true));
  results.classList.remove('d-none');
}

// ---- Formats for the action bar ----
function grid() {
  const rows = tableRows();
  return [['Score'].concat(picked.map(function (site) { return site.domain; }))].concat(rows.map(function (row) {
    return [row.label].concat(row.cells.map(function (cell) { return cell.text; }));
  }));
}
function csvValue(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}
// One row per site, for spreadsheets.
function records() {
  return picked.map(function (site) {
    const graded = typeof site.overall === 'number';
    const record = { domain: site.domain, name: site.name, profile: profileUrl(site), last_scanned: site.scanned, status: site.status, not_scanned_reason: graded ? null : reason(site).text, overall: site.overall, grade: graded ? grade(site.overall) : null };
    for (const topic of topics) record[topic.key] = site[topic.key];
    return record;
  });
}
function escapeHtml(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function tsv() { return grid().map(function (row) { return row.join('\t'); }).join('\n'); }
function htmlTable() {
  const rows = grid();
  return '<table><thead><tr>' + rows[0].map(function (cell) { return '<th>' + escapeHtml(cell) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.slice(1).map(function (row) {
      return '<tr>' + row.map(function (cell, i) { return (i ? '<td>' : '<th>') + escapeHtml(cell) + (i ? '</td>' : '</th>'); }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
}
function markdown() {
  const rows = grid();
  const line = function (row) { return '| ' + row.map(function (cell) { return cell.replace(/\|/g, '\\|'); }).join(' | ') + ' |'; };
  return ['# ' + document.querySelector('h1').textContent.trim(), '', line(rows[0]), line(rows[0].map(function () { return '---'; }))]
    .concat(rows.slice(1).map(line), ['', location.href, '']).join('\n');
}

window.sgActions.register('text', {
  label: 'Text', extension: 'txt', type: 'text/plain', build: tsv,
  copy: function () { return { 'text/html': htmlTable(), 'text/plain': tsv() }; }
});
window.sgActions.register('md', { label: 'Markdown', extension: 'md', type: 'text/markdown', build: markdown });
window.sgActions.register('json', {
  label: 'JSON', extension: 'json', type: 'application/json',
  build: function () { return JSON.stringify({ link: location.href, sites: records() }, null, 2); }
});
window.sgActions.register('csv', {
  label: 'CSV', extension: 'csv', type: 'text/csv',
  build: function () {
    const rows = records();
    const columns = Object.keys(rows[0]);
    return [columns.join(',')].concat(rows.map(function (row) { return columns.map(function (column) { return csvValue(row[column]); }).join(','); })).join('\n') + '\n';
  }
});

// ---- Compare ----
function busy(on) {
  submit.disabled = on;
  if (on) {
    submit.dataset.label = submit.textContent;
    submit.innerHTML = '<i class="fa-solid fa-compact-disc fa-spin" aria-hidden="true"></i> Comparing...';
  } else if (submit.dataset.label) submit.textContent = submit.dataset.label;
}

// Write the picked sites to ?sites=, keeping the address's other parameters.
function writeAddress() {
  const params = new URLSearchParams(location.search);
  const sites = picked.map(function (site) { return site.domain; }).filter(function (domain) { return !fixed || domain !== picked[0].domain; });
  if (sites.length) params.set('sites', sites.join(','));
  else params.delete('sites');
  const query = params.toString().replace(/%2C/g, ',');
  history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
}

function clearResults() {
  picked = [];
  results.classList.add('d-none');
  tableWrap.replaceChildren();
  writeAddress();
}

async function compare(moveFocus) {
  window.sgFieldErrors.clear(form);
  const filled = fields().filter(function (input) { return input.value.trim(); });
  if (!filled.length && !fixed) { clearResults(); return; }
  busy(true);
  let data;
  try { data = await loadData(); } catch (error) {
    console.error(error);
    busy(false);
    window.sgActions.say('compare.scores.failed');
    return;
  }
  busy(false);
  const errors = {};
  const sites = [];
  const own = fixed ? resolve(data, fixed) : null;
  if (own) sites.push(own);
  for (const input of filled) {
    const site = resolve(data, input.value);
    if (!site) errors[input.id] = { key: 'compare.site.invalid', vars: { domain: input.value.trim() } };
    else {
      input.value = site.domain;
      if (!sites.includes(site)) sites.push(site);
    }
  }
  if (Object.keys(errors).length) { window.sgFieldErrors.show(form, errors); return; }
  if (!sites.length) { clearResults(); return; }
  picked = sites;
  render();
  writeAddress();
  if (moveFocus) heading.focus();
}

form.addEventListener('submit', function (event) {
  event.preventDefault();
  if (typeof gtag === 'function') gtag('event', 'tool_run', { tool: 'compare' });
  compare(true);
});
form.addEventListener('reset', function () {
  list.replaceChildren();
  window.sgFieldErrors.clear(form);
  // With a fixed site, Reset goes back to that site on its own.
  if (fixed) setTimeout(function () { refresh(); compare(false); });
  else {
    clearResults();
    setTimeout(refresh);
  }
});

// A shared link: fill the fields and show the table. With a fixed site, show
// that site even with no ?sites=, but only when the form is on screen (the
// domain pages hide the views they are not showing).
(function () {
  const sites = (new URLSearchParams(location.search).get('sites') || '')
    .split(',').map(function (site) { return site.trim(); }).filter(Boolean).slice(0, maxFields);
  if (fixed) {
    if (form.closest('.d-none')) return;
    if (!sites.length) { compare(false); return; }
  }
  if (!sites.length) return;
  first.value = sites[0];
  sites.slice(1).forEach(addField);
  refresh();
  compare(false);
})();
