// 生年月日から、お祝いの行事の日付を出す。日付はすべて 'YYYY-MM-DD' の文字で扱い、
// 計算は UTC の真夜中で行う(端末の時差や夏時間で1日ずれないように)。
// 日数の数え方や行事の年は、家や地域で違う。ここで出すのは「よく言われる目安」。出典は notes/sources.md。

const DAY = 86400000;

export function parse(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return t;
}
export const ymd = (t) => new Date(t).toISOString().slice(0, 10);
export const addDays = (s, n) => ymd(parse(s) + n * DAY);
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m は 1〜12

// ○か月後の同じ日。その月に同じ日が無ければ月の最後の日(1/31 の1か月後 → 2/28 か 2/29)
export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const idx = (m - 1) + n;
  const yy = y + Math.floor(idx / 12), mm = ((idx % 12) + 12) % 12 + 1;
  return ymd(Date.UTC(yy, mm - 1, Math.min(d, lastDay(yy, mm))));
}

// 生後○日目の日付。dayOne=true は「生まれた日を1日目」(多い数え方)、false は「生まれた日を0日目」
export const nthDay = (birth, n, dayOne = true) => addDays(birth, dayOne ? n - 1 : n);
// その日が生後何日目か
export const dayNumber = (birth, date, dayOne = true) => diffDays(birth, date) + (dayOne ? 1 : 0);

// 満年齢(誕生日の前の日が終わる時に1つ増える、という法の数え方ではなく、暮らしの数え方: 誕生日に1つ増える)
export function ageOn(birth, date) {
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = date.split('-').map(Number);
  let a = y - by;
  if (m < bm || (m === bm && d < bd)) a--;
  return a;
}
// 数え年: 生まれた年を1歳とし、1月1日ごとに1つ増える
export const kazoeOn = (birth, date) => Number(date.slice(0, 4)) - Number(birth.slice(0, 4)) + 1;

// 七五三の年。数え年 N 歳の年 = 生まれた年 + N - 1。満年齢 N 歳の年 = 生まれた年 + N(その年の誕生日で N 歳)。
// 満年齢には「11月15日の時点で N 歳」とする家もあり、誕生日が 11/16〜12/31 だと1年あとになる(alt)。
export function shichigosanYears(birth, age) {
  const by = Number(birth.slice(0, 4));
  const kazoe = by + age - 1;
  const man = by + age;
  const md = birth.slice(5);
  const lateBirthday = md > '11-15';
  return { age, kazoe, man, manAt1115: lateBirthday ? man + 1 : man, lateBirthday };
}

export const SHICHIGOSAN_AGES = { girl: [3, 7], boy: [5, 3], '': [3, 5, 7] };

// 次に来る月日(生まれた日より後)。生まれた日と同じ日は数えない
function firstAfter(birth, mmdd) {
  const y = Number(birth.slice(0, 4));
  const c = `${y}-${mmdd}`;
  return c > birth ? c : `${y + 1}-${mmdd}`;
}

/**
 * 行事の一覧を作る。
 * @param {{birth:string, sex:'boy'|'girl'|'', dayOne?:boolean}} kid
 * @returns {Array<{id,title,date,note,kind,alt?}>}
 */
