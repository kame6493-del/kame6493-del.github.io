// 六曜。旧暦の月と日から出す: (旧暦の月 + 旧暦の日) を6で割った余り → 0 大安・1 赤口・2 先勝・3 友引・4 先負・5 仏滅。
// 閏月は元の月の番号で数える。旧暦の月の初日は lunar-data.js(国立天文台 暦要項の朔と中気から作った表。notes/rokuyo/)。
import { LUNAR_MONTHS, LUNAR_FIRST, LUNAR_LAST } from './lunar-data.js';

export const ROKUYO = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];
export const ROKUYO_NOTE = {
  大安: '一日よいとされる日', 友引: '朝夕がよく、昼は凶とされる', 先勝: '午前がよいとされる', 先負: '午後がよいとされる',
  赤口: '正午ごろだけ吉とされる', 仏滅: '何事も凶とされる日',
};
const DAY = 86400000;
const t = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };

// 旧暦の {month, day, leap}。表の外なら null
export function lunarDate(s) {
  if (s < LUNAR_FIRST || s > LUNAR_LAST) return null;
  let lo = 0, hi = LUNAR_MONTHS.length - 1;
  while (lo < hi) { // start <= s となる最後の月
    const mid = (lo + hi + 1) >> 1;
    if (LUNAR_MONTHS[mid].start <= s) lo = mid; else hi = mid - 1;
  }
  const m = LUNAR_MONTHS[lo];
  if (m.start > s) return null;
  return { month: m.month, day: Math.round((t(s) - t(m.start)) / DAY) + 1, leap: !!m.leap };
}

export function rokuyo(s) {
  const l = lunarDate(s);
  return l ? ROKUYO[(l.month + l.day) % 6] : null;
}
