// The Tasklist view of a domain (?attr=tasklist), laid out like the Tasklist page
// on my.scangov.com: All plus one tab per indicator, and a table of the failing
// standards. The rows are in the page; a tab shows its indicator's rows, the WCAG
// column on Accessibility only, and the empty message when there are none.
(function () {
  const view = document.getElementById('details-tasklist');
  const table = document.getElementById('tasklist-table');
  if (!view || !table) return;
  const tabs = Array.from(view.querySelectorAll('.js-task-tab'));
  const rows = Array.from(table.tBodies[0].rows);
  const wrap = document.getElementById('tasklist-table-wrap');

  function show(topic) {
    tabs.forEach(function (tab) {
      const on = tab.dataset.topicKey === topic;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    let shown = 0;
    rows.forEach(function (row) {
      const on = topic === 'all' || row.dataset.topic === topic;
      row.classList.toggle('d-none', !on);
      if (on) shown++;
    });
    const wcag = topic === 'accessibility';
    table.querySelector('[data-task-wcag]').classList.toggle('d-none', !wcag);
    rows.forEach(function (row) { row.lastElementChild.classList.toggle('d-none', !wcag); });
    wrap.classList.toggle('d-none', shown === 0);
    view.querySelectorAll('[data-task-empty]').forEach(function (el) {
      el.classList.toggle('d-none', shown !== 0 || el.dataset.taskEmpty !== topic);
    });
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      show(tab.dataset.topicKey);
    });
  });
  show('all');
})();
