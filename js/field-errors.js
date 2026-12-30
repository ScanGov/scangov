// Field errors and the error summary for any form. See the messages skill in
// ScanGov/skills. Needs public/js/messages.js on the page, loaded first.
//
//   sgFieldErrors.show(form, { urls: 'urls.entry.empty', email: { key: 'x', vars: {} } })
//   sgFieldErrors.clear(form)
//
// Each key is a field's name (or id). show() clears old errors, then for each
// field: sets aria-invalid and is-invalid, puts the words under the field, and
// links them with aria-describedby. With one error, focus goes to that field.
// With two or more, a summary at the top of the form lists each one, links to
// its field, and takes focus. Typing in a field clears its error.
(function () {
  if (window.sgFieldErrors) return;
  const MARK = 'data-sg-field-error';

  function field(form, name) {
    return form.querySelector('[name="' + CSS.escape(name) + '"]') || form.querySelector('#' + CSS.escape(name));
  }
  function labelText(form, input) {
    const label = input.id ? form.querySelector('label[for="' + CSS.escape(input.id) + '"]') : input.closest('label');
    return label ? label.textContent.replace(/\s+/g, ' ').trim() : (input.getAttribute('aria-label') || input.name);
  }
  // The words, as nodes, so domains and emails stay in <code> and no value is
  // read as HTML.
  function words(spec) {
    const key = typeof spec === 'string' ? spec : spec.key;
    const vars = typeof spec === 'string' ? {} : spec.vars;
    const known = window.sgMessages.catalog.entries[key] ? key : 'form.field.invalid';
    if (known !== key) console.warn('sgFieldErrors: no catalog entry for "' + key + '"');
    const msg = window.sgMessages.get(known, vars);
    const holder = window.sgMessages.render(known, vars);
    // render() builds icon, space, words. Keep the words only.
    holder.removeChild(holder.firstChild);
    holder.removeChild(holder.firstChild);
    return { severity: msg.severity, text: msg.text, nodes: holder.childNodes };
  }
  // Errors sit after an input group, so the group's rounded corners stay.
  function anchor(input) {
    return input.closest('.input-group') || input;
  }

  function clearField(input) {
    input.removeAttribute('aria-invalid');
    input.classList.remove('is-invalid');
    const id = input.dataset.sgErrorId;
    if (!id) return;
    const note = document.getElementById(id);
    if (note) note.remove();
    const rest = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (ref) { return ref && ref !== id; });
    if (rest.length) input.setAttribute('aria-describedby', rest.join(' '));
    else input.removeAttribute('aria-describedby');
    delete input.dataset.sgErrorId;
  }
  function clear(form) {
    form.querySelectorAll('[data-sg-error-id]').forEach(clearField);
    form.querySelectorAll('[' + MARK + ']').forEach(function (el) { el.remove(); });
  }

  function show(form, errors) {
    if (!window.sgMessages) { console.warn('sgFieldErrors needs public/js/messages.js'); return; }
    clear(form);
    const shown = [];
    Object.keys(errors || {}).forEach(function (name) {
      const input = field(form, name);
      if (!input) { console.warn('sgFieldErrors: no field "' + name + '"'); return; }
      const w = words(errors[name]);
      if (!input.id) input.id = 'sg-field-' + name;
      const id = input.id + '-error';
      const note = document.createElement('div');
      note.id = id;
      note.setAttribute(MARK, '');
      // A warning (such as pages already on the list) is not an error: it gets
      // the warning color, and the field is not marked invalid.
      const warning = w.severity === 'warning';
      note.className = warning ? 'form-text text-warning-emphasis' : 'invalid-feedback d-block';
      note.append.apply(note, Array.from(w.nodes));
      anchor(input).insertAdjacentElement('afterend', note);
      if (!warning) {
        input.setAttribute('aria-invalid', 'true');
        input.classList.add('is-invalid');
      }
      input.dataset.sgErrorId = id;
      input.setAttribute('aria-describedby', ((input.getAttribute('aria-describedby') || '') + ' ' + id).trim());
      shown.push({ input: input, text: w.text, label: labelText(form, input) });
    });
    if (!shown.length) return;
    if (shown.length === 1) { shown[0].input.focus(); return; }
    const summary = window.sgMessages.render('form.fields.invalid', { count: shown.length });
    summary.setAttribute(MARK, '');
    const list = document.createElement('ul');
    list.className = 'mb-0 mt-2';
    shown.forEach(function (item) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + item.input.id;
      link.className = 'alert-link';
      link.textContent = item.label;
      link.addEventListener('click', function (event) { event.preventDefault(); item.input.focus(); });
      li.append(link, document.createTextNode(': ' + item.text));
      list.appendChild(li);
    });
    summary.appendChild(list);
    form.insertBefore(summary, form.firstChild);
    summary.focus();
  }

  // Typing in a field clears its error; the summary goes when none are left.
  document.addEventListener('input', function (event) {
    const input = event.target;
    if (!input.dataset || !input.dataset.sgErrorId) return;
    const form = input.form;
    clearField(input);
    if (form && !form.querySelector('[data-sg-error-id]')) form.querySelectorAll('.alert[' + MARK + ']').forEach(function (el) { el.remove(); });
  });

  window.sgFieldErrors = { show: show, clear: clear };
})();
