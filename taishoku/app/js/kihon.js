// 失業保険(雇用保険の基本手当)の目安の計算。端末の中だけ。
// 数字は厚労省「雇用保険の基本手当日額の変更」(令和8年7月31日)参考1 と
// ハローワーク「基本手当の所定給付日数」から。出典は notes/sources.md。
// 毎年8月1日に改定される。新しい年度は TABLES の先頭に足す。

export const TABLES = [
  {
    id: 'R8',
    label: '令和8年8月1日〜',
    from: '2026-08-01',
    source: 'https://www.mhlw.go.jp/content/11607000/001729233.pdf',
    wageMin: 3203,        // 賃金日額の下限
    dailyMin: 2562,       // 基本手当日額の下限
    lo: 5480,             // ここ未満は 80%
    hi: 13490,            // 60歳未満: ここ以下まで 80→50% の間
    hi60: 12120,          // 60〜64歳: ここ以下まで 80→45% の間
    // 年齢区分ごとの 賃金日額の上限 と 基本手当日額の上限
    caps: {
      u30: { wageMax: 14900, dailyMax: 7450 },
      a30: { wageMax: 16540, dailyMax: 8270 },
      a45: { wageMax: 18220, dailyMax: 9110 },
      a60: { wageMax: 17400, dailyMax: 7830 },
    },
  },
];

export function ageBand(age) {
  if (age < 30) return 'u30';
  if (age < 45) return 'a30';
  if (age < 60) return 'a45';
  if (age < 65) return 'a60';
  return null; // 65歳以上は高年齢求職者給付金(一時金)。このアプリでは計算しない
}

// 1円未満切り捨て(浮動小数の誤差で 1 円落ちないよう少しだけ足す)
const floorYen = (x) => Math.floor(x + 1e-9);

// 賃金日額 = 離職前6か月の賃金の合計 ÷ 180(賞与は除く)
export function wageDaily(sixMonthTotal) {
  return floorYen(sixMonthTotal / 180);
}

export function basicDaily(w, age, table = TABLES[0]) {
  const band = ageBand(age);
  if (!band) return null;
  const cap = table.caps[band];
  if (w < table.wageMin) return table.dailyMin;
  if (w > cap.wageMax) return cap.dailyMax;
  const { lo } = table;
  if (w < lo) return floorYen(0.8 * w);
  if (band === 'a60') {
    const hi = table.hi60;
    if (w <= hi) {
      const a = 0.8 * w - (0.35 * (w - lo) * w) / (hi - lo);
      const b = 0.05 * w + hi * 0.4;
      return floorYen(Math.min(a, b));
    }
    return floorYen(0.45 * w);
  }
  const hi = table.hi;
  if (w <= hi) return floorYen(0.8 * w - (0.3 * (w - lo) * w) / (hi - lo));
  return floorYen(0.5 * w);
}

// 所定給付日数。years = 雇用保険の被保険者だった年数
// kind: 'general'(自己都合など) | 'specific'(特定受給資格者・一部の特定理由離職者) | 'hard'(就職困難者)
const YEAR_COLS = [1, 5, 10, 20, Infinity]; // 1年未満 / 1-5 / 5-10 / 10-20 / 20以上
const SPECIFIC = {
  u30:  [90, 90, 120, 180, null],
  a30:  [90, 120, 180, 210, 240], // 30〜35歳未満
  a35:  [90, 150, 180, 240, 270], // 35〜45歳未満
  a45:  [90, 180, 240, 270, 330],
  a60:  [90, 150, 180, 210, 240],
};
// 1年未満の 90日は ※付き(特定理由離職者は被保険者期間6か月以上で受給資格)。ハローワークの表の HTML で確かめた(12/8)
const GENERAL = [90, 90, 90, 120, 150];

function yearCol(years) {
  return YEAR_COLS.findIndex((lim) => years < lim);
}

export function benefitDays(kind, age, years) {
  if (age >= 65) return null;
  const c = yearCol(years);
  if (kind === 'general') return GENERAL[c];
  if (kind === 'hard') {
    if (c === 0) return 150;
    return age < 45 ? 300 : 360;
  }
  let key;
  if (age < 30) key = 'u30';
  else if (age < 35) key = 'a30';
  else if (age < 45) key = 'a35';
  else if (age < 60) key = 'a45';
  else key = 'a60';
  const v = SPECIFIC[key][c];
  // 30歳未満の20年以上は表に無い(ありえない)ので 10-20 年の値を使う
  return v ?? SPECIFIC[key][3];
}

// 給付制限の月数。令和7年4月1日以降の離職
// selfCount5y: 過去5年に自己都合で受給資格決定を受けた回数
export function restrictionMonths(kind, { selfQuit = false, selfCount5y = 0, serious = false } = {}) {
  if (serious) return 3;
  if (kind !== 'general' || !selfQuit) return 0;
  return selfCount5y >= 2 ? 3 : 1;
}

// まとめ。結果には必ず note を付けて画面に出す
export function estimate({ age, kind, years, sixMonthTotal, selfQuit = kind === 'general', selfCount5y = 0 }) {
  const table = TABLES[0];
  const w = wageDaily(sixMonthTotal);
  const daily = basicDaily(w, age, table);
  const days = benefitDays(kind, age, years);
  return {
    wageDaily: w,
    daily,
    days,
    total: daily != null && days != null ? daily * days : null,
    waitingDays: 7,
    restrictionMonths: restrictionMonths(kind, { selfQuit, selfCount5y }),
    table: table.label,
    source: table.source,
    note: '目安です。正しい額と日数は、ハローワークで受給資格が決まるときに決まります。',
  };
}
