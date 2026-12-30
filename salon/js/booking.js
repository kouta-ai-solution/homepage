/* 予約画面：ステップの切り替え、入力検証、予約確定 */
(function () {
  'use strict';

  const { data, store, ui: { el, yen, fillList } } = LUEUR;
  const $ = (id) => document.getElementById(id);

  const CONFIRM = 5;
  const DONE = 6;
  const form = $('booking-form');
  const panels = [...document.querySelectorAll('[data-step]')];
  const stepButtons = [...document.querySelectorAll('.stepper button')];
  const nextButton = $('next');
  const backButton = $('back');

  const draft = { menuId: '', staffId: '', date: '', time: '' };
  let step = 1;
  let shownAt = 0;
  let submitting = false;
  let stopped = false;

  const currentMenu = () => data.menus.find((m) => m.id === draft.menuId);
  const endTime = () => store.toTime(store.toMinutes(draft.time) + currentMenu().minutes);
  const staffWish = () => {
    const s = data.staff.find((x) => x.id === draft.staffId);
    return s ? s.name : '指名なし（確定時に担当を割り当て）';
  };

  /* ---- 保存データを扱えないときは操作を止める ---- */

  function stop(error) {
    stopped = true;
    $('fatal').textContent = error.message;
    $('fatal').hidden = false;
    nextButton.disabled = true;
  }

  function loadOrStop() {
    try { return store.load(); } catch (error) { stop(error); return null; }
  }

  /* ---- ステップ1・2：カード型ラジオボタン ---- */

  function choice(name, value, checked, title, description, meta) {
    return el('label', { class: 'choice' },
      el('input', { type: 'radio', name, value, checked }),
      el('span', { class: 'choice__body' },
        el('span', { class: 'choice__title' }, title),
        el('span', { class: 'choice__desc' }, description),
        meta));
  }

  function renderChoices() {
    const requested = new URLSearchParams(location.search).get('menu');
    if (data.menus.some((m) => m.id === requested)) draft.menuId = requested;

    $('menu-choices').append(...data.menus.map((m) =>
      choice('menu', m.id, m.id === draft.menuId, m.name, m.description,
        el('span', { class: 'choice__meta' }, el('span', {}, `${m.minutes}分`), el('strong', {}, yen(m.price))))));

    $('staff-choices').append(
      choice('staff', '', true, '指名なし', '選択した時間に空いているスタッフを自動で割り当てます。'),
      ...data.staff.map((s) => choice('staff', s.id, false, s.name, s.bio)));

    $('menu-choices').addEventListener('change', (e) => {
      draft.menuId = e.target.value;
      draft.time = '';
      setError('menu', '');
      renderSummary();
    });
    $('staff-choices').addEventListener('change', (e) => {
      draft.staffId = e.target.value;
      draft.time = '';
      renderSummary();
    });
  }

  /* ---- ステップ3：日付・時間 ---- */

  function renderDates(list) {
    const { min, max } = store.bookingRange();
    $('date').min = min;
    $('date').max = max;
    const chips = [];
    for (let date = min; date <= max; date = store.addDays(date, 1)) {
      const closed = store.dateStatus(date) === 'closed';
      const full = !closed && !store.getSlots(list, { ...draft, date }).some((s) => s.available);
      const [, m, d] = date.split('-').map(Number);
      const note = closed ? '定休' : full ? '満席' : '';
      chips.push(el('label', { class: 'day' },
        el('input', {
          type: 'radio', name: 'day', value: date, disabled: closed,
          'aria-label': `${m}月${d}日 ${store.weekdayName(date)}曜日 ${note}`.trim()
        }),
        el('span', { class: 'day__body', 'aria-hidden': 'true' },
          el('span', { class: 'day__week' }, store.weekdayName(date)),
          el('span', { class: 'day__num' }, d === 1 || date === min ? `${m}/${d}` : String(d)),
          el('span', { class: 'day__note' }, note))));
    }
    $('days').replaceChildren(...chips);
  }

  function syncDays() {
    const strip = $('days');
    strip.querySelectorAll('input').forEach((input) => {
      input.checked = input.value === draft.date;
      if (input.checked) {
        const chip = input.parentElement;
        strip.scrollLeft = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
      }
    });
  }

  function selectDate(date) {
    draft.date = date;
    draft.time = '';
    $('date').value = date;
    syncDays();
    setError('time', '');
    const list = loadOrStop();
    if (list) renderSlots(list);
    renderSummary();
  }

  function renderSlots(list) {
    const status = store.dateStatus(draft.date);
    let message;
    let slots = [];
    if (!draft.date) {
      message = '日付を選ぶと、予約できる時間が表示されます。';
    } else if (status === 'closed') {
      message = `${store.weekdayName(draft.date)}曜日は定休日です。別の日付をお選びください。`;
    } else if (status === 'range') {
      const { min, max } = store.bookingRange();
      message = `${store.formatDate(min)}から${store.formatDate(max)}までの日付をお選びください。`;
    } else {
      slots = store.getSlots(list, draft);
      message = slots.some((s) => s.available)
        ? `${store.formatDate(draft.date)}の開始時間をお選びください。`
        : 'この日に選択できる時間はありません。別の日付をお選びください。';
    }
    $('slot-message').textContent = message;
    $('slots').replaceChildren(...slots.map(({ time, available }) =>
      el('button', { type: 'button', class: 'slot', disabled: !available, 'data-time': time },
        el('span', { class: 'slot__time' }, time),
        el('span', { class: 'slot__state' }))));
    markSlots();
  }

  function markSlots() {
    $('slots').querySelectorAll('.slot').forEach((button) => {
      const selected = button.dataset.time === draft.time;
      if (!button.disabled) button.setAttribute('aria-pressed', String(selected));
      button.querySelector('.slot__state').textContent = button.disabled ? '予約不可' : selected ? '✓ 選択中' : '空き';
    });
  }

  function refreshDateStep() {
    const list = loadOrStop();
    if (!list) return;
    if (draft.time && !store.getSlots(list, draft).some((s) => s.time === draft.time && s.available)) {
      draft.time = '';
      setError('time', store.MESSAGES.conflict);
    }
    renderDates(list);
    syncDays();
    renderSlots(list);
    renderSummary();
  }

  /* ---- 入力検証 ---- */

  function setError(name, message) {
    const box = $(`${name}-error`);
    box.textContent = message;
    box.hidden = !message;
    if (!(name in fieldRules)) return;
    if (message) form.elements[name].setAttribute('aria-invalid', 'true');
    else form.elements[name].removeAttribute('aria-invalid');
  }

  const fieldRules = {
    name(value) {
      const v = value.trim();
      if (!v) return 'お名前を入力してください。';
      return v.length > 50 ? 'お名前は50文字以内で入力してください。' : '';
    },
    phone(value) {
      const v = value.trim();
      if (!v) return '電話番号を入力してください。';
      if (!/^[0-9-]+$/.test(v)) return '電話番号は半角数字と半角ハイフンで入力してください。';
      return /^\d{10,11}$/.test(store.normalizePhone(v)) ? '' : '電話番号は10桁または11桁で入力してください。';
    },
    note: (value) => (value.length > 500 ? '備考は500文字以内で入力してください。' : '')
  };

  // ステップの問題点を { name, message, focus } の配列で返す
  function problems(n) {
    if (n === 1 && !draft.menuId) {
      return [{ name: 'menu', message: 'メニューを選択してください。', focus: form.querySelector('[name="menu"]') }];
    }
    if (n === 3 && !draft.time) {
      const hasDate = store.dateStatus(draft.date) === 'ok';
      return [{
        name: 'time',
        message: hasDate ? '時間を選択してください。' : '日付と時間を選択してください。',
        focus: (hasDate && form.querySelector('.slot:not(:disabled)')) || $('date')
      }];
    }
    if (n === 4) {
      return Object.keys(fieldRules)
        .map((name) => ({ name, message: fieldRules[name](form.elements[name].value), focus: form.elements[name] }))
        .filter((p) => p.message);
    }
    return [];
  }

  function validate(n) {
    if (n === 4) Object.keys(fieldRules).forEach((name) => setError(name, ''));
    const found = problems(n);
    found.forEach((p) => setError(p.name, p.message));
    if (found.length) found[0].focus.focus();
    return found.length === 0;
  }

  // 未完了のステップより先へは進ませない
  function reachable(n) {
    for (let i = 1; i < n; i += 1) if (problems(i).length) return i;
    return n;
  }

  /* ---- 表示 ---- */

  function renderSummary() {
    const menu = currentMenu();
    const parts = [];
    if (menu) parts.push(`${menu.name} ${yen(menu.price)}`);
    if (menu && draft.time) {
      const [, m, d] = draft.date.split('-').map(Number);
      parts.push(`${m}/${d}（${store.weekdayName(draft.date)}）${draft.time}〜${endTime()}`);
    }
    $('summary').replaceChildren(...parts.map((text) => el('span', {}, text)));
    $('summary').hidden = parts.length === 0 || step >= CONFIRM;
  }

  function renderConfirm() {
    const menu = currentMenu();
    setError('confirm', '');
    $('reselect').hidden = true;
    fillList($('confirm-list'), [
      ['メニュー', menu.name],
      ['所要時間', `${menu.minutes}分`],
      ['料金（税込）', yen(menu.price)],
      ['スタッフ', staffWish()],
      ['日付', store.formatDate(draft.date)],
      ['時間', `${draft.time}〜${endTime()}`],
      ['お名前', form.elements.name.value.trim()],
      ['電話番号', form.elements.phone.value.trim()],
      ['備考', form.elements.note.value.trim() || 'なし']
    ]);
  }

  function show(n, { focus = true } = {}) {
    step = n;
    shownAt = Date.now();
    panels.forEach((p) => { p.hidden = Number(p.dataset.step) !== n; });
    stepButtons.forEach((button, i) => {
      const number = i + 1;
      button.disabled = number >= n || n === DONE;
      button.parentElement.classList.toggle('is-done', number < n);
      if (number === n) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    $('step-now').textContent = `ステップ ${n} / ${panels.length}　${stepButtons[n - 1].dataset.label}`;

    nextButton.disabled = stopped;
    if (n === 3) refreshDateStep();
    if (n === CONFIRM) renderConfirm();

    $('actions').hidden = n === DONE;
    $('actions').classList.toggle('actions--confirm', n === CONFIRM);
    backButton.hidden = n === 1;
    backButton.textContent = n === CONFIRM ? '入力内容を修正する' : '戻る';
    nextButton.textContent = n === CONFIRM ? 'この内容で予約を確定する' : n === 4 ? '確認へ進む' : '次へ進む';
    renderSummary();

    if (focus) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      panels[n - 1].querySelector('h2').focus({ preventScroll: true });
    }
  }

  // 端末の「戻る」操作でも前のステップへ戻れるよう、履歴に積む
  function go(n) {
    const target = reachable(n);
    history.pushState({ step: target }, '');
    show(target);
  }

  window.addEventListener('popstate', (e) => {
    if (step === DONE || !e.state || !e.state.step) return;
    show(reachable(Math.min(e.state.step, CONFIRM)));
  });

  /* ---- 予約確定 ---- */

  function complete(reservation) {
    $('done-id').textContent = reservation.id;
    fillList($('done-list'), [
      ['日時', `${store.formatDate(reservation.date)} ${reservation.startTime}〜${reservation.endTime}`],
      ['メニュー', reservation.menuName],
      ['担当スタッフ', reservation.assignedStaffName]
    ]);
    $('done-lookup').href = `lookup.html?id=${encodeURIComponent(reservation.id)}`;
    show(DONE);
  }

  function confirmBooking() {
    submitting = true;
    nextButton.disabled = true;
    try {
      const { name, phone, note } = form.elements;
      complete(store.create({ ...draft, name: name.value, phone: phone.value, note: note.value }));
    } catch (error) {
      setError('confirm', error.code ? error.message : '予約を確定できませんでした。ページを再読み込みしてお試しください。');
      if (error.code === 'conflict') {
        draft.time = '';
        $('reselect').hidden = false;
        $('reselect').focus();
      } else if (error.code === 'corrupt') {
        stop(error);
      } else {
        nextButton.disabled = false;
      }
    } finally {
      submitting = false;
    }
  }

  /* ---- イベント ---- */

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // 画面が切り替わった直後の連打で、次のステップまで進むのを防ぐ
    if (stopped || submitting || step === DONE || nextButton.disabled || Date.now() - shownAt < 400) return;
    if (step === CONFIRM) confirmBooking();
    else if (validate(step)) go(step + 1);
  });
  backButton.addEventListener('click', () => go(step - 1));
  $('reselect').addEventListener('click', () => go(3));
  stepButtons.forEach((button, i) => button.addEventListener('click', () => go(i + 1)));

  $('date').addEventListener('change', (e) => selectDate(e.target.value));
  $('days').addEventListener('change', (e) => selectDate(e.target.value));
  $('slots').addEventListener('click', (e) => {
    const button = e.target.closest('.slot');
    if (!button || button.disabled) return;
    draft.time = button.dataset.time;
    setError('time', '');
    markSlots();
    renderSummary();
  });
  Object.keys(fieldRules).forEach((name) => {
    form.elements[name].addEventListener('input', () => {
      if (!$(`${name}-error`).hidden) setError(name, fieldRules[name](form.elements[name].value));
    });
  });

  // 別タブで予約・キャンセルされたら空き状況を更新する
  window.addEventListener('storage', (e) => {
    if ((e.key === store.KEY || e.key === null) && step === 3 && !stopped) refreshDateStep();
  });

  history.replaceState({ step: 1 }, '');
  renderChoices();
  show(1, { focus: false });
  loadOrStop();
})();
