/* サロン紹介ページ：メニュー・スタッフ・営業時間を data.js から表示 */
(function () {
  'use strict';

  const { data, store, ui: { el, yen } } = LUEUR;

  document.getElementById('menu-list').append(...data.menus.map((m) =>
    el('li', { class: 'menu-item' },
      el('div', { class: 'menu-item__text' },
        el('h3', {}, m.name),
        el('p', {}, m.description)),
      el('p', { class: 'menu-item__time' }, `${m.minutes}分`),
      el('p', { class: 'menu-item__price' }, yen(m.price)),
      el('a', {
        class: 'btn btn--outline',
        href: `booking.html?menu=${encodeURIComponent(m.id)}`,
        'aria-label': `このメニューを予約：${m.name}`
      }, 'このメニューを予約'))));

  document.getElementById('staff-list').append(...data.staff.map((s) =>
    el('li', { class: 'staff-card' },
      el('div', { class: `media staff-card__photo staff-card__photo--${s.id}` },
        s.photo
          ? el('img', { src: s.photo, alt: s.photoAlt || s.name, loading: 'lazy' })
          : el('span', { class: 'staff-art', 'aria-hidden': 'true' }, s.initial)),
      el('div', { class: 'staff-card__text' },
        el('p', { class: 'staff-card__title' }, s.title),
        el('h3', {}, s.name),
        el('p', { class: 'staff-card__kana' }, s.kana),
        el('p', {}, s.bio)))));

  document.getElementById('hours-open').textContent = `${data.hours.open}〜${data.hours.close}`;
  document.getElementById('hours-closed').textContent =
    data.hours.closedWeekdays.map((d) => `${store.WEEKDAYS[d]}曜日`).join('・');
})();
