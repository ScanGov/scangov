// Built by scripts/build-messages.js from _data/messages.json. Do not edit:
// change the catalog or scripts/messages-runtime.js in ScanGov/components, then rebuild.
// window.sgMessages:
//   get(key, vars)            the entry with its words filled in
//   text(key, vars)           the filled-in text alone, for a live region or toast
//   render(key, vars, opts)   an alert element for page, state, empty, progress or summary
//   scanState(opts)           the box for a scan state whose words come from status.json
//   confirm({ key, vars })    a <dialog>; resolves true only when the action button is picked
//   icon(name)                an aria-hidden icon (an SVG sprite when the page has one)
//
// Values are always set as text, never as HTML. Domains and emails go in <code>.
(function () {
  if (window.sgMessages) return;
  const catalog = {"severities":{"success":{"alert":"alert-success","toast":"text-bg-success","icon":"fa-circle-check"},"info":{"alert":"alert-info","toast":"text-bg-info","icon":"fa-circle-info"},"warning":{"alert":"alert-warning","toast":"text-bg-warning","icon":"fa-triangle-exclamation"},"danger":{"alert":"alert-danger","toast":"text-bg-danger","icon":"fa-circle-xmark"}},"scanStates":{"tones":{"success":"alert-success","info":"alert-info","warning":"alert-warning","danger":"alert-danger","secondary":"alert-secondary"},"kinds":{"active":{"tone":"success","icon":"fa-circle-check"},"scanned":{"tone":"success","icon":"fa-circle-check"},"redirect":{"tone":"warning","icon":"fa-diamond-turn-right"},"redirected":{"tone":"warning","icon":"fa-diamond-turn-right"},"inaccessible":{"tone":"danger","icon":"fa-circle-xmark"},"failed":{"tone":"danger","icon":"fa-circle-xmark"},"warning":{"tone":"warning","icon":"fa-triangle-exclamation"},"partial":{"tone":"danger","icon":"fa-triangle-exclamation"},"scanning":{"tone":"info","icon":"fa-compact-disc fa-spin"},"pending":{"tone":"secondary","icon":"fa-clock"},"none":{"tone":"secondary","icon":"fa-circle-question"},"unknown":{"tone":"secondary","icon":"fa-circle-question"}}},"entries":{"general.action.failed":{"type":"toast","severity":"danger","text":"We couldn't finish that. Try again."},"copy.link.done":{"type":"instant","severity":"success","text":"Link copied"},"copy.link.failed":{"type":"toast","severity":"danger","text":"We couldn't copy the link. Copy it from the address bar."},"copy.text.done":{"type":"instant","severity":"success","text":"Copied"},"copy.text.failed":{"type":"toast","severity":"danger","text":"We couldn't copy the text. Select it and copy it yourself."},"copy.format.done":{"type":"instant","severity":"success","text":"{format} copied"},"copy.format.failed":{"type":"toast","severity":"danger","text":"We couldn't copy the {format}. Select it and copy it yourself."},"download.file.done":{"type":"instant","severity":"success","text":"Downloaded {file}"},"download.file.failed":{"type":"toast","severity":"danger","text":"We couldn't download the file. Try again."},"scan.rescan.done":{"type":"toast","severity":"success","text":"Scan started."},"scan.rescan.failed":{"type":"toast","severity":"danger","text":"We couldn't start the scan. Try again in a few minutes."},"scan.start.busy":{"type":"progress","severity":"info","text":"Starting your scan..."},"scan.site.busy":{"type":"progress","severity":"info","text":"Scanning your site..."},"scan.page.busy":{"type":"progress","severity":"info","text":"Scanning this page..."},"scan.newSite.done":{"type":"page","severity":"success","text":"Scan done.","action":{"label":"See your dashboard","href":"/profile/{slug}/overview"}},"scan.newSite.notice":{"type":"page","severity":"info","text":"Your scan is taking longer than usual. It keeps running, and its status page shows how it's going.","action":{"label":"Check scan status","href":"/profile/{slug}/status"}},"scan.page.done":{"type":"page","severity":"success","text":"Scan done. Reload the page to see new results."},"scan.stop.done":{"type":"page","severity":"success","text":"Scan stopped."},"scan.reach.failed":{"type":"page","severity":"danger","text":"We couldn't reach {domain}. The site may be down, or the address may have a typo."},"scan.pages.busy":{"type":"progress","severity":"info","text":"{count} of {total} pages scanned."},"scan.find.busy":{"type":"progress","severity":"info","text":"Finding pages to scan..."},"scan.site.done":{"type":"toast","severity":"success","text":"Scan done. Reload the page to see new results."},"scan.site.failed":{"type":"state","severity":"danger","text":"We couldn't scan {domain}.","action":{"label":"Learn how to fix this","href":"/profile/{slug}/status"}},"scan.stop.failed":{"type":"toast","severity":"danger","text":"We couldn't stop the scan. Try again."},"scan.newSite.failed":{"type":"page","severity":"danger","text":"We couldn't scan {domain}.","action":{"label":"Learn how to fix this","href":"/profile/{slug}/status"}},"scan.redirect.notice":{"type":"page","severity":"warning","text":"{domain} sends people to another address. We grade the address people land on, so scan that one instead."},"scan.discovery.notice":{"type":"state","severity":"warning","text":"We only found the home page of {domain}. It has no sitemap and no links to its other pages.","action":{"label":"Add pages to scan","href":"/profile/{slug}/urlset"}},"scanner.reach.failed":{"type":"page","severity":"danger","text":"We couldn't reach our scanner. Try again in a minute."},"goodBot.check.failed":{"type":"page","severity":"danger","text":"We couldn't finish the check. Try again in a minute."},"goodBot.check.busy":{"type":"progress","severity":"info","text":"Checking whether {domain} lets ScanGovBot in. This can take up to a minute."},"goodBot.check.notice":{"type":"page","severity":"warning","text":"Checking {domain} is taking too long. That doesn't mean it blocks us. Try again in a minute."},"goodBot.scan.done":{"type":"page","severity":"success","text":"We can scan {domain}. Every request we made got the page, and robots.txt lets ScanGovBot in."},"goodBot.refusals.notice":{"type":"page","severity":"warning","text":"We can scan {domain} today, but it turns away some of our requests. Scans of sites like this can break at times."},"goodBot.load.failed":{"type":"page","severity":"danger","text":"We couldn't finish checking {domain}. Its page didn't load, but it doesn't look like a bot block."},"goodBot.scan.failed":{"type":"page","severity":"danger","text":"We can't scan {domain}. The site keeps our scanner out."},"readability.page.failed":{"type":"page","severity":"danger","text":"We couldn't read this page. The site may block tools like ours. Try a different page."},"readability.address.invalid":{"type":"field","severity":"danger","text":"Enter a public web address. We can't scan sites that only run on your computer."},"compare.site.invalid":{"type":"field","severity":"danger","text":"We don't have scores for {domain}. Check the web address, such as example.gov."},"compare.scores.failed":{"type":"toast","severity":"danger","text":"We couldn't load the scores. Try again."},"settings.save.done":{"type":"instant","severity":"success","text":"Settings saved"},"settings.readingLevel.failed":{"type":"toast","severity":"danger","text":"We couldn't save the reading level. Try again."},"settings.wcagTarget.failed":{"type":"toast","severity":"danger","text":"We couldn't save the accessibility target. Try again."},"settings.siteType.failed":{"type":"toast","severity":"danger","text":"We couldn't save the site type. Try again."},"invite.email.invalid":{"type":"field","severity":"danger","text":"Enter an email address, like name@agency.gov."},"site.remove.confirm":{"type":"confirm","severity":"danger","title":"Remove {domain}?","text":"It will no longer show on your dashboard or in filters.","action":{"label":"Remove site"}},"sso.save.confirm":{"type":"confirm","severity":"warning","title":"Save these sign-in settings?","text":"Your team will sign in through Okta with them. If one is wrong, they can't sign in until you fix it.","action":{"label":"Save sign-in settings"}},"urls.remove.confirm":{"type":"confirm","severity":"danger","title":"Remove {count} pages from your list?","text":"We'll stop scanning them.","action":{"label":"Remove pages"},"one":{"title":"Remove 1 page from your list?","text":"We'll stop scanning it.","action":{"label":"Remove page"}}},"urls.sync.confirm":{"type":"confirm","severity":"warning","title":"Match your page list to your sitemap?","text":"We'll scan pages in your sitemap, stop scanning pages that aren't, and add new ones.","action":{"label":"Update page list"}},"urls.entry.empty":{"type":"field","severity":"danger","text":"Enter at least one page address."},"urls.entry.invalid":{"type":"field","severity":"danger","text":"These addresses don't work: {list}. Check them for typos.","one":{"text":"This address doesn't work: {list}. Check it for typos."}},"urls.entry.notice":{"type":"field","severity":"warning","text":"These pages are already on your list: {list}.","one":{"text":"This page is already on your list: {list}."}},"urls.pick.empty":{"type":"field","severity":"danger","text":"Pick at least one page to add."},"urls.add.done":{"type":"toast","severity":"success","text":"We added {count} pages to your list.","one":{"text":"We added 1 page to your list."}},"urls.add.failed":{"type":"toast","severity":"danger","text":"We couldn't load {count} pages, so they're not on your list: {list}. Check the addresses and try again.","one":{"text":"We couldn't load 1 page, so it's not on your list: {list}. Check the address and try again."}},"urls.remove.done":{"type":"toast","severity":"success","text":"We removed {count} pages from your list.","one":{"text":"We removed 1 page from your list."}},"urls.update.failed":{"type":"toast","severity":"danger","text":"We couldn't update your page list. Try again."},"links.dismiss.failed":{"type":"toast","severity":"danger","text":"We couldn't dismiss this link. Try again."},"links.restore.failed":{"type":"toast","severity":"danger","text":"We couldn't restore this link. Try again."},"links.dismissOwn.invalid":{"type":"field","severity":"warning","text":"You can't dismiss links to your own site."},"links.dismiss.notice":{"type":"field","severity":"warning","text":"That link or domain is already dismissed."},"links.entry.invalid":{"type":"field","severity":"danger","text":"Enter a domain, like example.com, or a full web address."},"links.suggested.failed":{"type":"toast","severity":"danger","text":"We couldn't restore the suggested domains. Try again."},"links.recheck.failed":{"type":"toast","severity":"danger","text":"We couldn't rescan this link. Try again in a few minutes."},"links.recheck.notice":{"type":"toast","severity":"info","text":"The rescan is taking a while. Reload the page in a minute to see the result."},"issues.list.empty":{"type":"empty","severity":"success","text":"No {topic} issues found."},"issues.all.empty":{"type":"empty","severity":"success","text":"No issues found."},"sitewide.check.done":{"type":"state","severity":"success","text":"Your site passes the {topic} check."},"sitewide.check.failed":{"type":"state","severity":"danger","text":"Your site doesn't pass the {topic} check.","action":{"label":"Learn how to fix this","href":"/docs/standards/{slug}"}},"search.results.empty":{"type":"empty","severity":"info","text":"No pages match \"{term}\". Try other words.","action":{"label":"Browse the site index","href":"/site-index"}},"form.fields.invalid":{"type":"summary","severity":"danger","text":"Fix {count} problems to continue.","one":{"text":"Fix 1 problem to continue."}},"form.restore.notice":{"type":"page","severity":"info","text":"You were signed out, so we kept what you entered. Check it, then send it again."},"form.field.invalid":{"type":"field","severity":"danger","text":"Check this field."}}};
  const FALLBACK = 'general.action.failed';
  const CODE = ['domain', 'email'];

  // The words for a key, with the "one" variant when count is 1.
  function get(key, vars) {
    vars = vars || {};
    let entry = catalog.entries[key];
    if (!entry) {
      console.warn('sgMessages: no catalog entry for "' + key + '"');
      entry = catalog.entries[FALLBACK];
      key = FALLBACK;
    }
    const merged = Object.assign({}, entry, Number(vars.count) === 1 && entry.one ? entry.one : {});
    const action = merged.action ? Object.assign({}, merged.action) : null;
    if (action && action.href) action.href = fill(action.href, vars);
    return {
      key: key,
      type: merged.type,
      severity: merged.severity,
      title: merged.title ? fill(merged.title, vars) : '',
      text: fill(merged.text, vars),
      action: action,
      raw: merged
    };
  }
  function fill(words, vars) {
    return String(words).replace(/\{(\w+)\}/g, function (match, name) {
      return vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match;
    });
  }
  function text(key, vars) { return get(key, vars).text; }

  // Text nodes, with domain and email values in <code>.
  function nodes(words, vars) {
    const out = document.createDocumentFragment();
    String(words).split(/(\{\w+\})/).forEach(function (part) {
      const name = /^\{(\w+)\}$/.test(part) ? part.slice(1, -1) : null;
      if (name && vars && vars[name] !== undefined && vars[name] !== null) {
        if (CODE.indexOf(name) !== -1) {
          const code = document.createElement('code');
          code.textContent = String(vars[name]);
          out.appendChild(code);
        } else out.appendChild(document.createTextNode(String(vars[name])));
      } else if (part) out.appendChild(document.createTextNode(part));
    });
    return out;
  }

  function icon(name) {
    // scangov-com and others swap <i> icons for an SVG sprite at build time.
    // Use the sprite when the page has it, so the icon shows there too.
    if (document.getElementById('fas-' + name)) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'fa-solid ' + name);
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#fas-' + name);
      svg.appendChild(use);
      return svg;
    }
    const i = document.createElement('i');
    i.className = 'fa-solid ' + name;
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  // An alert element. opts.className adds classes (such as "mt-3"), opts.id
  // sets its id, opts.live gives an empty message role="status" (use it when
  // the message appears after a search or a filter, not on page load).
  // The caller puts it on the page; render() does not move focus.
  function render(key, vars, opts) {
    opts = opts || {};
    const msg = get(key, vars);
    const severity = catalog.severities[msg.severity] || catalog.severities.info;
    const el = document.createElement('div');
    el.className = 'alert ' + severity.alert + (opts.className ? ' ' + opts.className : '');
    if (opts.id) el.id = opts.id;
    const role = roleFor(msg, opts);
    if (role) el.setAttribute('role', role);
    if (msg.type === 'summary' || (msg.type === 'page' && msg.severity === 'danger')) el.tabIndex = -1;
    if (msg.type === 'progress') el.setAttribute('aria-busy', 'true');
    el.appendChild(msg.type === 'progress' ? icon('fa-compact-disc') : icon(severity.icon));
    if (msg.type === 'progress') el.lastChild.classList.add('fa-spin');
    el.appendChild(document.createTextNode(' '));
    el.appendChild(nodes(msg.raw.text, vars));
    if (msg.action && msg.action.href) {
      el.appendChild(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = msg.action.href;
      link.className = 'alert-link';
      link.textContent = msg.action.label;
      el.appendChild(link);
      el.appendChild(document.createTextNode('.'));
    }
    return el;
  }
  function roleFor(msg, opts) {
    if (msg.type === 'state') return null;
    if (msg.type === 'empty') return opts.live ? 'status' : null;
    if (msg.type === 'summary') return 'alert';
    if (msg.type === 'page') return msg.severity === 'danger' ? 'alert' : 'status';
    return 'status';
  }

  // A scan state message, whose words come from status.json: the box and icon
  // from catalog.scanStates. Matches _includes/scan-state.html. It is page
  // content: no live role, no focus. opts.kind is a status.json type or a scan
  // state kind; opts.tone picks another color; opts.heading (text or a Node)
  // goes in an h2 after the icon, with opts.headingClass; opts.body is a Node.
  // Links get alert-link, except buttons.
  function scanState(opts) {
    opts = opts || {};
    const states = catalog.scanStates;
    const def = states.kinds[opts.kind] || states.kinds.unknown;
    const el = document.createElement('div');
    el.className = 'alert ' + (states.tones[opts.tone] || states.tones[def.tone]) + (opts.className ? ' ' + opts.className : '');
    if (opts.id) el.id = opts.id;
    if (opts.kind) el.dataset.kind = opts.kind;
    const iconEl = icon(def.icon.split(' ')[0]);
    def.icon.split(' ').slice(1).forEach(function (c) { iconEl.classList.add(c); });
    const place = function (into, part) {
      if (part === undefined || part === null || part === '') return;
      into.appendChild(typeof part === 'string' ? document.createTextNode(part) : part);
    };
    if (opts.heading) {
      const h2 = document.createElement('h2');
      if (opts.headingClass) h2.className = opts.headingClass;
      h2.append(iconEl, ' ');
      place(h2, opts.heading);
      el.appendChild(h2);
    } else {
      el.append(iconEl, ' ');
    }
    place(el, opts.body);
    el.querySelectorAll('a:not(.alert-link):not(.btn)').forEach(function (a) { a.classList.add('alert-link'); });
    return el;
  }

  // A confirm step on a native <dialog>. Cancel has focus first, so Enter does
  // not remove anything by accident. Escape, Cancel and the backdrop all cancel.
  // Focus goes back to the button that opened it.
  function confirm(options) {
    const msg = get(options.key, options.vars);
    const vars = options.vars || {};
    const back = document.activeElement;
    const id = 'sg-confirm-' + Date.now();
    const dialog = document.createElement('dialog');
    dialog.className = 'popoverstyling';
    dialog.setAttribute('aria-labelledby', id + '-title');
    dialog.setAttribute('aria-describedby', id + '-text');
    const content = document.createElement('div');
    content.className = 'modal-content';
    const body = document.createElement('div');
    body.className = 'modal-body';
    const title = document.createElement('h2');
    title.className = 'modal-title h4';
    title.id = id + '-title';
    title.appendChild(nodes(msg.raw.title, vars));
    const line = document.createElement('p');
    line.id = id + '-text';
    line.className = 'mb-0';
    line.appendChild(nodes(msg.raw.text, vars));
    body.append(title, line);
    const footer = document.createElement('div');
    footer.className = 'modal-footer d-flex gap-2';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn ' + (msg.severity === 'danger' ? 'btn-danger' : 'btn-primary');
    ok.textContent = msg.action ? msg.action.label : 'Continue';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-outline-primary';
    cancel.textContent = 'Cancel';
    cancel.autofocus = true;
    footer.append(ok, cancel);
    content.append(body, footer);
    dialog.appendChild(content);
    document.body.appendChild(dialog);
    return new Promise(function (resolve) {
      let picked = false;
      ok.addEventListener('click', function () { picked = true; dialog.close(); });
      cancel.addEventListener('click', function () { dialog.close(); });
      dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('close', function () {
        dialog.remove();
        if (back && typeof back.focus === 'function') back.focus();
        resolve(picked);
      });
      dialog.showModal();
      cancel.focus();
    });
  }

  // A dialog from _includes/confirm-dialog.html (a server-rendered confirm whose
  // action button submits a form): [data-confirm-open="dialog-id"] opens it, and
  // [data-confirm-close] inside it closes it. Focus goes back to the opener.
  document.addEventListener('click', function (event) {
    const opener = event.target.closest('[data-confirm-open]');
    if (opener) {
      const dialog = document.getElementById(opener.dataset.confirmOpen);
      if (!dialog || typeof dialog.showModal !== 'function') return;
      dialog.sgOpener = opener;
      dialog.showModal();
      const first = dialog.querySelector('[data-confirm-close]');
      if (first) first.focus();
      return;
    }
    const closer = event.target.closest('[data-confirm-close]');
    if (closer) {
      const dialog = closer.closest('dialog');
      if (dialog) dialog.close();
      return;
    }
    if (event.target.matches && event.target.matches('dialog[data-confirm]')) event.target.close();
  });
  document.addEventListener('close', function (event) {
    const dialog = event.target;
    if (dialog.matches && dialog.matches('dialog[data-confirm]') && dialog.sgOpener) dialog.sgOpener.focus();
  }, true);

  window.sgMessages = { get: get, text: text, render: render, scanState: scanState, confirm: confirm, icon: icon, catalog: catalog };
})();
