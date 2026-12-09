// 期限の通知。端末の中だけ(Capacitor Local Notifications)。送信なし。
// ブラウザ版は通知を使わず、.ics(カレンダー)に書き出す。

// 無料で通知する項目(期限を過ぎると損が大きい所)。ほかは「すべて使える版」で
export const FREE_NOTIFY = ['kokuho', 'ninkei', 'nenkin'];
// 英語の一覧(en_timeline.js)は項目の free: true で決める
export const isFree = (it) => !!it.free || FREE_NOTIFY.includes(it.id);

const HOUR = 9; // 朝9時

// id から通知の番号を決める(同じ項目は同じ番号 → 予約し直しで上書き)
export function notifId(itemId, kind) {
  let h = 7;
  for (const c of itemId + ':' + kind) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2000000000;
}

// 端末の時刻で YYYY-MM-DD の朝9時
function at(dueStr, addDay) {
  const [y, m, d] = dueStr.split('-').map(Number);
  return new Date(y, m - 1, d + addDay, HOUR, 0, 0);
}

/**
 * 一覧から通知の予定を作る(純粋な関数。テストあり)
 * @param items buildTimeline().items
 * @param {{unlocked:boolean, done:Set<string>|string[], now:Date}} o
 */
export function planNotifications(items, { unlocked = false, done = [], now = new Date(), lang = 'ja' } = {}) {
  const en = lang === 'en';
  const doneSet = new Set(done);
  const out = [];
  for (const it of items) {
    if (!it.notify || doneSet.has(it.id)) continue;
    if (!unlocked && !isFree(it)) continue;
    const pre = at(it.dueStr, -1);
    const day = at(it.dueStr, 0);
    if (pre > now) out.push({ id: notifId(it.id, 'pre'), title: (en ? 'Due tomorrow: ' : '明日が期限: ') + it.title, body: en ? 'Due on ' + it.dueStr + '.' : '期限は ' + it.dueStr + ' です。', schedule: { at: pre, allowWhileIdle: true }, extra: { item: it.id } });
    if (day > now) out.push({ id: notifId(it.id, 'day'), title: (en ? 'Due today: ' : '今日が期限: ') + it.title, body: it.body ? it.body.slice(0, 80) : '', schedule: { at: day, allowWhileIdle: true }, extra: { item: it.id } });
  }
  return out;
}

function plugin() {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  return cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.Plugins.LocalNotifications : null;
}

export function canNotify() {
  return !!plugin();
}

// 予約し直し: このアプリの予約を全部消してから入れる
export async function syncNotifications(items, opts) {
  const LN = plugin();
  if (!LN) return { native: false, count: 0 };
  let perm = await LN.checkPermissions();
  if (perm.display !== 'granted') perm = await LN.requestPermissions();
  if (perm.display !== 'granted') return { native: true, denied: true, count: 0 };
  const pending = await LN.getPending();
  if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const list = planNotifications(items, opts);
  if (list.length) await LN.schedule({ notifications: list });
  return { native: true, count: list.length };
}

// .ics(ブラウザ版・すべて使える版)。終日の予定で、前日の朝9時に知らせる
export function toICS(items, { unlocked = true } = {}) {
  const esc = (s) => String(s).replace(/[\\,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const ymd = (s) => s.replace(/-/g, '');
  const next = (s) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + 1)); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//taishoku-tetsuzuki//JA', 'CALSCALE:GREGORIAN'];
  for (const it of items) {
    if (!unlocked && !isFree(it)) continue;
    lines.push('BEGIN:VEVENT', 'UID:' + it.id + '-' + ymd(it.dueStr) + '@taishoku-tetsuzuki', 'DTSTAMP:20260101T000000Z',
      'DTSTART;VALUE=DATE:' + ymd(it.dueStr), 'DTEND;VALUE=DATE:' + next(it.dueStr), 'SUMMARY:' + esc(it.title));
    if (it.body) lines.push('DESCRIPTION:' + esc(it.body + (it.src ? '\n' + it.src : '')));
    if (it.notify) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(it.title), 'TRIGGER:-PT15H', 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
