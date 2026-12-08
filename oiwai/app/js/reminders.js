// お祝いの日の「1週間前」と「前の日」に、朝9時に知らせる。端末の中だけ(Local Notifications)。何も送らない。
// ブラウザ版は通知の代わりに、カレンダー(.ics)に書き出す。

export const BEFORE = [
  { days: 7, word: '1週間後', tag: 'w' },
  { days: 1, word: '明日', tag: 'd' },
];
const AT_HOUR = 9;

// 子どもの id と行事の id と「何日前」から、毎回同じ番号を作る(予約し直しで上書きされる)
export function slot(kidId, eventId, tag) {
  let h = 2166136261;
  for (const ch of `${kidId}/${eventId}/${tag}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 1) % 2000000000;
}

/** 予約する物の一覧(純粋な関数)。kids: [{id,name,events:[{id,title,date}]}] */
export function plan(kids, now = new Date()) {
  const out = [];
  for (const kid of kids) {
    for (const ev of kid.events) {
      if (ev.off) continue;
      const [y, m, d] = ev.date.split('-').map(Number);
      for (const b of BEFORE) {
        const when = new Date(y, m - 1, d - b.days, AT_HOUR, 0, 0);
        if (when <= now) continue;
        const who = kid.name ? `${kid.name}の` : '';
        out.push({
          id: slot(kid.id, ev.id, b.tag),
          title: `${b.word}は${who}${ev.title}`,
          body: `${ev.date.replace(/-/g, '/')}${ev.rokuyo ? '(' + ev.rokuyo + ')' : ''}。準備の一覧はアプリで見られます。`,
          schedule: { at: when, allowWhileIdle: true },
          extra: { kid: kid.id, ev: ev.id },
        });
      }
    }
  }
  return out;
}

const plug = () => {
  const c = globalThis.Capacitor;
  return c?.isNativePlatform?.() ? c.Plugins.LocalNotifications : null;
};
export const canRemind = () => !!plug();

export async function resync(kids) {
  const LN = plug();
  if (!LN) return { native: false, count: 0 };
  let p = await LN.checkPermissions();
  if (p.display !== 'granted') p = await LN.requestPermissions();
  if (p.display !== 'granted') return { native: true, denied: true, count: 0 };
  const old = await LN.getPending();
  if (old.notifications.length) await LN.cancel({ notifications: old.notifications.map((n) => ({ id: n.id })) });
  const list = plan(kids);
  for (let i = 0; i < list.length; i += 60) await LN.schedule({ notifications: list.slice(i, i + 60) });
  return { native: true, count: list.length };
}

export async function stopAll() {
  const LN = plug();
  if (!LN) return;
  const old = await LN.getPending();
  if (old.notifications.length) await LN.cancel({ notifications: old.notifications.map((n) => ({ id: n.id })) });
}

// カレンダー(.ics)。終日の予定に、1週間前と前の日の朝9時の知らせを付ける
export function calendarText(kids) {
  const esc = (s) => String(s).replace(/[\\,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const nextDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, ''); };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//hajimete-oiwai//JA', 'CALSCALE:GREGORIAN'];
  for (const kid of kids) for (const ev of kid.events) {
    const who = kid.name ? `${kid.name} ` : '';
    L.push('BEGIN:VEVENT', `UID:${kid.id}-${ev.id}@hajimete-oiwai`, 'DTSTAMP:20261208T000000Z',
      `DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${nextDay(ev.date)}`, 'SUMMARY:' + esc(who + ev.title));
    if (ev.note) L.push('DESCRIPTION:' + esc('目安: ' + ev.note));
    for (const b of BEFORE) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(ev.title), `TRIGGER:-P${b.days - 1}DT15H`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
