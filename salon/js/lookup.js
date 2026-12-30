/* 予約照会・キャンセル */
(function () {
  'use strict';

  const { store, ui: { fillList, yen, statusLabel } } = LUEUR;
  const $ = (id) => document.getElementById(id);
  const form = $('lookup-form');
  let current = null; // 照会に成功した { id, phone }

  function setError(name, message) {
    const box = $(`${name}-error`);
    box.textContent = message;
    box.hidden = !message;
    if (name === 'lookup') return;
    if (message) form.elements[name].setAttribute('aria-invalid', 'true');
    else form.elements[name].removeAttribute('aria-invalid');
  }

  function askCancel(open) {
    $('cancel-ask').hidden = !open;
    $('cancel-open').hidden = open;
  }

  function render(r) {
    $('result-status').textContent = statusLabel(r.status);
    $('result-status').className = `badge badge--${r.status}`;
    fillList($('result-list'), [
      ['予約番号', r.id],
      ['日時', `${store.formatDate(r.date)} ${r.startTime}〜${r.endTime}`],
      ['メニュー', r.menuName],
      ['担当スタッフ', r.assignedStaffName],
      ['料金（税込）', yen(r.priceYen)],
      ['お名前', r.customerName]
    ]);
    setError('lookup', '');
    $('cancel-done').hidden = true;
    askCancel(false);
    if (r.status === 'cancelled') $('cancel-open').hidden = true;
    $('result').hidden = false;
  }

  function showFailure(error) {
    $('result').hidden = true;
    current = null;
    setError('lookup', error.message);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = form.elements.id.value;
    const phone = form.elements.phone.value;
    $('result').hidden = true;
    current = null;
    setError('lookup', '');
    setError('id', id.trim() ? '' : '予約番号を入力してください。');
    setError('phone', phone.trim() ? '' : '電話番号を入力してください。');
    if (!id.trim() || !phone.trim()) {
      form.elements[id.trim() ? 'phone' : 'id'].focus();
      return;
    }
    try {
      render(store.find(id, phone));
      current = { id, phone };
      $('result-title').focus();
    } catch (error) {
      showFailure(error);
    }
  });

  $('cancel-open').addEventListener('click', () => {
    askCancel(true);
    $('cancel-question').focus();
  });
  $('cancel-close').addEventListener('click', () => {
    askCancel(false);
    $('cancel-open').focus();
  });
  $('cancel-confirm').addEventListener('click', () => {
    if (!current) return;
    try {
      render(store.cancel(current.id, current.phone));
      $('cancel-done').hidden = false;
      $('cancel-done').focus();
    } catch (error) {
      if (error.code === 'unsaved') {
        setError('lookup', 'キャンセルを保存できませんでした。ブラウザの保存設定をご確認ください。');
      } else {
        showFailure(error);
      }
    }
  });

  form.elements.id.value = new URLSearchParams(location.search).get('id') || '';
  try {
    store.load();
  } catch (error) {
    setError('lookup', error.message);
    $('lookup-submit').disabled = true;
  }
})();
