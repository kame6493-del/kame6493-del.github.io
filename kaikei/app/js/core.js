// はじめての会計係: 計算と決まり(画面に触らない。node の試験でも読む)
// 会計の書き方は任意団体には決まった基準が無いので、ここの形は「一般的な例」。税の判断はしない。

export const FREE_ORGS = 1; // 無料で持てる団体の数

export const KINDS = ['PTA', '子ども会', '自治会・町内会', 'その他'];

// 新しく団体を作る時の予算の項目(一般的な例)。あとから名前・金額・並びを変えられる
export const DEFAULT_ITEMS = {
  PTA: { in: ['会費', '寄付金', '雑収入'], out: ['事業費', '研修費', '会議費', '通信費', '消耗品費', '慶弔費', '予備費'] },
  '子ども会': { in: ['会費', '助成金', '寄付金', '雑収入'], out: ['行事費', '育成会費・上部団体会費', '保険料', '消耗品費', '慶弔費', '予備費'] },
  '自治会・町内会': { in: ['会費', '助成金', '雑収入'], out: ['行事費', '防犯・防災費', '会議費', '消耗品費', '慶弔費', '予備費'] },
  'その他': { in: ['会費', '雑収入'], out: ['活動費', '消耗品費', '通信費', '予備費'] },
};

// 領収書が出ない時の理由(支払証明の選び肢。一般的な例)
export const PROOF_REASONS = ['自動販売機・券売機', '交通機関(電車・バス)', '慶弔(香典・お祝い)', '領収書をなくした', 'お店が領収書を出さない', 'その他'];

