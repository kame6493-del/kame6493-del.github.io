// はじめての会計係(PTA・子ども会・自治会の会計)。データは端末の中だけ。ログインなし・広告なし。
// 会計の形は任意団体の一般的な例。税の判断はしない。
import { KINDS, PROOF_REASONS, FREE_ORGS, uid, toInt, yen, yenSigned, todayStr, period, months, inPeriod, fyLabel, dateLabel, newOrg, canAddOrg, nextYear, validateEntry, nextReceiptNo, upsertEntry, removeEntry, addItem, itemUsed, removeItem, moveItem, totals, reportRows, monthly, ledger, checklist, handoverFile, readFile, importOrg, safeName } from './core.js';
import { load, save, backupText } from './store.js';
import { createPurchase } from './purchase.js';
import { I } from './icons.js';
import { getAppHTML, wireGetApp, injectGetAppCss } from './getapp.js';

const CFG = window.KK_CONFIG || {};
const VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let D = load();
const P = createPurchase();
const S = { route: !D.seenIntro ? 'intro' : D.orgs.length ? 'home' : 'setup', introStep: 0, edit: null, ledgerMonth: '', reportTab: 'table', back: 'home', buyReason: '' };
window.__KK = { get D() { return D; }, S, P, render: () => render(), setData: d => { D = d; persist(); render(); } };

