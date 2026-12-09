// 数える出来事(方針10節)を GoatCounter のイベントで送る。サイトの common/q-funnel.js と同じ名前の並び
//   <出来事>-takken-<場所>@<ホスト>   例 tool_start-takken-app@yurustudio.github.io
// 送るのは「どの出来事が、どこで起きたか」だけ。答えた中身・記録・端末の名前・個人の情報は送らない。
// 誤りの報告は report_<理由>-takken-<問題の ID>(問題 ID と理由だけ。名前・メール・文は送らない)。
const GC = 'https://yuichinashima.goatcounter.com/count';
const sent = {};

function where() {
  try {
    const C = globalThis.Capacitor;
    if (C && C.isNativePlatform && C.isNativePlatform()) return { place: C.getPlatform(), host: 'app' };
  } catch (e) { /* なし */ }
  if (typeof location === 'undefined') return { place: 'test', host: 'test' };
  return { place: 'app', host: location.host };
}

// 開発中(localhost)は送らず、window.__tk_events に残す(確かめ用)
export function track(name, { once = false, page } = {}) {
  const w = where();
  const path = `${name}-takken-${page || w.place}@${w.host}`;
  if (once && sent[path]) return;
  sent[path] = 1;
  if (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    (globalThis.__tk_events = globalThis.__tk_events || []).push(path);
    return;
  }
  try {
    const q = new URLSearchParams({ p: path, t: 'takken', e: 'true', rnd: String(Math.random()).slice(2, 10) });
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = `${GC}?${q}`;
  } catch (e) { /* 数え損ねても画面はそのまま */ }
}

export const REASONS = [
  ['wrong', '正誤や解説が誤っている'],
  ['old', '法改正で古くなっている'],
  ['unclear', '問題文が分かりにくい'],
];
export function report(id, reason) {
  if (!/^[GM]\d{3}$/.test(id) || !REASONS.some(r => r[0] === reason)) return false;
  track(`report_${reason}`, { page: id.toLowerCase() });
  return true;
}
