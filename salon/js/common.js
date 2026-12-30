/* 全ページ共通：DOM生成ヘルパーとモバイルナビゲーション */
(function () {
  'use strict';

  // 文字列は必ずテキストとして挿入する（HTMLとして解釈させない）
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (value === false || value === null || value === undefined) return;
      node.setAttribute(key, value === true ? '' : value);
    });
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }

  // [見出し, 値] の配列から <dl> の中身を作る
  function fillList(dl, rows) {
    dl.replaceChildren(...rows.map(([term, value]) => el('div', {}, el('dt', {}, term), el('dd', {}, value))));
  }

  LUEUR.ui = {
    el,
    fillList,
    yen: (n) => `¥${Number(n).toLocaleString('ja-JP')}`,
    statusLabel: (status) => (status === 'cancelled' ? 'キャンセル済み' : '予約確定')
  };

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'ナビゲーションを閉じる' : 'ナビゲーションを開く');
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
  }

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 1080px)').addEventListener('change', () => setOpen(false));
})();