function persist() { save(D); }
function owned() { return !!P.owned; }
function org() { return D.orgs.find(o => o.id === D.currentOrgId) || D.orgs[0] || null; }
function year() { const o = org(); return o ? (o.years.find(y => y.id === o.currentYearId) || o.years[o.years.length - 1]) : null; }
function era() { return D.era || 'wa'; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
function go(route, extra = {}) { Object.assign(S, extra); S.route = route; render(); window.scrollTo(0, 0); }
function isApp() { return P.isApp(); }
function applyFont() { document.documentElement.style.setProperty('--fs', String(D.fontScale || 1)); }

function bar(title, { back = null, right = '' } = {}) {
  return `<header class="bar">${back ? `<button class="icon-btn" data-act="back" data-to="${back}" aria-label="もどる">${I.back}</button>` : ''}<h1>${title}</h1>${right}</header>`;
}
function nav(on) {
  const t = (k, ic, label) => `<button class="${on === k ? 'on' : ''}" data-act="go" data-to="${k}" ${on === k ? 'aria-current="page"' : ''}>${ic}<span>${label}</span></button>`;
  return `<nav class="nav">${t('home', I.home, 'ホーム')}${t('ledger', I.book, '出納帳')}${t('report', I.doc, '報告書')}${t('budget', I.pie, '予算')}${t('settings', I.gear, '設定')}</nav>`;
}
const lockMark = () => owned() ? '' : `<span class="lock">${isApp() ? 'すべて使える版' : 'アプリ版'}</span>`;

// ---------- はじめの説明 ----------
function vIntro() {
  const steps = [
    ['入れたお金を、あとから何度でも直せます', '日付・項目・金額・摘要・領収書の番号を入れるだけ。まちがえた所は押して直します。領収書が無い支払いは「支払証明」の欄に。', 'intro1.png'],
    ['予算と比べて、残りと超えた所が見えます', '項目ごとの合計と、月ごとの残高。通帳と現金の残高を入れると、帳簿と合っているか確かめられます。', 'intro2.png'],
    ['決算報告書と、次の人への引き継ぎまで', '予算額・決算額・差額・備考と監査の署名欄の入った決算報告書を PDF に。引き継ぎのファイルを次の会計さんに渡せます。', 'intro3.png'],
  ];
  const [t, d, img] = steps[S.introStep];
  return `<div class="intro">
    <div class="intro-art"><img src="img/${img}" alt="" onerror="this.style.display='none'"></div>
    <div class="dots">${steps.map((_, i) => `<i class="${i === S.introStep ? 'on' : ''}"></i>`).join('')}</div>
    <h2>${t}</h2><p>${d}</p>
    <div class="intro-btns">
      <button class="btn" data-act="intro-next">${S.introStep < 2 ? '次へ' : 'はじめる'}</button>
      ${S.introStep < 2 ? '<button class="link" data-act="intro-skip">とばす</button>' : ''}
    </div>
    <p class="note center">データはこの端末の中だけに保存します。ログインはありません。</p>
  </div>`;
}

// ---------- 団体を作る ----------
function vSetup() {
  const now = new Date(); const fy = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
  const first = !D.orgs.length;
  const imp = `<button class="btn sub" data-act="import-pick">${I.baton} 前の会計さんの引き継ぎファイルを読み込む</button>`;
  return `${bar(first ? 'はじめに' : '団体を足す', { back: first ? null : 'orgs' })}<div class="body">
    <div class="card soft"><p><b>会計をする団体を1つ作ります。</b>名前・種類・年度は、あとから変えられます。</p></div>
    <div class="field"><label for="s-name">団体の名前</label><input id="s-name" type="text" maxlength="40" placeholder="例: さくら小学校PTA" autocomplete="off"></div>
    <div class="field"><label>種類</label><div class="chips" role="radiogroup">${KINDS.map((k, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-act="kind" data-k="${esc(k)}" role="radio" aria-checked="${i === 0}">${esc(k)}</button>`).join('')}</div>
      <small class="hint">種類に合わせて、よく使われる予算の項目を先に入れておきます(一般的な例)。</small></div>
    <div class="row2">
      <div class="field"><label for="s-year">年度のはじめの年</label><select id="s-year">${[fy - 1, fy, fy + 1].map(y => `<option value="${y}" ${y === fy ? 'selected' : ''}>${y}年(${fyLabel({ startYear: y }, 'wa')})</option>`).join('')}</select></div>
      <div class="field"><label for="s-month">はじまりの月</label><select id="s-month">${Array.from({ length: 12 }, (_, i) => i + 1).map(m => `<option value="${m}" ${m === 4 ? 'selected' : ''}>${m}月</option>`).join('')}</select></div>
    </div>
    <div class="field"><label for="s-carry">前の年度からの繰越金</label><div class="box"><input id="s-carry" type="text" inputmode="numeric" placeholder="0"><span class="unit">円</span></div>
      <small class="hint">前の会計さんの決算報告書の「次年度繰越金」の金額です。わからなければ 0 のままで、あとから直せます。</small></div>
    <button class="btn" data-act="setup-save">作る</button>
    ${first ? `<div class="or"><span>または</span></div>${imp}` : ''}
    <input type="file" id="import-file" accept=".json,application/json" hidden>
  </div>`;
}

// ---------- ホーム ----------
function vHome() {
  const o = org(), y = year();
  if (!o || !y) return vSetup();
  const t = totals(y), R = reportRows(y);
  const recent = ledger(y).slice(-5).reverse();
  const top = R.expenses.filter(r => r.budget > 0 || r.actual > 0).slice(0, 8);
  const warn = checklist(y).filter(c => c.level === 'warn');
  return `<header class="bar home-bar"><button class="org-btn" data-act="go" data-to="orgs"><b>${esc(o.name)}</b><span>${fyLabel(y, era())} ${I.chev}</span></button></header>
  <div class="body with-nav">
    <section class="balance">
      <div class="bl-main"><span>いまの残高</span><b>${yenSigned(t.balance)}<small>円</small></b></div>
      <div class="bl-sub"><div><span>収入(繰越金を含む)</span><b>${yen(t.inTotal)}円</b></div><div><span>支出</span><b>${yen(t.out)}円</b></div></div>
    </section>
    <div class="two-btn">
      <button class="btn in" data-act="new" data-side="in">${I.in}入金を入れる</button>
      <button class="btn out" data-act="new" data-side="out">${I.out}出金を入れる</button>
    </div>
    ${warn.length ? `<button class="card warn-card" data-act="go" data-to="report" data-tab="check">${I.warn}<span>見直しておきたい所が${warn.length}つあります</span>${I.chev}</button>` : ''}
    <section class="card"><h3>予算の使い方(支出)</h3>
      ${top.length ? top.map(r => bud(r)).join('') : '<p class="note">予算の項目に金額を入れると、ここに残りが出ます。</p>'}
      <button class="link" data-act="go" data-to="report">予算と決算の表を見る</button>
    </section>
    <section class="card"><h3>最近の入出金</h3>
      ${recent.length ? `<div class="rows">${recent.map(rowHTML).join('')}</div><button class="link" data-act="go" data-to="ledger">出納帳をすべて見る</button>` : '<p class="note">まだありません。上のボタンから入れてください。</p>'}
    </section>
  </div>${nav('home')}`;
}
function bud(r) {
  const pct = r.budget > 0 ? Math.min(100, Math.round(r.actual / r.budget * 100)) : (r.actual > 0 ? 100 : 0);
  return `<div class="bud${r.over ? ' over' : ''}"><div class="bud-t"><span>${esc(r.name)}</span><span>${r.over ? `<em>${yen(-r.diff)}円 超え</em>` : `残り ${yen(r.diff)}円`}</span></div>
    <div class="meter"><i style="width:${pct}%"></i></div><small>${yen(r.actual)} / ${yen(r.budget)}円</small></div>`;
}
function rowHTML(e) {
  const md = String(e.date || '').slice(5).replace('-', '/').replace(/^0/, '').replace('/0', '/');
  return `<button class="row" data-act="edit" data-id="${e.id}">
    <span class="r-date">${md}</span>
    <span class="r-main"><b>${esc(e.itemName)}</b><small>${esc(e.memo || '')}${e.side === 'out' ? (e.noReceipt ? ' <i class="tag">支払証明</i>' : e.receiptNo ? ` <i class="tag plain">No.${esc(e.receiptNo)}</i>` : '') : ''}</small></span>
    <span class="r-amt ${e.side}">${e.side === 'in' ? '+' : '−'}${yen(e.amount)}<small>残 ${yenSigned(e.balance)}</small></span></button>`;
}

// ---------- 入出金を入れる・直す ----------
function blankEntry(side) {
  const y = year(); const first = y.budget.find(b => b.side === side);
  const today = todayStr(); const p = period(y);
  return { id: null, side, date: inPeriod(y, today) ? today : (today < p.start ? p.start : p.end), itemId: first ? first.id : '', amount: '', memo: '', receiptNo: side === 'out' ? nextReceiptNo(y) : '', noReceipt: false, proof: { payee: '', reason: PROOF_REASONS[0], reasonNote: '' } };
}
function vEntry() {
  const y = year(), e = S.edit, errs = S.errs || {};
  const items = y.budget.filter(b => b.side === e.side);
  const out = e.side === 'out';
  const warnDate = e.date && !inPeriod(y, e.date);
  return `${bar(e.id ? '入出金を直す' : out ? '出金を入れる' : '入金を入れる', { back: S.back || 'home' })}<div class="body">
    <div class="seg" role="radiogroup"><button class="${!out ? 'on in' : ''}" data-act="side" data-side="in" role="radio" aria-checked="${!out}">入金</button><button class="${out ? 'on out' : ''}" data-act="side" data-side="out" role="radio" aria-checked="${out}">出金</button></div>
    <div class="field${errs.date ? ' err' : ''}"><label for="e-date">日付</label><input id="e-date" type="date" value="${esc(e.date)}">${errs.date ? `<small class="msg">${errs.date}</small>` : warnDate ? '<small class="msg">この年度の外の日付です</small>' : ''}</div>
    <div class="field${errs.itemId ? ' err' : ''}"><label for="e-item">項目</label><select id="e-item">${items.map(b => `<option value="${b.id}" ${b.id === e.itemId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>${errs.itemId ? `<small class="msg">${errs.itemId}</small>` : ''}
      <button class="link small" data-act="go-budget-from-entry">項目を足す・名前を変える</button></div>
    <div class="field${errs.amount ? ' err' : ''}"><label for="e-amount">金額</label><div class="box big"><input id="e-amount" type="text" inputmode="numeric" value="${e.amount === '' ? '' : yen(e.amount)}" placeholder="0"><span class="unit">円</span></div>${errs.amount ? `<small class="msg">${errs.amount}</small>` : ''}</div>
    <div class="field"><label for="e-memo">摘要(何のお金か)</label><input id="e-memo" type="text" maxlength="60" value="${esc(e.memo)}" placeholder="${out ? '例: 運動会の景品(文具店)' : '例: 4月分 会費 120世帯'}"></div>
    ${out ? `<div class="field"><label for="e-no">領収書の番号</label><input id="e-no" type="text" maxlength="12" value="${esc(e.receiptNo)}" inputmode="numeric" ${e.noReceipt ? 'placeholder="支払証明の番号"' : ''}>
        <small class="hint">領収書の右上などに同じ番号を書いて、番号の順に貼っておくと監査で探しやすくなります。</small></div>
      <label class="check"><input type="checkbox" id="e-norec" ${e.noReceipt ? 'checked' : ''} data-act="norec"><span>領収書が無い(支払証明で残す)</span></label>
      ${e.noReceipt ? `<div class="card soft proof">
        <div class="field${errs.payee ? ' err' : ''}"><label for="e-payee">支払先</label><input id="e-payee" type="text" maxlength="40" value="${esc(e.proof.payee)}" placeholder="例: 〇〇交通(バス)">${errs.payee ? `<small class="msg">${errs.payee}</small>` : ''}</div>
        <div class="field"><label for="e-reason">領収書が無い理由</label><select id="e-reason">${PROOF_REASONS.map(r => `<option ${r === e.proof.reason ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>
        <div class="field"><label for="e-rnote">理由のくわしく(なくてもよい)</label><input id="e-rnote" type="text" maxlength="40" value="${esc(e.proof.reasonNote)}"></div>
        <p class="note">報告書の画面から、支払証明書(支払った人と確かめた人の署名欄つき)を PDF で作れます。</p></div>` : ''}` : ''}
    <button class="btn" data-act="entry-save">${e.id ? '直した内容で保存' : '保存する'}</button>
    ${!e.id ? `<button class="btn sub" data-act="entry-save-next">保存して、続けて入れる</button>` : `<button class="btn danger-ghost" data-act="entry-del">${I.trash} この入出金を消す</button>`}
  </div>`;
}
function readEntryForm() {
  const e = S.edit;
  const v = id => { const el = $('#' + id); return el ? el.value : undefined; };
  e.date = v('e-date') ?? e.date; e.itemId = v('e-item') ?? e.itemId;
  const a = v('e-amount'); if (a !== undefined) e.amount = a.trim() === '' ? '' : toInt(a);
  e.memo = (v('e-memo') ?? e.memo).trim();
  if (e.side === 'out') {
    e.receiptNo = (v('e-no') ?? e.receiptNo ?? '').trim();
    const nr = $('#e-norec'); if (nr) e.noReceipt = nr.checked;
    if (e.noReceipt) { e.proof = { payee: (v('e-payee') ?? e.proof.payee ?? '').trim(), reason: v('e-reason') ?? e.proof.reason, reasonNote: (v('e-rnote') ?? e.proof.reasonNote ?? '').trim() }; }
  }
  return e;
}
function saveEntry(next) {
  const y = year(), e = readEntryForm();
  const errs = validateEntry(e, y);
  if (Object.keys(errs).length) { S.errs = errs; render(); const f = document.querySelector('.field.err input, .field.err select'); if (f) f.focus(); return; }
  S.errs = null;
  const isNew = !e.id;
  const rec = { ...e }; if (!rec.id) rec.id = uid();
  if (rec.side === 'in') { delete rec.proof; rec.noReceipt = false; }
  upsertEntry(y, rec); persist();
  toast(isNew ? '保存しました' : '直しました');
  if (next) { const n = blankEntry(e.side); n.date = e.date; n.itemId = e.itemId; S.edit = n; render(); window.scrollTo(0, 0); const a = $('#e-amount'); if (a) a.focus(); }
  else go(S.back === 'ledger' ? 'ledger' : 'home');
}

// ---------- 出納帳 ----------
function vLedger() {
  const y = year(); if (!y) return vSetup();
  const all = ledger(y);
  const list = S.ledgerMonth ? all.filter(e => String(e.date).slice(0, 7) === S.ledgerMonth) : all;
  const ms = months(y);
  return `${bar('出納帳')}<div class="body with-nav">
    <div class="month-chips"><button class="chip${!S.ledgerMonth ? ' on' : ''}" data-act="lmonth" data-m="">すべて</button>${ms.map(m => `<button class="chip${S.ledgerMonth === m ? ' on' : ''}" data-act="lmonth" data-m="${m}">${toInt(m.slice(5))}月</button>`).join('')}</div>
    <div class="row carry"><span class="r-date"></span><span class="r-main"><b>前年度繰越金</b><small>${dateLabel(period(y).start, era())}</small></span><span class="r-amt in">${yen(y.carryIn)}</span></div>
    ${list.length ? `<div class="rows">${list.map(rowHTML).join('')}</div>` : '<div class="empty">この月の入出金はありません。</div>'}
    <p class="note">押すと直せます。日付の順に並び、右の小さい数字はその時点の残高です。</p>
    <div class="fab-wrap"><button class="btn in small" data-act="new" data-side="in">${I.plus}入金</button><button class="btn out small" data-act="new" data-side="out">${I.plus}出金</button></div>
  </div>${nav('ledger')}`;
}

// ---------- 予算 ----------
function vBudget() {
  const y = year(); if (!y) return vSetup();
  const R = reportRows(y);
  const side = (sd, title) => {
    const items = y.budget.filter(b => b.side === sd);
    return `<section class="card"><h3>${title}</h3>
      ${sd === 'in' ? `<div class="bitem fixed"><span class="bn">前年度繰越金</span><div class="box sm"><input data-carry="budget" type="text" inputmode="numeric" value="${yen(y.carryBudget ?? y.carryIn)}" aria-label="前年度繰越金の予算額"><span class="unit">円</span></div></div>` : ''}
      ${items.map((b, i) => `<div class="bitem" data-id="${b.id}">
        <input class="bn-in" data-name="${b.id}" type="text" maxlength="24" value="${esc(b.name)}" aria-label="項目の名前">
        <div class="box sm"><input data-amt="${b.id}" type="text" inputmode="numeric" value="${b.amount ? yen(b.amount) : ''}" placeholder="0" aria-label="${esc(b.name)}の予算額"><span class="unit">円</span></div>
        <div class="bops"><button class="icon-btn sm" data-act="bmove" data-id="${b.id}" data-dir="-1" aria-label="上へ" ${i === 0 ? 'disabled' : ''}>${I.up}</button><button class="icon-btn sm" data-act="bmove" data-id="${b.id}" data-dir="1" aria-label="下へ" ${i === items.length - 1 ? 'disabled' : ''}>${I.down}</button><button class="icon-btn sm" data-act="bdel" data-id="${b.id}" aria-label="消す">${I.trash}</button></div>
      </div>`).join('')}
      <button class="btn sub small" data-act="badd" data-side="${sd}">${I.plus} 項目を足す</button>
      <div class="btotal"><span>合計</span><b>${yen(sd === 'in' ? R.inT.budget : R.outT.budget)}円</b></div>
    </section>`;
  };
  const gap = R.budgetGap;
  return `${bar('予算', { right: `<span class="bar-sub">${fyLabel(y, era())}</span>` })}<div class="body with-nav">
    <div class="card soft"><p>総会で決まった予算を入れます。入れた金額は、その場で保存されます。</p></div>
    ${side('in', '収入の部')}
    ${side('out', '支出の部')}
    <div class="card ${gap === 0 ? 'ok-card' : 'soft'}"><p>${gap === 0 ? `${I.check} 収入と支出の予算の合計が合っています。` : `収入の予算は支出の予算より <b>${yen(Math.abs(gap))}円 ${gap > 0 ? '多い' : '少ない'}</b>です。予備費で合わせる形が多く見られます(一般的な例)。`}</p></div>
  </div>${nav('budget')}`;
}
function readBudgetInputs() {
  const y = year(); if (!y || S.route !== 'budget') return;
  document.querySelectorAll('[data-name]').forEach(el => { const b = y.budget.find(x => x.id === el.dataset.name); if (b) b.name = el.value.trim() || b.name; });
  document.querySelectorAll('[data-amt]').forEach(el => { const b = y.budget.find(x => x.id === el.dataset.amt); if (b) b.amount = toInt(el.value); });
  const c = document.querySelector('[data-carry=budget]'); if (c) y.carryBudget = toInt(c.value);
}

// ---------- 報告書(予算と決算・月ごとの残高・見直し・PDF) ----------
function vReport() {
  const y = year(), o = org(); if (!y) return vSetup();
  const R = reportRows(y);
  const tab = S.reportTab;
  const tabs = `<div class="tabs" role="tablist">${[['table', '決算の表'], ['month', '月の残高'], ['check', '見直し'], ['print', 'PDF']].map(([k, t]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="rtab" data-tab="${k}">${t}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'table') {
    const tbl = (title, rows, tot, isIn) => `<h3 class="tt">${title}</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>科目</th><th>予算額</th><th>決算額</th><th>差額</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${!isIn && r.over ? 'over' : ''}"><td>${esc(r.name)}${r.note ? `<small>${esc(r.note)}</small>` : ''}</td><td>${yen(r.budget)}</td><td>${yen(r.actual)}</td><td>${yenSigned(r.diff)}</td></tr>`).join('')}
      <tr class="sum"><td>合計</td><td>${yen(tot.budget)}</td><td>${yen(tot.actual)}</td><td>${yenSigned(tot.diff)}</td></tr></tbody></table></div>`;
    body = `${tbl('収入の部', R.incomes, R.inT, true)}${tbl('支出の部', R.expenses, R.outT, false)}
      <div class="card result"><span>収入 ${yen(R.inT.actual)}円 − 支出 ${yen(R.outT.actual)}円</span><b>次年度繰越金 ${yenSigned(R.nextCarry)}円</b></div>
      <p class="note">差額は、収入は決算額 − 予算額、支出は予算額 − 決算額(残り)です。△は、支出では予算を超えた分です。赤い行は予算を超えた項目です。</p>
      <section class="card"><h3>備考(報告書に載ります)</h3><p class="note">予算を超えた理由や、大きく残った理由を短く書いておくと、総会で説明しやすくなります。</p>
        ${[...R.incomes, ...R.expenses].map(r => `<div class="field note-f"><label for="n-${r.id}">${esc(r.name)}${R.expenses.includes(r) && r.over ? ' <em class="red">予算超え</em>' : ''}</label><input id="n-${r.id}" data-note="${r.id}" type="text" maxlength="30" value="${esc(r.note)}"></div>`).join('')}
      </section>`;
  } else if (tab === 'month') {
    const M = monthly(y);
    body = `<p class="note">月末の通帳の残高と手元の現金を足した額を入れると、帳簿の残高と合っているか確かめられます。</p>
      <div class="tbl-wrap"><table class="tbl month"><thead><tr><th>月</th><th>収入</th><th>支出</th><th>帳簿の残高</th><th>通帳+現金</th></tr></thead><tbody>
      ${M.rows.map(r => `<tr class="${r.gap ? 'over' : ''}"><td>${toInt(r.ym.slice(5))}月</td><td>${r.in ? yen(r.in) : ''}</td><td>${r.out ? yen(r.out) : ''}</td><td>${yenSigned(r.close)}</td><td><input data-check="${r.ym}" type="text" inputmode="numeric" value="${r.actual === null ? '' : yen(r.actual)}" aria-label="${toInt(r.ym.slice(5))}月末の通帳と現金" placeholder="—">${r.gap ? `<small class="red">差 ${yenSigned(r.gap)}</small>` : r.actual !== null ? `<small class="okc">${I.check}合う</small>` : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${M.outside.length ? `<div class="card warn-card static">${I.warn}<span>年度の外の日付が${M.outside.length}件あります。出納帳で日付を直してください。</span></div>` : ''}`;
  } else if (tab === 'check') {
    const C = checklist(y);
    body = `${C.length ? C.map(c => `<div class="card ${c.level === 'warn' ? 'warn-card static' : 'soft'}">${c.level === 'warn' ? I.warn : I.info}<span>${esc(c.text)}</span></div>`).join('') : `<div class="card ok-card"><p>${I.check} 気になる所は見つかりませんでした。</p></div>`}
      <section class="card"><h3>監査の前に用意する物(一般的な例)</h3><ul class="plain">
        <li>決算報告書(この画面の「PDF」から)</li><li>出納帳(報告書の PDF の2ページ目から入ります)</li><li>領収書と支払証明書(番号の順に貼った物)</li><li>通帳(年度の終わりの日までの記帳を済ませた物)と手元の現金</li></ul>
        <p class="note">細かな決まりは団体の規約・会則によります。わからない所は、前の会計さんや会長さんに確かめてください。</p></section>`;
  } else {
    const s = y.sign || {}; const au = s.auditors || ['', ''];
    const proofs = y.entries.filter(e => e.side === 'out' && e.noReceipt).length;
    body = `<section class="card"><h3>報告書に入れる名前と日付</h3><p class="note">空のままなら、手書きできる空欄になります。</p>
      <div class="field"><label for="g-date">報告する日</label><input id="g-date" type="date" value="${esc(s.reportDate || '')}"></div>
      <div class="field"><label for="g-tre">会計</label><input id="g-tre" type="text" maxlength="20" value="${esc(s.treasurer || '')}"></div>
      <div class="field"><label for="g-adate">監査の日</label><input id="g-adate" type="date" value="${esc(s.auditDate || '')}"></div>
      <div class="row2"><div class="field"><label for="g-a1">会計監査(1人目)</label><input id="g-a1" type="text" maxlength="20" value="${esc(au[0] || '')}"></div>
      <div class="field"><label for="g-a2">会計監査(2人目)</label><input id="g-a2" type="text" maxlength="20" value="${esc(au[1] || '')}"></div></div>
      <div class="field"><label>年の書き方</label><div class="seg small"><button class="${era() === 'wa' ? 'on' : ''}" data-act="era" data-e="wa">令和</button><button class="${era() === 'sei' ? 'on' : ''}" data-act="era" data-e="sei">西暦</button></div></div>
    </section>
    <button class="card export-card" data-act="pdf-report"><span class="ficon">PDF</span><span class="t"><b>決算報告書と出納帳</b><span>予算額・決算額・差額・備考、会計の報告と監査の署名欄。2ページ目から出納帳。A4 で印刷してそのまま配れます</span></span>${lockMark()}</button>
    <button class="card export-card" data-act="pdf-proof"><span class="ficon">PDF</span><span class="t"><b>支払証明書(${proofs}件)</b><span>領収書の無い支払いを1枚に2件。支払った人と確かめた人の署名欄つき</span></span>${lockMark()}</button>
    <p class="note">報告書の様式は、任意団体でよく使われる一般的な例です。団体で決まった様式がある時は、そちらに合わせてください。</p>`;
  }
  return `${bar('報告書', { right: `<span class="bar-sub">${fyLabel(y, era())}</span>` })}<div class="body with-nav">${tabs}${body}</div>${nav('report')}`;
}
function readReportInputs() {
  const y = year(); if (!y || S.route !== 'report') return;
  document.querySelectorAll('[data-note]').forEach(el => {
    const id = el.dataset.note;
    if (id === 'carry') y.carryNote = el.value.trim(); else { const b = y.budget.find(x => x.id === id); if (b) b.note = el.value.trim(); }
  });
  document.querySelectorAll('[data-check]').forEach(el => { y.checks = y.checks || {}; const v = el.value.trim(); if (v === '' || v === '—') delete y.checks[el.dataset.check]; else y.checks[el.dataset.check] = toInt(v); });
  if ($('#g-tre')) {
    y.sign = { reportDate: $('#g-date').value, treasurer: $('#g-tre').value.trim(), auditDate: $('#g-adate').value, auditors: [$('#g-a1').value.trim(), $('#g-a2').value.trim()] };
  }
}

// ---------- 団体と年度 ----------
function vOrgs() {
  const o = org();
  return `${bar('団体と年度', { back: 'home' })}<div class="body">
    <section class="card"><h3>団体</h3><div class="rows">${D.orgs.map(x => `<button class="row" data-act="org-pick" data-id="${x.id}"><span class="r-main"><b>${esc(x.name)}</b><small>${esc(x.kind)}・${x.years.length}年度分</small></span>${x.id === o.id ? `<span class="pill">${I.check}使用中</span>` : ''}</button>`).join('')}</div>
      <button class="btn sub small" data-act="org-add">${I.plus} 団体を足す ${canAddOrg(owned(), D.orgs.length) ? '' : lockMark()}</button>
      <p class="note">${owned() ? '' : `無料で使える団体は${FREE_ORGS}つです。PTA と子ども会など、2つ以上の会計を持つ時はすべて使える版で。`}</p></section>
    <section class="card"><h3>${esc(o.name)} の設定</h3>
      <div class="field"><label for="o-name">団体の名前</label><input id="o-name" type="text" maxlength="40" value="${esc(o.name)}"></div>
      <div class="field"><label for="o-kind">種類</label><select id="o-kind">${KINDS.map(k => `<option ${k === o.kind ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></div>
      <button class="btn sub small" data-act="org-save">名前と種類を保存</button></section>
    <section class="card"><h3>年度</h3><div class="rows">${o.years.map(y => `<button class="row" data-act="year-pick" data-id="${y.id}"><span class="r-main"><b>${fyLabel(y, era())}</b><small>${dateLabel(period(y).start, era())} 〜 ${dateLabel(period(y).end, era())}・${y.entries.length}件</small></span>${y.id === year().id ? `<span class="pill">${I.check}使用中</span>` : ''}</button>`).join('')}</div>
      <div class="field"><label for="y-carry">${fyLabel(year(), era())}の前年度繰越金(決算額)</label><div class="box"><input id="y-carry" type="text" inputmode="numeric" value="${yen(year().carryIn)}"><span class="unit">円</span></div></div>
      <button class="btn sub small" data-act="carry-save">繰越金を保存</button>
      <button class="btn sub" data-act="year-next">${I.calendar} 次の年度を作る</button>
      <p class="note">次の年度は、予算の項目と金額を写し、今の年度の残高を繰越金にして作ります。今の年度の記録は残ります。</p>
      ${o.years.length > 1 ? `<button class="btn danger-ghost small" data-act="year-del">${I.trash} ${fyLabel(year(), era())}を消す</button>` : ''}
    </section>
    ${D.orgs.length > 1 ? `<button class="btn danger-ghost small" data-act="org-del">${I.trash} ${esc(o.name)}を消す</button>` : ''}
  </div>`;
}

// ---------- 引き継ぎ ----------
function vHandover() {
  const o = org(), m = o.memo || {};
  return `${bar('引き継ぎ', { back: 'settings' })}<div class="body">
    <div class="card soft"><p><b>次の会計さんへ、帳簿をそのまま渡せます。</b>引き継ぎのファイルには、すべての年度の予算・入出金・下の引き継ぎメモが入ります。LINE やメールで送り、相手はこのアプリで読み込みます。</p></div>
    <section class="card"><h3>引き継ぎメモ</h3><p class="note">口座の暗証番号は書かないでください。ファイルは送った相手が開けます。</p>
      <div class="field"><label for="m-bank">通帳・口座(銀行名・支店・名義など)</label><textarea id="m-bank" rows="2" maxlength="200">${esc(m.bank)}</textarea></div>
      <div class="field"><label for="m-seal">印鑑・現金・領収書の置き場所</label><textarea id="m-seal" rows="2" maxlength="200">${esc(m.seal)}</textarea></div>
      <div class="field"><label for="m-sch">1年の流れ(会費を集める月・行事・監査・総会など)</label><textarea id="m-sch" rows="3" maxlength="300">${esc(m.schedule)}</textarea></div>
      <div class="field"><label for="m-oth">そのほか伝えたいこと</label><textarea id="m-oth" rows="3" maxlength="300">${esc(m.other)}</textarea></div>
      <button class="btn sub small" data-act="memo-save">メモを保存</button></section>
    <button class="btn" data-act="handover-export">${I.share} 引き継ぎのファイルを作る ${lockMark()}</button>
    <button class="btn sub" data-act="import-pick">${I.download} 受け取ったファイルを読み込む</button>
    <p class="note">受け取ったファイルの読み込みは、無料のまま使えます。今の団体は消さずに、受け取った団体を足します(無料で持てる団体は${FREE_ORGS}つなので、すでに団体がある時は置き換えるかを聞きます)。</p>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
  </div>`;
}

// ---------- 設定 ----------
function vSettings() {
  const fsLabel = { 1: '標準', 1.12: '大きい', 1.25: 'とても大きい' }[D.fontScale || 1] || '標準';
  const row = (act, ic, t, sub, v = '') => `<button class="set-row" data-act="${act}">${ic}<span class="st">${t}${sub ? `<small>${sub}</small>` : ''}</span><span class="v">${v}${I.chev}</span></button>`;
  const st = P.status;
  return `${bar('設定')}<div class="body with-nav">
    <div class="set-group">
      ${row('go-orgs', I.people, '団体と年度', '団体の切り替え・次の年度・繰越金', '')}
      ${row('go-handover', I.baton, '引き継ぎ', '次の会計さんへファイルで渡す・受け取る')}
    </div>
    <div class="set-group">
      ${row('backup', I.download, 'バックアップを書き出す', 'すべての団体のデータを1つのファイルに')}
      ${row('restore', I.restore, 'バックアップから戻す', '機種変更の時など')}
    </div>
    <div class="set-group">
      ${row('font', I.text, '文字の大きさ', '', fsLabel)}
      ${row('buy', I.key, owned() ? 'すべて使える版(利用中)' : 'すべて使える版・購入を復元', st && st.expires ? `次の更新日 ${new Date(st.expires).toLocaleDateString('ja-JP')}` : '年額プラン')}
      ${row('faq', I.info, 'よくある質問', '')}
      ${row('privacy', I.shield, 'プライバシーについて', 'データは端末の中だけ')}
    </div>
    <p class="note center">はじめての会計係 バージョン ${VERSION}</p>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
  </div>${nav('settings')}`;
}
function vFaq() {
  const qa = [
    ['入れた金額をまちがえました', '出納帳かホームの一覧で、その行を押すと直せます。日付・項目・金額・摘要・領収書の番号、どれでも直せます。消すこともできます。'],
    ['領収書が無い支払いは?', '出金を入れる時に「領収書が無い」に印を付け、支払先と理由を入れます。報告書の画面から支払証明書を PDF で作り、支払った人と確かめた人が署名して、領収書と一緒に綴じておく形がよく見られます。'],
    ['決算報告書の形は決まっていますか?', 'PTA・子ども会・自治会のような任意団体には、法で決まった決算書の様式はありません。このアプリの報告書は、よく使われる一般的な例です。団体の規約・会則や、前の年の報告書の形に合わせてください。'],
    ['差額の向きは?', 'このアプリでは、収入は「決算額 − 予算額」、支出は「予算額 − 決算額」(残り)にしています。支出の△は予算を超えた分です。団体で逆の書き方をしている時は、前の年の報告書に合わせて手で直してください。'],
    ['税金のことは?', 'このアプリは税の判断や助言はしません。団体の税の扱いが気になる時は、税務署などに確かめてください。'],
    ['次の会計さんに渡すには?', '設定の「引き継ぎ」で引き継ぎのファイルを作り、LINE やメールで送ります。相手はこのアプリを入れて「受け取ったファイルを読み込む」を押します。読み込みは無料で使えます。'],
    ['データはどこにありますか?', 'この端末の中だけです。ログインはなく、データを外へ送りません。アプリを消すとデータも消えるので、時々「バックアップを書き出す」で保存してください。'],
  ];
  return `${bar('よくある質問', { back: 'settings' })}<div class="body">${qa.map(([q, a]) => `<details class="card qa"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
}
function vPrivacy() {
  return `${bar('プライバシーについて', { back: 'settings' })}<div class="body">
    <div class="card"><p>入れた団体の名前・予算・入出金・メモは、この端末の中(アプリの保存領域)だけに保存します。作者のサーバーへは送りません。ログインや会員登録はありません。広告はありません。</p>
    <p>アプリ版の購入の確かめには、RevenueCat(購入の管理のサービス)を使います。送るのは購入の記録と、端末ごとの番号だけで、会計のデータは送りません。</p>
    <p>引き継ぎのファイルとバックアップは、あなたが選んだ送り先(LINE・メール・ファイルなど)にだけ渡ります。</p></div>
    <a class="btn sub small" href="${esc(CFG.privacyUrl || '#')}" target="_blank" rel="noopener">${I.external} プライバシーポリシー(全文)</a>
  </div>`;
}

// ---------- 買う画面 ----------
function storeName() { try { return window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios' ? 'App Store' : 'Google Play'; } catch (e) { return 'Google Play'; } }
const FEATS = [['決算報告書の PDF', '予算額・決算額・差額・備考と監査の署名欄。出納帳つきで総会にそのまま', I.doc], ['引き継ぎのファイル', '帳簿と引き継ぎメモを、次の会計さんへそのまま渡せる', I.baton], ['団体をいくつでも', 'PTA と子ども会など、2つ以上の会計を分けて持てる', I.people]];
function vGetApp() {
  injectGetAppCss();
  const heading = { pdf: '決算報告書の PDF はアプリ版で', handover: '引き継ぎのファイルはアプリ版で', org: '2つ目の団体はアプリ版で' }[S.buyReason] || 'アプリ版でできること';
  return `${bar('アプリ版のご案内', { back: S.back || 'home' })}<div class="body getapp" style="--ga:var(--main);--ga-bg:var(--soft)">
    ${getAppHTML(CFG.get || {}, { heading, sub: 'ブラウザ版では、入出金の入力と集計まで使えます。アプリ版の年額プランで、次の3つが使えるようになります。', features: FEATS, qr: 'img/qr_get.png' })}
    <div class="card soft"><p>ブラウザ版の記録は、このブラウザの中に残ります。アプリ版へは、設定の「バックアップを書き出す」で作ったファイルを読み込んで移せます。</p></div>
  </div>`;
}
function vBuy() {
  const app = isApp();
  if (!app && !owned()) return vGetApp();
  const reason = { pdf: '決算報告書・支払証明書の PDF は、すべて使える版の機能です。', handover: '引き継ぎのファイルを作るのは、すべて使える版の機能です。', org: '2つ目からの団体は、すべて使える版で足せます。' }[S.buyReason] || '';
  const st = P.status, sname = storeName();
  const manage = P.manageUrl || (sname === 'App Store' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions?package=jp.kaikeigakari.app');
  const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
  const area = owned()
    ? `<div class="card ok-card"><p><b>年額プランで利用中です。</b>すべての機能が使えます。</p>${st && st.expires ? `<p class="note">${st.willRenew ? '次の更新日' : '使える期限'}: ${ymd(st.expires)}。${st.willRenew ? '' : '自動更新は止まっています。'}</p>` : ''}
        <a class="btn sub small" href="${manage}" target="_blank" rel="noopener">${I.external} 定期購入の画面を開く</a></div>`
    : `<div class="plan on"><span class="pt"><b>年額プラン</b><small>1年ごとに自動で更新</small></span><span class="pp">${P.annual && P.annual.price ? esc(P.annual.price) + '<small>/年</small>' : '準備中'}</span></div>
       <button class="btn" data-act="purchase" ${P.busy || !P.annual ? 'disabled' : ''}>${P.busy ? 'お待ちください' : '年額プランで始める'}</button>
       <button class="link" data-act="restore-purchase">購入を復元(機種変更・入れ直しの時)</button>`;
  return `${bar('すべて使える版', { back: S.back || 'home' })}<div class="body">
    ${reason ? `<div class="card soft"><p>${reason}</p></div>` : ''}
    <ul class="feats">${FEATS.map(([t, d, ic]) => `<li>${ic}<div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ul>
    <p class="note">入出金の入力・直し・集計・予算との比べ・月ごとの残高・バックアップは、購入しなくても使えます。</p>
    ${area}
    ${P.message ? `<p class="note center">${esc(P.message)}</p>` : ''}
    <div class="subinfo">
      <p>年額プランは1年ごとに自動で更新されます。更新日の24時間前までに解約しない限り、${sname} のアカウントに次の1年分が請求されます。</p>
      <p>解約は ${sname} の定期購入の画面からいつでもできます。解約しても、払った期間の終わりまで使えます。アプリを消しても解約にはなりません。解約した後も、入れたデータは消えず、入力と集計は続けて使えます。</p>
      <p class="links"><a href="${esc(CFG.termsUrl || '#')}" target="_blank" rel="noopener">利用規約</a><a href="${esc(CFG.privacyUrl || '#')}" target="_blank" rel="noopener">プライバシーポリシー</a></p>
    </div>
  </div>`;
}

// ---------- ファイル ----------
async function saveFile(name, bytes, mime) {
  const cap = window.Capacitor, Pl = cap && cap.Plugins;
  if (cap && cap.isNativePlatform && cap.isNativePlatform() && Pl && Pl.Filesystem && Pl.Share) {
    let b = ''; const CH = 0x8000; for (let i = 0; i < bytes.length; i += CH) b += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    const w = await Pl.Filesystem.writeFile({ path: name, data: btoa(b), directory: 'CACHE' });
    await Pl.Share.share({ files: [w.uri], dialogTitle: '保存・送る先を選ぶ' });
    return;
  }
  const file = new File([bytes], name, { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const u8 = s => new TextEncoder().encode(s);
function needPaid(reason) { if (owned()) return false; S.back = S.route; go('buy', { buyReason: reason }); return true; }

async function exportReport() {
  if (needPaid('pdf')) return;
  readReportInputs(); persist();
  toast('PDF を作っています');
  const { makeReportPdf } = await import('./report.js');
  const out = await makeReportPdf({ org: org(), year: year(), era: era() });
  await saveFile(`決算報告書_${safeName(org().name)}_${fyLabel(year(), era())}.pdf`, out, 'application/pdf');
}
async function exportProof() {
  if (needPaid('pdf')) return;
  const { makeProofPdf } = await import('./report.js');
  const out = await makeProofPdf({ org: org(), year: year(), era: era() });
  if (!out) { toast('領収書の無い支払いがありません'); return; }
  await saveFile(`支払証明書_${safeName(org().name)}_${fyLabel(year(), era())}.pdf`, out, 'application/pdf');
}
async function exportHandover() {
  if (needPaid('handover')) return;
  saveMemo();
  const f = handoverFile(org());
  await saveFile(`引き継ぎ_${safeName(org().name)}_${todayStr().replace(/-/g, '')}.json`, u8(JSON.stringify(f, null, 1)), 'application/json');
  toast('引き継ぎのファイルを作りました');
}
async function exportBackup() {
  await saveFile(`会計係_バックアップ_${todayStr().replace(/-/g, '')}.json`, u8(backupText(D)), 'application/json');
  toast('バックアップを書き出しました');
}
function pickFile(mode) { S.pickMode = mode; const f = $('#import-file'); if (f) { f.value = ''; f.click(); } }
async function onFile(file) {
  let r; try { r = readFile(await file.text()); } catch (e) { toast(e.message); return; }
  if (r.type === 'backup') {
    if (!confirm(`バックアップ(${r.data.orgs.length}団体)から戻します。いまこの端末にあるデータは、バックアップの中身に置き換わります。よろしいですか?`)) return;
    D = { ...D, ...r.data, seenIntro: true }; persist(); toast('バックアップから戻しました'); go('home'); return;
  }
  // 引き継ぎ
  const name = r.org.name;
  if (D.orgs.length && !canAddOrg(owned(), D.orgs.length)) {
    if (!confirm(`「${name}」を読み込みます。無料で持てる団体は${FREE_ORGS}つなので、いまの「${org().name}」と置き換えます(いまの団体は消えます)。先にバックアップを書き出しておくと安心です。置き換えますか?`)) return;
    D.orgs = [];
  }
  importOrg(D, r.org); D.seenIntro = true; persist();
  toast(`「${name}」を読み込みました`); go('home');
}
function saveMemo() {
  const o = org(); if (!$('#m-bank')) return;
  o.memo = { bank: $('#m-bank').value, seal: $('#m-seal').value, schedule: $('#m-sch').value, other: $('#m-oth').value }; persist();
}

// ---------- 描く ----------
const VIEWS = { intro: vIntro, setup: vSetup, home: vHome, entry: vEntry, ledger: vLedger, budget: vBudget, report: vReport, orgs: vOrgs, handover: vHandover, settings: vSettings, faq: vFaq, privacy: vPrivacy, buy: vBuy };
function render() {
  applyFont();
  const v = VIEWS[S.route] || vHome;
  $('#screen').innerHTML = v();
  document.body.dataset.route = S.route;
  if (S.route === 'buy' && !isApp() && !owned()) wireGetApp($('#screen'), CFG.get || {});
}
// 画面を離れる前に、入れかけの値を残す
function keep() { readBudgetInputs(); readReportInputs(); if (S.route === 'handover') saveMemo(); persist(); }

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'import-file' && t.files && t.files[0]) { onFile(t.files[0]); return; }
  if (S.route === 'budget' && (t.dataset.amt || t.dataset.name || t.dataset.carry)) { readBudgetInputs(); persist(); render(); return; }
  if (S.route === 'report' && (t.dataset.check || t.dataset.note || t.id.startsWith('g-'))) { readReportInputs(); persist(); if (t.dataset.check) render(); return; }
  if (S.route === 'entry' && t.id === 'e-date') { readEntryForm(); render(); }
});
document.addEventListener('focusout', ev => {
  const t = ev.target;
  if (t && (t.dataset.amt !== undefined || t.dataset.check !== undefined || t.id === 'e-amount' || t.id === 's-carry' || t.id === 'y-carry')) { const n = toInt(t.value); if (t.value.trim() !== '' && t.value.trim() !== '—') t.value = yen(n); }
});
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === 'norec') { readEntryForm(); render(); return; }
  if (b.tagName === 'INPUT') return;
  const y = year();
  switch (a) {
    case 'intro-next': if (S.introStep < 2) { S.introStep++; render(); } else { D.seenIntro = true; persist(); go(D.orgs.length ? 'home' : 'setup'); } break;
    case 'intro-skip': D.seenIntro = true; persist(); go(D.orgs.length ? 'home' : 'setup'); break;
    case 'kind': document.querySelectorAll('[data-act=kind]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); break;
    case 'setup-save': {
      const name = $('#s-name').value.trim(); if (!name) { toast('団体の名前を入れてください'); $('#s-name').focus(); return; }
      if (!canAddOrg(owned(), D.orgs.length)) { needPaid('org'); return; }
      const kind = (document.querySelector('[data-act=kind].on') || {}).dataset?.k || 'PTA';
      const o = newOrg({ name, kind, startYear: toInt($('#s-year').value), startMonth: toInt($('#s-month').value), carryIn: toInt($('#s-carry').value) });
      D.orgs.push(o); D.currentOrgId = o.id; D.seenIntro = true; persist(); toast('作りました。次に予算を入れてください'); go('budget'); break;
    }
    case 'back': keep(); go(b.dataset.to || 'home'); break;
    case 'go': keep(); if (b.dataset.tab) S.reportTab = b.dataset.tab; go(b.dataset.to); break;
    case 'go-orgs': go('orgs'); break;
    case 'go-handover': go('handover'); break;
    case 'new': keep(); S.back = S.route === 'ledger' ? 'ledger' : 'home'; S.errs = null; go('entry', { edit: blankEntry(b.dataset.side) }); break;
    case 'edit': { keep(); const e = y.entries.find(x => x.id === b.dataset.id); if (!e) return; S.back = S.route; S.errs = null; go('entry', { edit: JSON.parse(JSON.stringify({ proof: { payee: '', reason: PROOF_REASONS[0], reasonNote: '' }, ...e })) }); break; }
    case 'side': { readEntryForm(); const e = S.edit; if (e.side === b.dataset.side) return; e.side = b.dataset.side; const f = y.budget.find(x => x.side === e.side); e.itemId = f ? f.id : ''; if (e.side === 'out' && !e.receiptNo && !e.id) e.receiptNo = nextReceiptNo(y); render(); break; }
    case 'go-budget-from-entry': S.back = 'home'; go('budget'); break;
    case 'entry-save': saveEntry(false); break;
    case 'entry-save-next': saveEntry(true); break;
    case 'entry-del': if (confirm('この入出金を消します。よろしいですか?')) { removeEntry(y, S.edit.id); persist(); toast('消しました'); go(S.back === 'ledger' ? 'ledger' : 'home'); } break;
    case 'lmonth': S.ledgerMonth = b.dataset.m; render(); break;
    case 'badd': readBudgetInputs(); addItem(y, b.dataset.side, '新しい項目'); persist(); render(); { const ins = document.querySelectorAll('.bn-in'); const last = [...ins].filter(x => { const it = y.budget.find(bb => bb.id === x.dataset.name); return it && it.side === b.dataset.side; }).pop(); if (last) { last.focus(); last.select(); } } break;
    case 'bdel': { readBudgetInputs(); const id = b.dataset.id; if (itemUsed(y, id)) { toast('この項目の入出金があるので消せません。先に入出金の項目を替えてください'); return; } const it = y.budget.find(x => x.id === id); if (confirm(`「${it.name}」を消します。よろしいですか?`)) { removeItem(y, id); persist(); render(); } break; }
    case 'bmove': readBudgetInputs(); moveItem(y, b.dataset.id, toInt(b.dataset.dir)); persist(); render(); break;
    case 'rtab': readReportInputs(); persist(); S.reportTab = b.dataset.tab; render(); break;
    case 'era': readReportInputs(); D.era = b.dataset.e; persist(); render(); break;
    case 'pdf-report': exportReport().catch(e => toast('PDF を作れませんでした')); break;
    case 'pdf-proof': readReportInputs(); persist(); exportProof().catch(e => toast('PDF を作れませんでした')); break;
    case 'org-pick': D.currentOrgId = b.dataset.id; persist(); render(); break;
    case 'org-add': if (!canAddOrg(owned(), D.orgs.length)) { needPaid('org'); return; } go('setup'); break;
    case 'org-save': { const o = org(); o.name = $('#o-name').value.trim() || o.name; o.kind = $('#o-kind').value; persist(); toast('保存しました'); render(); break; }
    case 'org-del': { const o = org(); if (prompt(`「${o.name}」と、その全部の年度の記録を消します。消すなら、団体の名前を入れてください。`) !== o.name) { toast('消しませんでした'); return; } D.orgs = D.orgs.filter(x => x.id !== o.id); D.currentOrgId = D.orgs[0] && D.orgs[0].id; persist(); go('home'); break; }
    case 'year-pick': org().currentYearId = b.dataset.id; persist(); render(); break;
    case 'carry-save': y.carryIn = toInt($('#y-carry').value); persist(); toast('繰越金を保存しました'); render(); break;
    case 'year-next': { const o = org(); const ny = nextYear(o, y); if (o.years.some(x => x.startYear === ny.startYear)) { toast(`${fyLabel(ny, era())}はもうあります`); return; } if (!confirm(`${fyLabel(ny, era())}を作ります。繰越金は ${yenSigned(ny.carryIn)}円 です。`)) return; o.years.push(ny); o.currentYearId = ny.id; persist(); toast(`${fyLabel(ny, era())}を作りました`); go('budget'); break; }
    case 'year-del': { const o = org(); if (!confirm(`${fyLabel(y, era())}の予算と入出金をすべて消します。よろしいですか?`)) return; o.years = o.years.filter(x => x.id !== y.id); o.currentYearId = o.years[o.years.length - 1].id; persist(); render(); break; }
    case 'memo-save': saveMemo(); toast('メモを保存しました'); break;
    case 'handover-export': exportHandover().catch(() => toast('ファイルを作れませんでした')); break;
    case 'import-pick': pickFile('import'); break;
    case 'backup': exportBackup().catch(() => toast('書き出せませんでした')); break;
    case 'restore': pickFile('restore'); break;
    case 'font': { const steps = [1, 1.12, 1.25]; const i = steps.indexOf(D.fontScale || 1); D.fontScale = steps[(i + 1) % steps.length]; persist(); render(); break; }
    case 'buy': S.back = 'settings'; go('buy', { buyReason: '' }); break;
    case 'faq': go('faq'); break;
    case 'privacy': go('privacy'); break;
    case 'purchase': P.buy(); break;
    case 'restore-purchase': P.restore(); break;
  }
});
// Android の戻るボタン: 前の画面へ。ホームでは閉じる
try {
  const AppPl = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (AppPl && AppPl.addListener) AppPl.addListener('backButton', () => {
    const tabs = ['home', 'intro', 'setup'];
    if (tabs.includes(S.route) && !(S.route === 'setup' && D.orgs.length)) { AppPl.exitApp(); return; }
    keep();
    const to = { entry: S.back || 'home', buy: S.back || 'home', faq: 'settings', privacy: 'settings', handover: 'settings', orgs: 'home', setup: 'orgs' }[S.route] || 'home';
    go(to);
  });
} catch (e) { /* ブラウザ版 */ }
P.onChange = () => { if (['buy', 'settings', 'report', 'handover', 'orgs'].includes(S.route)) render(); };
render();
P.init();
