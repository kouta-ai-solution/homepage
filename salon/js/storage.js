/* 予約の保存・取得、日本時間の日付処理、空き判定、予約番号の生成。
   各画面はここを呼び出し、空き判定を独自に実装しないこと。 */
(function () {
  'use strict';

  const KEY = 'lueur_demo_reservations_v1';
  const { hours, menus, staff } = LUEUR.data;
  const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
  const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 見間違えやすい I O 0 1 を除いた32文字

  const MESSAGES = {
    corrupt: '保存されている予約データを読み込めません。データを保護するため、予約・キャンセルの操作を停止しています。',
    blocked: 'ブラウザの保存領域を利用できません。ブラウザの保存設定をご確認ください。',
    unsaved: '予約を保存できませんでした。ブラウザの保存設定をご確認ください。',
    conflict: '選択した時間は予約できなくなりました。別の時間をお選びください。',
    notfound: '該当する予約が見つかりません。入力内容と、ご利用中のブラウザをご確認ください。'
  };

  function fail(code) {
    const error = new Error(MESSAGES[code]);
    error.code = code;
    return error;
  }

  /* ---- 日付・時刻（端末のタイムゾーンに依存しない） ---- */

  const pad = (n) => String(n).padStart(2, '0');
  const toMinutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
  const toTime = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  const utc = (date) => new Date(`${date}T00:00:00Z`);

  // 日本時間は夏時間がなく常に UTC+9
  const today = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

  function addDays(date, days) {
    const d = utc(date);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  const weekday = (date) => utc(date).getUTCDay();
  const weekdayName = (date) => WEEKDAYS[weekday(date)];

  function formatDate(date) {
    const [y, m, d] = date.split('-').map(Number);
    return `${y}年${m}月${d}日（${weekdayName(date)}）`;
  }

  function bookingRange() {
    const base = today();
    return { min: addDays(base, hours.bookFromDays), max: addDays(base, hours.bookToDays) };
  }

  // 'ok' | 'closed'（定休日） | 'range'（期間外・不正な日付）
  function dateStatus(date) {
    const { min, max } = bookingRange();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < min || date > max) return 'range';
    return hours.closedWeekdays.includes(weekday(date)) ? 'closed' : 'ok';
  }

  /* ---- 読み書き ---- */

  function isReservation(r) {
    return r !== null && typeof r === 'object' &&
      ['id', 'date', 'startTime', 'endTime', 'assignedStaffId', 'phoneNormalized'].every((k) => typeof r[k] === 'string') &&
      (r.status === 'confirmed' || r.status === 'cancelled');
  }

  function load() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { throw fail('blocked'); }
    if (raw === null) return [];
    let list;
    try { list = JSON.parse(raw); } catch (e) { throw fail('corrupt'); }
    if (!Array.isArray(list) || !list.every(isReservation)) throw fail('corrupt');
    return list;
  }

  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { throw fail('unsaved'); }
  }

  /* ---- 空き判定 ---- */

  function isStaffFree(list, staffId, date, start, end) {
    return !list.some((r) =>
      r.status === 'confirmed' && r.assignedStaffId === staffId && r.date === date &&
      start < toMinutes(r.endTime) && toMinutes(r.startTime) < end);
  }

  // 担当できるスタッフを返す。いなければ null。staffId が空なら配列順で最初に空いているスタッフ。
  function findStaff(list, { date, time, menuId, staffId }) {
    const menu = menus.find((m) => m.id === menuId);
    if (!menu || !time || dateStatus(date) !== 'ok') return null;
    const start = toMinutes(time);
    const end = start + menu.minutes;
    if (start < toMinutes(hours.open) || end > toMinutes(hours.close)) return null;
    return staff.find((s) => (!staffId || s.id === staffId) && isStaffFree(list, s.id, date, start, end)) || null;
  }

  function getSlots(list, { date, menuId, staffId }) {
    const slots = [];
    for (let t = toMinutes(hours.open); t < toMinutes(hours.close); t += hours.slotMinutes) {
      const time = toTime(t);
      slots.push({ time, available: findStaff(list, { date, time, menuId, staffId }) !== null });
    }
    return slots;
  }

  /* ---- 予約の作成・照会・キャンセル ---- */

  const normalizePhone = (value) => value.trim().replace(/-/g, '');

  function createId(list) {
    const prefix = `LUE-${today().replace(/-/g, '')}-`;
    let id;
    do {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      id = prefix + Array.from(bytes, (b) => ID_CHARS[b % ID_CHARS.length]).join('');
    } while (list.some((r) => r.id === id));
    return id;
  }

  function create(draft) {
    const list = load(); // 確定直前に読み直して再判定する
    const assigned = findStaff(list, draft);
    if (!assigned) throw fail('conflict');
    const menu = menus.find((m) => m.id === draft.menuId);
    const reservation = {
      id: createId(list),
      status: 'confirmed',
      menuId: menu.id,
      menuName: menu.name,
      durationMinutes: menu.minutes,
      priceYen: menu.price,
      requestedStaffId: draft.staffId || null,
      assignedStaffId: assigned.id,
      assignedStaffName: assigned.name,
      date: draft.date,
      startTime: draft.time,
      endTime: toTime(toMinutes(draft.time) + menu.minutes),
      customerName: draft.name.trim(),
      phoneNormalized: normalizePhone(draft.phone),
      note: draft.note.trim(),
      createdAt: new Date().toISOString(),
      cancelledAt: null
    };
    save([...list, reservation]);
    return reservation;
  }

  function findIn(list, id, phone) {
    const found = list.find((r) => r.id === id.trim().toUpperCase() && r.phoneNormalized === normalizePhone(phone));
    if (!found) throw fail('notfound');
    return found;
  }

  const find = (id, phone) => findIn(load(), id, phone);

  function cancel(id, phone) {
    const list = load();
    const target = findIn(list, id, phone);
    if (target.status === 'confirmed') {
      target.status = 'cancelled';
      target.cancelledAt = new Date().toISOString();
      save(list);
    }
    return target;
  }

  LUEUR.store = {
    KEY, MESSAGES, WEEKDAYS, load, create, find, cancel, getSlots, bookingRange, dateStatus,
    addDays, weekdayName, formatDate, toMinutes, toTime, normalizePhone
  };
})();
