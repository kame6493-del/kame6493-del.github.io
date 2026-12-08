// 有給の逆算のカレンダー。退職日から休みを飛ばしてさかのぼり、日ごとに色を付ける。
import { parseDate, fmt, addDays, isOff } from './timeline.js';
import { HOLIDAYS, HOLIDAY_LAST } from './holidays.js';

/**
 * @param {{retireDate:string, paidLeft:number, offDays?:number[], useHolidays?:boolean, yearEnd?:boolean, handover?:number}} a
 *  yearEnd: 12/29〜1/3 を休みにする(会社による)
 *  handover: 有給の前に確保したい出社日(引き継ぎ)
 * @returns {{lastWork:string, firstPaid:string|null, startHandover:string|null, days:Object<string,'paid'|'work'|'off'|'retire'|'handover'>, holidayMissing:boolean}}
 */
export function paidLeavePlan(a) {
  const offDays = a.offDays ?? [0, 6];
  const holidays = a.useHolidays === false ? [] : Object.keys(HOLIDAYS);
  const extra = [];
  const R = parseDate(a.retireDate);
  if (a.yearEnd) {
    for (let y = R.getUTCFullYear() - 1; y <= R.getUTCFullYear(); y++) {
      for (const md of ['12-29', '12-30', '12-31']) extra.push(y + '-' + md);
      for (const md of ['01-01', '01-02', '01-03']) extra.push((y + 1) + '-' + md);
    }
  }
  const opts = { offDays, holidays: holidays.concat(extra) };
  const days = {};
  let d = R, left = a.paidLeft || 0, firstPaid = null;
  while (left > 0) {
    if (isOff(d, opts)) days[fmt(d)] = 'off';
    else { days[fmt(d)] = 'paid'; firstPaid = fmt(d); left--; }
    d = addDays(d, -1);
  }
  while (isOff(d, opts)) { days[fmt(d)] = 'off'; d = addDays(d, -1); }
  const lastWork = fmt(d);
  days[lastWork] = 'work';
  let startHandover = null;
  let h = a.handover || 0, e = d;
  while (h > 0) {
    if (!isOff(e, opts)) { if (fmt(e) !== lastWork) days[fmt(e)] = 'handover'; startHandover = fmt(e); h--; }
    else days[fmt(e)] = 'off';
    e = addDays(e, -1);
  }
  if (!(a.paidLeft > 0) && days[fmt(R)] !== 'off') days[fmt(R)] = 'work';
  const holidayMissing = a.useHolidays !== false && fmt(R) > HOLIDAY_LAST;
  return { lastWork, firstPaid, startHandover, days, holidayMissing };
}

// 月ごとのカレンダーの枠(日曜始まり)。plan.days の色を付けて返す
export function monthGrid(year, month, plan) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const n = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < first.getUTCDay(); i++) cells.push(null);
  for (let dd = 1; dd <= n; dd++) {
    const s = year + '-' + String(month).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    const wd = (first.getUTCDay() + dd - 1) % 7;
    cells.push({ date: s, day: dd, wd, holiday: HOLIDAYS[s] || null, kind: plan.days[s] || null });
  }
  return cells;
}
