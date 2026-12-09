// 学習の記録と出題。ニガテ帳(nigatecho src/domain/study.ts)の記録の形と「苦手」の決め方をそのまま写した。
// - 記録は1問ごとに { n 解いた回数, ok 正解した回数, at 最後の時刻, streak 続けて正解した数, missed 一度でも間違えたか }
// - 苦手 = 間違えたことがあって、まだ2回続けて正解していない問題
// 記録は端末の中だけ(localStorage)。外へは送らない。

export const CLEAR_STREAK = 2;
export const KEY = 'takken.data.v1';

export function emptyData() {
  return { version: 1, records: {}, daily: {}, settings: { examDate: '', scope: 'all' }, mocks: [] };
}

export function load(ls = localStorage) {
  try {
    const s = ls.getItem(KEY);
    if (s) {
      const d = JSON.parse(s);
      const e = emptyData();
      return { ...e, ...d, settings: { ...e.settings, ...(d.settings || {}) }, records: d.records || {}, daily: d.daily || {}, mocks: d.mocks || [] };
    }
  } catch (e) { /* 壊れていたら新しく */ }
  return emptyData();
}
export function save(d, ls = localStorage) { try { ls.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 容量が無い時は保存しない */ } }

export const isNigate = r => !!r && r.missed && r.streak < CLEAR_STREAK;

export function dayKey(t) {
  const d = new Date(t), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function record(data, id, ok, now = Date.now()) {
  const prev = data.records[id];
  data.records[id] = {
    n: (prev ? prev.n : 0) + 1,
    ok: (prev ? prev.ok : 0) + (ok ? 1 : 0),
    at: now,
    streak: ok ? (prev ? prev.streak : 0) + 1 : 0,
    missed: (prev ? prev.missed : false) || !ok,
  };
  const k = dayKey(now);
  data.daily[k] = (data.daily[k] || 0) + 1;
  return data;
}

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export function shuffle(xs, rand = Math.random) {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 苦手を解く順(ニガテ帳と同じ): 続けて正解した数が少ない → 間違えた割合が高い → 前に解いてから時間が経った
export function nigateOrder(qs, data) {
  return qs.filter(q => isNigate(data.records[q.id])).sort((a, b) => {
    const ra = data.records[a.id], rb = data.records[b.id];
    if (ra.streak !== rb.streak) return ra.streak - rb.streak;
    const ma = 1 - ra.ok / ra.n, mb = 1 - rb.ok / rb.n;
    if (ma !== mb) return mb - ma;
    return ra.at - rb.at;
  });
}

// 無料で解ける問題: 宅建業法は ID の番号を5で割って1余る物(G001・G006…の30問)、権利関係も同じ(10問)。論点が偏らないように飛び飛びに取る
export const isFree = q => (parseInt(q.id.slice(1), 10) % 5) === 1;
export const isLocked = (q, owned) => !owned && !isFree(q);

// 論点ごとの成績
export function byTopic(qs, data) {
  const m = new Map();
  for (const q of qs) {
    const k = q.field + '|' + q.topic;
    if (!m.has(k)) m.set(k, { field: q.field, topic: q.topic, total: 0, seen: 0, lastOk: 0, nigate: 0 });
    const t = m.get(k), r = data.records[q.id];
    t.total++;
    if (r) { t.seen++; if (r.streak > 0) t.lastOk++; if (isNigate(r)) t.nigate++; }
  }
  return [...m.values()];
}

// 4択を ○× の問題から組む。「正しいものはどれか」= ○ を1つ+× を3つ、「誤っているものはどれか」= × を1つ+○ を3つ。
// 同じ分野の中から、なるべく別の論点を選ぶ。どの選択肢にも、元の問題の根拠の条文がそのまま付く。
export function makeChoice4(pool, rand = Math.random) {
  const T = pool.filter(q => q.answer), F = pool.filter(q => !q.answer);
  const askTrue = rand() < 0.5;
  const one = askTrue ? T : F, three = askTrue ? F : T;
  if (one.length < 1 || three.length < 3) return null;
  const key = shuffle(one, rand)[0];
  const used = new Set([key.topic]);
  const rest = [];
  for (const q of shuffle(three, rand)) {
    if (rest.length === 3) break;
    if (!used.has(q.topic)) { rest.push(q); used.add(q.topic); }
  }
  for (const q of shuffle(three, rand)) { if (rest.length === 3) break; if (!rest.includes(q)) rest.push(q); }
  const choices = shuffle([key, ...rest], rand);
  return { askTrue, choices, answer: choices.indexOf(key) };
}

// 試験日までの日数(その日の0時どうしで数える)
export function daysTo(dateStr, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const a = Date.UTC(y, m - 1, d), b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 864e5);
}