export function milestones({ birth, sex = '', dayOne = true }) {
  if (!parse(birth)) return [];
  const out = [];
  // お宮参り: 男の子 31日目・女の子 32日目(地域で 30〜33日目)。決めていない時は 31日目
  const miyaN = sex === 'girl' ? 32 : 31;
  out.push({
    id: 'miya', kind: 'miya', title: 'お宮参り', date: nthDay(birth, miyaN, dayOne),
    note: sex === 'girl' ? '女の子は生後32日目とする言い伝え(31〜33日目の地域も)'
      : sex === 'boy' ? '男の子は生後31日目とする言い伝え(30〜32日目の地域も)'
        : '生後1か月ごろ(男の子31日目・女の子32日目とする言い伝え)',
    day: miyaN,
  });
  // お食い初め: 生後100日目(110日目・120日目の地域も)
  out.push({ id: 'okui', kind: 'okui', title: 'お食い初め', date: nthDay(birth, 100, dayOne), note: '生後100日目(110日目・120日目に行う地域も)', day: 100 });
  // ハーフバースデー: 生後6か月の日
  out.push({ id: 'half', kind: 'half', title: 'ハーフバースデー', date: addMonths(birth, 6), note: '生まれて6か月の日' });
  // 初節句: 女の子 3月3日・男の子 5月5日。生まれてすぐ(2か月未満)なら翌年に延ばす家も
  const sekku = sex === 'girl' ? [['03-03', '初節句(桃の節句)']] : sex === 'boy' ? [['05-05', '初節句(端午の節句)']]
    : [['03-03', '初節句(女の子・桃の節句)'], ['05-05', '初節句(男の子・端午の節句)']];
  for (const [md, title] of sekku) {
    const d = firstAfter(birth, md);
    const young = d < addMonths(birth, 2);
    const e = { id: 'sekku' + md.slice(0, 2), kind: 'sekku', title, date: d, note: young ? '生後2か月に満たないので、翌年に祝う家も多い' : 'はじめて迎える節句' };
    if (young) e.alt = `${Number(d.slice(0, 4)) + 1}-${md}`;
    out.push(e);
  }
  // 1歳の誕生日(2/29 生まれは平年 2/28 に出し、3/1 とする家もあると書く)
  const one = addMonths(birth, 12);
  out.push({ id: 'one', kind: 'one', title: '1歳の誕生日', date: one, note: birth.slice(5) === '02-29' ? '2月29日生まれ: 平年は2月28日に出しています(3月1日に祝う家も)' : '一升餅・選び取りをする家も' });
  // 七五三
  for (const age of SHICHIGOSAN_AGES[sex] || SHICHIGOSAN_AGES['']) {
    const y = shichigosanYears(birth, age);
    const extra = sex === 'boy' && age === 3 ? '(男の子の3歳は地域や家による)' : '';
    out.push({ id: 'kazoe' + age, kind: 'shichi', title: `七五三 ${age}歳(数え年)`, date: `${y.kazoe}-11-15`, note: '11月15日。前後の土日や10〜11月に行う家が多い' + extra, age, basis: 'kazoe' });
    out.push({ id: 'man' + age, kind: 'shichi', title: `七五三 ${age}歳(満年齢)`, date: `${y.man}-11-15`, note: (y.lateBirthday ? `11月15日にはまだ${age - 1}歳。11月15日の時点で${age}歳とするなら${y.manAt1115}年` : '11月15日。前後の土日や10〜11月に行う家が多い') + extra, age, basis: 'man', alt: y.lateBirthday ? `${y.manAt1115}-11-15` : undefined });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// 七五三の比べ表(すべて使える版)。年ごとに、その年の11/15の満年齢と数え年
export function shichigosanTable(birth, sex = '') {
  const by = Number(birth.slice(0, 4));
  const ages = SHICHIGOSAN_AGES[sex] || SHICHIGOSAN_AGES[''];
  const rows = [];
  for (let y = by + 1; y <= by + 8; y++) {
    const d = `${y}-11-15`;
    const kazoe = kazoeOn(birth, d), man = ageOn(birth, d);
    const marks = [];
    for (const a of ages) {
      if (kazoe === a) marks.push(`数え${a}歳`);
      if (y === by + a) marks.push(`満${a}歳の年`);
    }
    rows.push({ year: y, kazoe, man, marks });
  }
  return rows;
}

// 今日から見て、次の行事と、あと何日か
export function nextUp(list, today) {
  const f = list.filter((e) => e.date >= today);
  return f.length ? { ...f[0], left: diffDays(today, f[0].date) } : null;
}
