// 金額を大字(壱・弐・参…)に、住所の数字を漢数字にする。
// 大字は書き換えを防ぐための字。中袋の表に「金 参萬圓」のように書く。

const DAIJI = ['', '壱', '弐', '参', '四', '伍', '六', '七', '八', '九'];
const KANSUJI = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SMALL = [['阡', 1000], ['佰', 100], ['拾', 10]];

// 1万未満の4桁を大字に。壱は拾・佰・阡の前にも付ける(壱拾萬圓)。書き足しを防ぐため。
function group4(n) {
  let s = '';
  for (const [unit, v] of SMALL) {
    const d = Math.floor(n / v) % 10;
    if (d) s += DAIJI[d] + unit;
  }
  const one = n % 10;
  if (one) s += DAIJI[one];
  return s;
}

// toDaiji(30000) → '参萬圓'。yen=false で '参萬'。
export function toDaiji(amount, { yen = true, kanji = '圓' } = {}) {
  const n = Math.floor(Number(String(amount).replace(/[^\d]/g, '')));
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1e12) return '';
  const oku = Math.floor(n / 1e8), man = Math.floor(n / 1e4) % 1e4, rest = n % 1e4;
  let s = '';
  if (oku) s += group4(oku) + '億';
  if (man) s += group4(man) + '萬';
  if (rest) s += group4(rest);
  return yen ? s + kanji : s;
}

// 中袋の表の1行: '金参萬圓'(也を付けるかは選べる。今は付けない方が多い)
export function amountLine(amount, { nari = false } = {}) {
  const d = toDaiji(amount);
  return d ? '金' + d + (nari ? '也' : '') : '';
}

// 住所の縦書き用: 半角・全角の数字を漢数字に。
// style 'choume' は 1-2-3 → 一丁目二番三号、1-2 → 一番二号。'bar' はハイフンを縦の棒に(一ー二ー三)
export function addressForVertical(s, style = 'bar') {
  let t = String(s || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[‐－―ｰ−]/g, '-');
  if (style === 'choume') {
    t = t.replace(/(\d+)-(\d+)-(\d+)/g, '$1丁目$2番$3号').replace(/(\d+)-(\d+)/g, '$1番$2号');
  }
  return t.replace(/\d/g, d => KANSUJI[+d]).replace(/-/g, 'ー');
}

// 郵便番号は横書きの枠に入れるので半角のまま 7 桁に
export function normalizePostal(s) {
  const d = String(s || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\D/g, '');
  return d.length === 7 ? d : '';
}