let _n = 0;
export function uid() { return Date.now().toString(36) + (++_n).toString(36) + Math.random().toString(36).slice(2, 6); }
export function toInt(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : 0;
  const s = String(v == null ? '' : v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[,，円¥\s]/g, '').replace(/[−ー－]/g, '-');
  const n = parseInt(s, 10); return Number.isFinite(n) ? n : 0;
}
export function yen(n) { return toInt(n).toLocaleString('ja-JP'); }
// 帳票の差額: マイナスは △ を付ける(一般的な書き方)
export function yenSigned(n) { n = toInt(n); return n < 0 ? '△' + yen(-n) : yen(n); }
export function todayStr(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function pad2(n) { return String(n).padStart(2, '0'); }

// ---- 年度 ----
// startYear 年 startMonth 月 1日 〜 12か月後の前の日
export function period(year) {
  const y = toInt(year.startYear), m = toInt(year.startMonth) || 4;
  const ey = m === 1 ? y : y + 1, em = m === 1 ? 12 : m - 1;
  const last = new Date(ey, em, 0).getDate();
  return { start: `${y}-${pad2(m)}-01`, end: `${ey}-${pad2(em)}-${pad2(last)}` };
}
export function months(year) { // ['2026-04', ... '2027-03']
  const out = []; let y = toInt(year.startYear), m = toInt(year.startMonth) || 4;
  for (let i = 0; i < 12; i++) { out.push(`${y}-${pad2(m)}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
export function inPeriod(year, date) { const p = period(year); return !!date && date >= p.start && date <= p.end; }

// 和暦(令和だけ。2019年5月より前の日付は西暦のまま)
export function wareki(dateOrYear, { day = true } = {}) {
  if (typeof dateOrYear === 'number') { const r = dateOrYear - 2018; return r >= 1 ? `令和${r === 1 ? '元' : r}年` : `${dateOrYear}年`; }
  const [y, m, d] = String(dateOrYear || '').split('-').map(Number);
  if (!y) return '';
  const r = y - 2018;
  const ys = r >= 1 && (y > 2019 || m >= 5) ? `令和${r === 1 ? '元' : r}年` : `${y}年`;
  return day ? `${ys}${m}月${d}日` : `${ys}${m}月`;
}
export function fyLabel(year, era = 'wa') {
  const y = toInt(year.startYear);
  return era === 'wa' ? `${wareki(y)}度`.replace('年度', '年度') : `${y}年度`;
}
export function dateLabel(date, era = 'wa') {
  if (!date) return '';
  if (era === 'wa') return wareki(date);
  const [y, m, d] = date.split('-').map(Number); return `${y}年${m}月${d}日`;
}

// ---- 団体と年度を作る ----
export function newYear({ startYear, startMonth = 4, carryIn = 0, kind = 'PTA', items = null } = {}) {
  const base = items || DEFAULT_ITEMS[kind] || DEFAULT_ITEMS['その他'];
  const mk = (side, name, amount = 0, note = '') => ({ id: uid(), side, name, amount: toInt(amount), note });
  const budget = items ? items.map(it => ({ id: uid(), side: it.side, name: it.name, amount: toInt(it.amount), note: '' }))
    : [...base.in.map(n => mk('in', n)), ...base.out.map(n => mk('out', n))];
  return { id: uid(), startYear: toInt(startYear), startMonth: toInt(startMonth) || 4, carryIn: toInt(carryIn), carryBudget: toInt(carryIn), budget, entries: [], checks: {}, sign: { reportDate: '', president: '', treasurer: '', auditors: ['', ''], auditDate: '' } };
}
export function newOrg({ name, kind = 'PTA', startYear, startMonth = 4, carryIn = 0 }) {
  const y = newYear({ startYear, startMonth, carryIn, kind });
  return { id: uid(), name: String(name || '').trim() || '会計', kind, years: [y], currentYearId: y.id, memo: { bank: '', seal: '', schedule: '', other: '' } };
}
export function canAddOrg(owned, count) { return !!owned || count < FREE_ORGS; }

// 次の年度を作る: 予算の項目(名前・金額)を写し、繰越金は今年度の残高
export function nextYear(org, year) {
  const t = totals(year);
  const items = year.budget.map(b => ({ side: b.side, name: b.name, amount: b.amount }));
  const ny = newYear({ startYear: toInt(year.startYear) + 1, startMonth: year.startMonth, carryIn: t.balance, items });
  return ny;
}

// ---- 入出金 ----
export function validateEntry(e, year) {
  const errs = {};
  if (!e.date || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) errs.date = '日付を入れてください';
  if (!e.itemId || !year.budget.some(b => b.id === e.itemId && b.side === e.side)) errs.itemId = '項目を選んでください';
  if (!(toInt(e.amount) > 0)) errs.amount = '金額を入れてください';
  if (e.side === 'out' && e.noReceipt && !(e.proof && String(e.proof.payee || '').trim())) errs.payee = '支払先を入れてください';
  return errs;
}
// 次の領収書の番号(出金のうち、番号が数字の物の最大 + 1)
export function nextReceiptNo(year) {
  let mx = 0;
  for (const e of year.entries) if (e.side === 'out') { const n = parseInt(String(e.receiptNo || '').replace(/[^0-9]/g, ''), 10); if (n > mx) mx = n; }
  return String(mx + 1);
}
export function upsertEntry(year, e, now = Date.now()) {
  const i = year.entries.findIndex(x => x.id === e.id);
  const rec = { ...e, amount: toInt(e.amount), updatedAt: now };
  if (!e.noReceipt) delete rec.proof;
  if (i >= 0) { year.entries[i] = { ...year.entries[i], ...rec }; if (!e.noReceipt) delete year.entries[i].proof; }
  else year.entries.push({ ...rec, id: e.id || uid(), createdAt: now });
  return year;
}
export function removeEntry(year, id) { year.entries = year.entries.filter(e => e.id !== id); return year; }
export function sortEntries(list) {
  return [...list].sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.side === b.side ? 0 : a.side === 'in' ? -1 : 1) || (a.createdAt || 0) - (b.createdAt || 0));
}

// ---- 予算の項目 ----
export function addItem(year, side, name) { const it = { id: uid(), side, name: String(name || '').trim() || '新しい項目', amount: 0, note: '' }; year.budget.push(it); return it; }
export function itemUsed(year, id) { return year.entries.some(e => e.itemId === id); }
export function removeItem(year, id) { if (itemUsed(year, id)) return false; year.budget = year.budget.filter(b => b.id !== id); return true; }
export function moveItem(year, id, dir) {
  const i = year.budget.findIndex(b => b.id === id); if (i < 0) return;
  const side = year.budget[i].side; let j = i + dir;
  while (j >= 0 && j < year.budget.length && year.budget[j].side !== side) j += dir;
  if (j < 0 || j >= year.budget.length) return;
  const t = year.budget[i]; year.budget[i] = year.budget[j]; year.budget[j] = t;
}

// ---- 集計 ----
export function totals(year) {
  let inn = 0, out = 0;
  for (const e of year.entries) { if (e.side === 'in') inn += toInt(e.amount); else out += toInt(e.amount); }
  const carry = toInt(year.carryIn);
  return { carry, in: inn, out, inTotal: carry + inn, balance: carry + inn - out };
}
// 決算報告書の行。収入の差額 = 決算 − 予算、支出の差額 = 予算 − 決算(残り。マイナスは超えた分)
export function reportRows(year) {
  const act = {};
  for (const e of year.entries) act[e.itemId] = (act[e.itemId] || 0) + toInt(e.amount);
  const incomes = [{ id: 'carry', name: '前年度繰越金', budget: toInt(year.carryBudget ?? year.carryIn), actual: toInt(year.carryIn), note: year.carryNote || '' }];
  const expenses = [];
  for (const b of year.budget) {
    const r = { id: b.id, name: b.name, budget: toInt(b.amount), actual: act[b.id] || 0, note: b.note || '' };
    (b.side === 'in' ? incomes : expenses).push(r);
  }
  for (const r of incomes) r.diff = r.actual - r.budget;
  for (const r of expenses) { r.diff = r.budget - r.actual; r.over = r.actual > r.budget; r.rate = r.budget > 0 ? r.actual / r.budget : (r.actual > 0 ? Infinity : 0); }
  const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
  const inT = { budget: sum(incomes, 'budget'), actual: sum(incomes, 'actual') }; inT.diff = inT.actual - inT.budget;
  const outT = { budget: sum(expenses, 'budget'), actual: sum(expenses, 'actual') }; outT.diff = outT.budget - outT.actual;
  return { incomes, expenses, inT, outT, nextCarry: inT.actual - outT.actual, budgetGap: inT.budget - outT.budget };
}

// 月ごとの残高。checks[YYYY-MM] に通帳・手元の現金を足した実際の残高を入れると、帳簿との差が出る
export function monthly(year) {
  let bal = toInt(year.carryIn);
  const ms = months(year), p = period(year);
  const rows = ms.map(ym => {
    let inn = 0, out = 0;
    for (const e of year.entries) if (String(e.date).slice(0, 7) === ym) { if (e.side === 'in') inn += toInt(e.amount); else out += toInt(e.amount); }
    const open = bal; bal = bal + inn - out;
    const c = year.checks && year.checks[ym];
    const has = c !== undefined && c !== null && c !== '';
    return { ym, open, in: inn, out, close: bal, actual: has ? toInt(c) : null, gap: has ? toInt(c) - bal : null };
  });
  const outside = year.entries.filter(e => !e.date || e.date < p.start || e.date > p.end);
  return { rows, outside };
}

// 出納帳(日付順・残高つき)
export function ledger(year) {
  let bal = toInt(year.carryIn);
  const names = Object.fromEntries(year.budget.map(b => [b.id, b.name]));
  return sortEntries(year.entries).map(e => {
    bal += e.side === 'in' ? toInt(e.amount) : -toInt(e.amount);
    return { ...e, itemName: names[e.itemId] || '(消えた項目)', balance: bal };
  });
}

// 総会・監査の前に見ておく所(一般的な例)
export function checklist(year) {
  const out = [];
  const R = reportRows(year), M = monthly(year);
  const over = R.expenses.filter(r => r.over);
  if (over.length) out.push({ level: 'warn', text: `予算を超えた項目が${over.length}つあります(${over.map(r => r.name).join('・')})。備考に理由を書いておくと、総会で聞かれた時に答えやすくなります。`, kind: 'over', ids: over.map(r => r.id) });
  const noNo = year.entries.filter(e => e.side === 'out' && !e.noReceipt && !String(e.receiptNo || '').trim());
  if (noNo.length) out.push({ level: 'warn', text: `領収書の番号が空の出金が${noNo.length}件あります。`, kind: 'receipt' });
  const nums = {}; for (const e of year.entries) if (e.side === 'out' && String(e.receiptNo || '').trim()) { const k = String(e.receiptNo).trim(); nums[k] = (nums[k] || 0) + 1; }
  const dup = Object.keys(nums).filter(k => nums[k] > 1);
  if (dup.length) out.push({ level: 'warn', text: `同じ領収書の番号が2回以上使われています(${dup.slice(0, 5).join('・')})。`, kind: 'dup' });
  if (M.outside.length) out.push({ level: 'warn', text: `年度の外の日付の入出金が${M.outside.length}件あります。`, kind: 'outside' });
  const gaps = M.rows.filter(r => r.gap !== null && r.gap !== 0);
  if (gaps.length) out.push({ level: 'warn', text: `通帳・現金の残高と帳簿が合わない月があります(${gaps.map(r => toInt(r.ym.slice(5)) + '月').join('・')})。`, kind: 'gap' });
  if (R.budgetGap !== 0) out.push({ level: 'info', text: `予算の収入合計と支出合計が ${yen(Math.abs(R.budgetGap))}円 ずれています。予備費で合わせる形が多く見られます。`, kind: 'budget' });
  const proofs = year.entries.filter(e => e.noReceipt).length;
  if (proofs) out.push({ level: 'info', text: `領収書の無い支払いが${proofs}件あります。支払証明書を作って、領収書と一緒に綴じておくと監査で確かめやすくなります。`, kind: 'proof' });
  return out;
}

// ---- 引き継ぎ・バックアップのファイル ----
export const APP_ID = 'hajimete-kaikei';
export function handoverFile(org, now = new Date()) {
  return { app: APP_ID, type: 'handover', version: 1, exportedAt: now.toISOString(), org };
}
export function backupFile(data, now = new Date()) {
  return { app: APP_ID, type: 'backup', version: 1, exportedAt: now.toISOString(), data };
}
function okOrg(o) { return o && typeof o.name === 'string' && Array.isArray(o.years) && o.years.every(y => Array.isArray(y.budget) && Array.isArray(y.entries)); }
// ファイルを読む。{ type:'handover', org } か { type:'backup', data }。違えば Error
export function readFile(text) {
  let j; try { j = JSON.parse(text); } catch (e) { throw new Error('このアプリのファイルではありません'); }
  if (!j || j.app !== APP_ID) throw new Error('このアプリのファイルではありません');
  if (j.type === 'handover' && okOrg(j.org)) return { type: 'handover', org: j.org, exportedAt: j.exportedAt };
  if (j.type === 'backup' && j.data && Array.isArray(j.data.orgs) && j.data.orgs.every(okOrg)) return { type: 'backup', data: j.data, exportedAt: j.exportedAt };
  throw new Error('ファイルの中身が読めませんでした');
}
// 引き継ぎで受け取った団体を足す。同じ id があれば、受け取った方を別の団体として足す(上書きしない)
export function importOrg(data, org) {
  const o = JSON.parse(JSON.stringify(org));
  if (data.orgs.some(x => x.id === o.id)) o.id = uid();
  if (!o.years.some(y => y.id === o.currentYearId)) o.currentYearId = o.years[o.years.length - 1].id;
  o.memo = { bank: '', seal: '', schedule: '', other: '', ...(o.memo || {}) };
  data.orgs.push(o); data.currentOrgId = o.id;
  return o;
}
export function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || '会計'; }
