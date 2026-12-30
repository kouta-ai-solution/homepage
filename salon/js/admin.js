/* 簡易管理画面：予約一覧と絞り込み（閲覧のみ） */
(function () {
  'use strict';

  const { store, ui: { el, statusLabel } } = LUEUR;
  const $ = (id) => document.getElementById(id);
  const dateFilter = $('filter-date');
  const statusFilter = $('filter-status');

  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  // スマートフォンでは CSS で表をカード表示にするため、表の役割を明示しておく
  function row(r) {
    const cell = (label, content) => el('td', { role: 'cell', 'data-label': label }, content);
    return el('tr', { role: 'row', class: r.status === 'cancelled' ? 'is-cancelled' : null },
      cell('予約日', store.formatDate(r.date)),
      cell('時間', `${r.startTime}〜${r.endTime}`),
      cell('お名前', r.customerName),
      cell('メニュー', r.menuName),
      cell('担当', r.assignedStaffName),
      cell('状態', el('span', { class: `badge badge--${r.status}` }, statusLabel(r.status))),
      cell('予約番号', el('span', { class: 'code' }, r.id)));
  }

  function render() {
    let all = [];
    let problem = '';
    try { all = store.load(); } catch (error) { problem = error.message; }

    const list = all
      .filter((r) => (!dateFilter.value || r.date === dateFilter.value) &&
        (!statusFilter.value || r.status === statusFilter.value))
      .sort((a, b) => compare(a.date, b.date) || compare(a.startTime, b.startTime) || compare(a.id, b.id));

    $('admin-error').textContent = problem;
    $('admin-error').hidden = !problem;
    $('admin-rows').replaceChildren(...list.map(row));
    $('admin-table').hidden = list.length === 0;
    $('admin-empty').hidden = list.length !== 0 || Boolean(problem);
    $('admin-count').textContent = problem ? '' : `${list.length}件を表示（全${all.length}件）`;
  }

  dateFilter.addEventListener('change', render);
  statusFilter.addEventListener('change', render);
  $('filter-clear').addEventListener('click', () => {
    dateFilter.value = '';
    statusFilter.value = '';
    render();
  });
  window.addEventListener('storage', (e) => { if (e.key === store.KEY || e.key === null) render(); });
  window.addEventListener('pageshow', render);
})();
