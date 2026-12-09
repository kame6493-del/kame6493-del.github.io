// 退職の手続きとお金 — 画面。端末の中だけで動く。送信なし。
import { buildTimeline, fmt } from './timeline.js';
import { estimate, TABLES } from './kihon.js';
import { syncNotifications, canNotify, toICS, FREE_NOTIFY } from './notify.js';
import { letterLines, layoutLetter, drawLetter, layoutEnvelope, drawEnvelope } from './letter.js';
import { jpegPdf, canvasJpeg } from './pdfimg.js';
import { paidLeavePlan, monthGrid } from './paidcal.js';
import { HEALTH_GUIDE, compareHealth } from './compare.js';
import { HOLIDAYS } from './holidays.js';
import { load, save, clearAll } from './store.js';
import { createShop } from './purchase.js';
import { makeEnViews, TITLES_EN, TABS_EN, SUB_TITLES_EN } from './en_views.js';
const PRICE_LABEL = 'すべて使える版';
const shop = createShop();

let S = load();
let tab = 'todo';
let sub = null; // 'health' | 'paid' | 'buy' | 'lump' | 'show'
let showId = null;
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => fmt(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));
const yen = (n) => (n == null ? '—' : Math.round(n).toLocaleString('ja-JP') + '円');
const unlocked = () => shop.unlocked();
const HOL = Object.keys(HOLIDAYS);
const WD = '日月火水木金土';
function jpDate(s) { const [y, m, d] = s.split('-').map(Number); return `${y}年${m}月${d}日(${WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`; }
const SAMPLE = { dept: '営業部第二課', name: '山田花子', company: '株式会社サンプル商事', ceo: '鈴木一郎' };

// 言語: 設定で選んだ物。無ければ端末の言語が日本語なら日本語、ほかは英語(12/10 海外向け)
function lang() {
  if (S.lang === 'ja' || S.lang === 'en') return S.lang;
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ja') return q; } catch (e) { /* なし */ }
  const l = (globalThis.navigator && (navigator.languages && navigator.languages[0] || navigator.language)) || 'ja';
  return /^ja/i.test(l) ? 'ja' : 'en';
}
const EN = makeEnViews({ S: () => S, esc, unlocked: () => shop.unlocked(), shop, storeName: () => storeName(), canNotify, holidays: HOL, today: () => today() });
function items() { return lang() === 'en' ? EN.timelineEn().items : timeline().items; }

function commit() { save(S); render(); }
function lockNote(what) {
  return `<div class="lock">${esc(what)}は「${PRICE_LABEL}」で使えます。<br><button class="s" data-sub="buy">${PRICE_LABEL}について</button></div>`;
}
function timeline() {
  return buildTimeline({ retireDate: S.retireDate, nextJob: S.nextJob, noticeDays: S.noticeDays, paidLeft: S.paidLeft, holidays: HOL, today: today() });
}
async function resync() {
  if (!S.retireDate || !S.notifyOn || !canNotify()) return;
  try { await syncNotifications(items(), { unlocked: unlocked(), done: S.done, lang: lang() }); } catch (e) { console.warn(e); }
}

// ---------- やること ----------
function viewOnboard() {
  return `
  <div class="hero"><img src="img/intro.jpg" alt=""></div>
  <h2 style="font-size:20px;color:var(--ink)">はじめに、3つのことを教えてください</h2>
  <p class="muted">あなたの予定に合わせて、手続きのリストと期限を作ります。</p>
  <div class="q"><span class="n">1</span><span class="qt">退職日はいつですか?</span><div class="muted">予定でもかまいません。あとで変えられます。</div><input type="date" id="ob-date"></div>
  <div class="q"><span class="n">2</span><span class="qt">次の仕事は決まっていますか?</span>
    <select id="ob-next">
      <option value="gap">決まっていない(しばらく休む・探す)</option>
      <option value="next">退職日の翌日から次の会社</option>
      <option value="unknown">まだ分からない</option>
    </select></div>
  <div class="q"><span class="n">3</span><span class="qt">有給の残りは何日ですか?</span><input type="number" id="ob-paid" min="0" max="60" value="0" inputmode="numeric"></div>
  <div class="lockline">入れた内容は端末の外へ送りません。このアプリの中だけで使います。</div>
  <p><button class="p wide" id="ob-go">はじめる</button></p>`;
}

function viewTodo() {
  if (!S.retireDate) return viewOnboard();
  if (sub === 'health') return viewHealth();
  if (sub === 'paid') return viewPaid();
  if (sub === 'buy') return viewBuy();
  const tl = timeline();
  const PH = { before: '辞める前にやること', day: '退職日', after: '辞めたあとにやること' };
  let h = `<div class="datecard"><span>退職日: ${esc(jpDate(tl.retire))}</span><button class="s" data-go="settings">変える</button></div>`;
  h += `<div class="row" style="margin-top:8px"><button class="s" data-sub="health">健康保険の選び方</button><button class="s" data-sub="paid">有給と最終出社日</button></div>`;
  let ph = '';
  for (const it of tl.items) {
    if (it.phase !== ph) { ph = it.phase; h += `<div class="band">${PH[ph]}</div>`; }
    const done = S.done.includes(it.id);
    const left = it.left == null ? '' : it.left > 0 ? `あと${it.left}日` : it.left === 0 ? '今日' : '過ぎています';
    const pill = done || it.id === 'retire' ? '' : `<span class="pill${it.left < 0 ? ' over' : it.left > 30 ? ' calm' : ''}">${left}</span>`;
    const bell = it.notify && (unlocked() || FREE_NOTIFY.includes(it.id)) ? ' ・通知' : '';
    h += `<div class="task${done ? ' done' : ''}">
      <button class="box" data-done="${it.id}" aria-label="済みにする"></button>
      <div class="main"><div class="d">${esc(jpDate(it.dueStr))}<span class="muted">${bell}</span></div>
      <div>${esc(it.title)}</div>
      ${it.body || it.src || (it.left < 0 && !done) ? `<details><summary class="muted">くわしく</summary>
        ${it.body ? `<div class="body">${esc(it.body)}</div>` : ''}
        ${it.left != null && it.left < 0 && !done ? `<div class="body">期限を過ぎています。窓口に相談してください。</div>` : ''}
        ${it.src ? `<div class="body"><a href="${esc(it.src)}" target="_blank" rel="noopener">公式のページ</a></div>` : ''}
      </details>` : ''}</div>
      ${pill}
    </div>`;
  }
  h += `<p class="muted">一般的な手順の案内です。会社の決まりや、市区町村・健康保険・ハローワークの案内を優先してください。</p>`;
  if (!canNotify()) {
    h += unlocked() ? `<p><button class="s" id="ics">カレンダーに入れる(.ics)</button></p>` : lockNote('カレンダーへの書き出し');
  }
  return h;
}

function viewHealth() {
  let h = `<p><button class="s" data-sub="">← やることへ</button></p>
  <div class="notice">退職後の健康保険は、主に3つから選びます。保険料は住んでいる所や入っていた健康保険で違うので、このアプリは額を決めません。調べた数字を下の表に入れると並べて比べられます。</div>`;
  h += `<div class="tiles"><div class="tile a">国民健康保険<small>14日以内</small></div><div class="tile b">任意継続<small>20日以内</small></div><div class="tile c">家族の扶養<small>家族の会社へ</small></div></div>`;
  for (const g of HEALTH_GUIDE) {
    h += `<div class="card"><div class="ttl">${esc(g.name)}</div>
      <div class="muted">期限: ${esc(g.due)} / どこで: ${esc(g.where)}</div>
      <ol class="body">${g.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="body"><a href="${esc(g.src)}" target="_blank" rel="noopener">公式のページ</a></div></div>`;
  }
  const v = S.health;
  h += `<h2>比べる表</h2>
  <label class="f">任意継続の保険料(月)</label><input type="number" id="hl-nk" value="${v.ninkeiMonthly || ''}" placeholder="例 25000"> 円
  <label class="f">国民健康保険料(年)</label><input type="number" id="hl-kk" value="${v.kokuhoYearly || ''}" placeholder="市区町村で調べた額"> 円
  <label class="f"><input type="checkbox" id="hl-fy" ${v.fuyouOk ? 'checked' : ''}> 家族の扶養に入れると分かった</label>
  <label class="f">比べる期間</label><input type="number" id="hl-m" value="${v.months}" min="1" max="24"> か月`;
  const r = compareHealth(v);
  if (r.rows.length) {
    h += `<table class="cmp"><tr><th>選び方</th><th>${r.months}か月の合計</th></tr>${r.rows.map((x) => `<tr><td>${esc(x.label)}<div class="muted">${esc(x.note)}</div></td><td><b>${yen(x.total)}</b></td></tr>`).join('')}</table>`;
  }
  h += r.notes.map((x) => `<p class="muted">${esc(x)}</p>`).join('');
  if (!unlocked()) h += lockNote('入れた数字の保存');
  return h;
}

function viewPaid() {
  const p = paidLeavePlan({ retireDate: S.retireDate, paidLeft: S.paidLeft, handover: S.handover, yearEnd: S.yearEnd });
  let h = `<p><button class="s" data-sub="">← やることへ</button></p>
  <label class="f">有給の残り</label><input type="number" id="pd-left" min="0" max="60" value="${S.paidLeft}"> 日
  <label class="f">有給の前に出社したい日(引き継ぎ)</label><input type="number" id="pd-ho" min="0" max="60" value="${S.handover}"> 日
  <label class="f"><input type="checkbox" id="pd-ye" ${S.yearEnd ? 'checked' : ''}> 12/29〜1/3 も休み</label>
  <div class="card"><div>最終出社日の目安</div><div class="big">${esc(jpDate(p.lastWork))}</div>
  ${p.firstPaid ? `<div class="muted">有給は ${esc(jpDate(p.firstPaid))} から退職日まで(土日・祝日を除く)</div>` : ''}
  ${p.startHandover ? `<div class="muted">引き継ぎの出社は ${esc(jpDate(p.startHandover))} から</div>` : ''}
  <div class="muted">伝える日の目安: 就業規則の${S.noticeDays}日前 → 設定で変えられます</div></div>`;
  if (p.holidayMissing) h += `<div class="notice">退職日の年の祝日はまだ内閣府から出ていないので、祝日を入れずに数えています。</div>`;
  h += `<p class="muted">土日休み・祝日休みの会社として数えています。会社の休みが違うときは、会社の暦で確かめてください。</p>`;
  if (!unlocked()) return h + lockNote('カレンダーの表示');
  // 最終出社日の月から退職日の月まで
  const months = [];
  const [y0, m0] = (p.startHandover || p.lastWork).split('-').map(Number);
  const [y1, m1] = S.retireDate.split('-').map(Number);
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, m = 1) : m++) months.push([y, m]);
  p.days[S.retireDate] = (p.days[S.retireDate] || '') + ' retire';
  h += `<div class="legend"><span><i style="background:var(--sky)"></i>最終出社</span><span><i style="background:var(--sky-l)"></i>引き継ぎ</span><span><i style="background:var(--leaf-l);border:1px solid var(--leaf)"></i>有給</span><span><i style="outline:2px solid var(--warn)"></i>退職日</span></div>`;
  for (const [y, m] of months) {
    const g = monthGrid(y, m, p);
    h += `<h2>${y}年${m}月</h2><div class="cal">${'日月火水木金土'.split('').map((d) => `<div class="h">${d}</div>`).join('')}${g.map((c) => c ? `<div class="d ${c.kind || ''}${c.wd === 0 ? ' sun' : ''}${c.holiday ? ' hol' : ''}" title="${esc(c.holiday || '')}">${c.day}</div>` : '<div></div>').join('')}</div>`;
  }
  return h;
}

// 支払いの画面の名前。iOS 版では App Store、ほかは Google Play(12/8 iOS 版)
function storeName() { try { return globalThis.Capacitor?.getPlatform?.() === 'ios' ? 'App Store' : 'Google Play'; } catch (e) { return 'Google Play'; } }

function viewBuy() {
  const st = shop.state;
  let act = '';
  if (shop.unlocked()) act = `<div class="goodline">すべて使える版になっています。</div>`;
  else if (st.phase === 'open') act = `<p><button class="p wide" id="shop-buy" ${st.working ? 'disabled' : ''}>${PRICE_LABEL}を開く${st.priceText ? '(' + esc(st.priceText) + ')' : ''}</button></p>`;
  else if (st.phase === 'loading') act = `<p class="muted">ストアに問い合わせています…</p>`;
  else if (st.phase === 'nokey') act = `<p class="muted">購入の準備中です。</p>`;
  else if (st.phase === 'closed') act = `<p class="muted">ストアにつながりませんでした。通信を確かめて、あとでもう一度開いてください。</p>`;
  else act = `<p class="muted">購入はアプリ版(iPhone・Android)でできます。ブラウザ版では購入できません。 <a href="../get/">アプリ版の入れ方 ›</a></p>`;
  const canRestore = st.phase === 'open' || st.phase === 'closed';
  return `<p><button class="s" data-sub="">← もどる</button></p>
  <h2 style="font-size:20px;color:var(--ink)">すべての機能で、退職の手続きを進めやすく</h2>
  <ul class="buy">
    <li>全部の期限の通知と、カレンダーへの書き出し</li>
    <li>名前入りの退職届・退職願・封筒の印刷(PDF)</li>
    <li>失業保険の「辞め方の比べ」</li>
    <li>健康保険の比べ表の保存</li>
    <li>有給のカレンダー</li>
  </ul>
  <div class="goodline">一度の購入でずっと使えます。サブスクなし・広告なし。</div>
  ${act}
  ${st.note ? `<p class="notice">${esc(st.note)}</p>` : ''}
  ${canRestore && !shop.unlocked() ? `<p><button class="s" id="shop-restore">前に買った人(購入を戻す)</button></p>` : ''}
  <p class="muted">支払いは ${storeName()} の画面で行います。このアプリはカードなどの情報を見ません。</p>`;
}

// ---------- 退職届 ----------
let letterCanvas = null;
function viewLetter() {
  const L = S.letter;
  const seg = (id, opts, val) => `<div class="seg" id="${id}">${opts.map(([v, t]) => `<button data-v="${v}" class="${v === val ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  let h = `<div class="row">${seg('lt-kind', [['todoke', '退職届'], ['negai', '退職願']], L.kind)} ${seg('lt-mode', [['trace', 'なぞり書き'], ['clean', 'そのまま印刷']], L.mode)} ${seg('lt-paper', [['A4', 'A4'], ['B5', 'B5']], L.paper)}</div>
  <div class="notice">${L.kind === 'negai'
    ? '退職願は「辞めさせてください」というお願いです。会社が受け取って認めるまでは取り下げの相談ができることがあります。'
    : '退職届は「辞めます」と伝える書類です。退職日が決まった後に出すのが一般的です。'}
    会社に決まった書式があれば、そちらを使ってください。</div>`;
  if (unlocked()) {
    h += `<label class="f">退職日</label><input type="date" id="lt-rd" value="${esc(S.retireDate || '')}">
    <label class="f">出す日</label><input type="date" id="lt-sd" value="${esc(L.submitDate || today())}">
    <label class="f">所属</label><input id="lt-dept" value="${esc(L.dept)}" placeholder="${SAMPLE.dept}">
    <label class="f">氏名</label><input id="lt-name" value="${esc(L.name)}" placeholder="${SAMPLE.name}">
    <label class="f">会社名(正式な名前)</label><input id="lt-co" value="${esc(L.company)}" placeholder="${SAMPLE.company}">
    <label class="f">宛名(代表者の肩書きと名前)</label><div class="row"><input id="lt-ct" value="${esc(L.ceoTitle)}" style="width:10em"><input id="lt-ceo" value="${esc(L.ceo)}" placeholder="${SAMPLE.ceo}" style="width:8em"><select id="lt-hon"><option ${L.honorific === '殿' ? 'selected' : ''}>殿</option><option ${L.honorific === '様' ? 'selected' : ''}>様</option></select></div>`;
  } else {
    h += `<p class="muted">見本(名前は例)。自分の名前・日付・会社名を入れた印刷は「${PRICE_LABEL}」で使えます。</p>`;
  }
  h += `<p><canvas class="preview" id="lt-cv"></canvas></p>`;
  h += unlocked() ? `<p class="row"><button class="p" id="lt-pdf">PDF にする(用紙・封筒)</button></p>` : lockNote('名前入りの PDF');
  h += `<h2>書き方</h2><div class="card body">
    <p>白い無地の便箋に、黒のボールペンか万年筆で縦書き。消せるペンは使いません。</p>
    <p>1行目に題名、次の行の下に「私儀」。本文の理由は「一身上の都合により」とだけ書くのが一般的です。</p>
    <p>日付は出す日。所属と氏名を下に寄せて書き、印を押します。宛名は会社の代表者で、自分の名前より上に書きます。</p>
    <p>三つ折りにして、白い無地の封筒(長形4号か3号)に入れます。</p></div>
    <h2>封筒</h2><div class="card body">
    <p>表の真ん中に「退職届」(退職願)。裏の左下に所属と氏名。郵便番号の枠のない白い封筒を使います。</p>
    <p>手渡しなら封はしなくてもかまいません。郵送するときは別の封筒に入れて、のり付けして送るのが一般的です。</p></div>`;
  return h;
}
function letterFields() {
  const L = S.letter;
  const f = unlocked()
    ? { retireDate: S.retireDate || today(), submitDate: L.submitDate || today(), dept: L.dept, name: L.name, company: L.company, ceoTitle: L.ceoTitle, ceo: L.ceo, honorific: L.honorific }
    : { retireDate: '2027-03-31', submitDate: '2027-02-22', ...SAMPLE, ceoTitle: '代表取締役社長', honorific: '殿' };
  return f;
}
function drawLetterPreview() {
  const cv = $('#lt-cv'); if (!cv) return;
  const L = S.letter, s = 110 / 25.4;
  const lay = layoutLetter(letterLines(L.kind, letterFields()), { paper: L.paper });
  cv.width = Math.round(lay.w * s); cv.height = Math.round(lay.h * s);
  drawLetter(cv.getContext('2d'), lay, { scale: s, mode: L.mode });
}
async function makeLetterPdf() {
  const L = S.letter, s = 200 / 25.4, f = letterFields();
  const pages = [];
  for (const kind of ['letter', 'env']) {
    const lay = kind === 'letter' ? layoutLetter(letterLines(L.kind, f), { paper: L.paper }) : layoutEnvelope(L.kind, f, { paper: 'A4' });
    const cv = document.createElement('canvas');
    cv.width = Math.round(lay.w * s); cv.height = Math.round(lay.h * s);
    const ctx = cv.getContext('2d');
    kind === 'letter' ? drawLetter(ctx, lay, { scale: s, mode: L.mode }) : drawEnvelope(ctx, lay, { scale: s, mode: L.mode });
    pages.push({ jpeg: await canvasJpeg(cv), px: { w: cv.width, h: cv.height }, mm: { w: lay.w, h: lay.h } });
  }
  const pdf = jpegPdf(pages);
  await shareFile((L.kind === 'negai' ? '退職願' : '退職届') + '_' + L.paper + '.pdf', pdf, 'application/pdf');
}
async function shareFile(name, bytes, mime) {
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    const { Filesystem, Share } = cap.Plugins;
    let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const r = await Filesystem.writeFile({ path: name, data: btoa(b), directory: 'CACHE' });
    await Share.share({ title: name, url: r.uri });
    return;
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------- お金の目安 ----------
function viewMoney() {
  const M = S.money;
  const total6 = M.monthly.reduce((a, b) => a + (+b || 0), 0);
  let h = `<div class="notice strong">目安です。正しい額と日数は、ハローワークで受給資格が決まるときに決まります。</div>
  <label class="f">辞める日の年齢</label><input type="number" id="mn-age" min="15" max="64" value="${M.age}"> 歳
  <label class="f">辞め方</label><select id="mn-kind">
    <option value="general" ${M.kind === 'general' ? 'selected' : ''}>自分の都合(自己都合など)</option>
    <option value="specific" ${M.kind === 'specific' ? 'selected' : ''}>会社の都合(倒産・解雇など)</option>
    <option value="unknown" ${M.kind === 'unknown' ? 'selected' : ''}>分からない(両方を並べる)</option></select>
  <label class="f">雇用保険に入っていた年数(通算)</label><input type="number" id="mn-years" min="0" max="50" step="0.5" value="${M.years}"> 年
  <label class="f">辞める前6か月の給与(額面・ボーナスは入れない)</label>
  <div class="row">${M.monthly.map((v, i) => `<input type="number" class="mn-m" data-i="${i}" value="${v || ''}" placeholder="${6 - i}か月前" style="width:7.5em">`).join('')}</div>
  <div class="muted">合計 ${yen(total6)}</div>`;
  if (!(total6 > 0)) return h + `<p class="muted">給与を入れると目安が出ます。</p>`;
  if (M.age >= 65) return h + `<p class="notice">65歳以上で辞めた人は「高年齢求職者給付金」(一時金)になり、このアプリでは計算しません。ハローワークで確かめてください。</p>`;
  const kinds = M.kind === 'unknown' ? ['general', 'specific'] : [M.kind];
  const show = unlocked() ? kinds : kinds.slice(0, 1);
  for (const k of show) {
    const e = estimate({ age: +M.age, kind: k, years: +M.years, sixMonthTotal: total6, selfCount5y: M.selfCount5y });
    h += `<div class="card"><div class="muted">${k === 'general' ? '自分の都合で辞めた場合' : '会社の都合で辞めた場合'}</div>
      <div>1日あたり <span class="big">${yen(e.daily)}</span></div>
      <div>日数 <b>${e.days ?? '—'}日</b> ・合計 <b>${yen(e.total)}</b></div>
      <div class="muted">賃金日額 ${yen(e.wageDaily)}(6か月の給与 ÷ 180)</div>
      <div class="body">求職の申込みから7日間は待期(受け取れない期間)。${e.restrictionMonths ? `そのあと給付制限が${e.restrictionMonths}か月あります(教育訓練を受けると外れる制度があります)。` : '会社の都合なら給付制限はありません。'}</div>
      <div class="muted">表: ${esc(e.table)} / <a href="${esc(e.source)}" target="_blank" rel="noopener">厚生労働省</a></div></div>`;
  }
  if (kinds.length > show.length) h += lockNote('辞め方の違いの比べ');
  h += `<p class="muted">日額の上限・下限は毎年8月1日に見直されます。受け取っている途中の人も、8月1日以後の分は新しい日額になり、認定日に返される受給資格者証で知らされます。雇用保険に入っていた期間が足りない場合など、受け取れないこともあります。</p>`;
  h += `<p class="muted">${esc(TABLES[0].label)} の厚生労働省の表で計算しています。</p>`;
  return h;
}

// ---------- 設定 ----------
function viewSettings() {
  return `
  <div class="list">
    <div><div class="lt">退職日</div><input type="date" id="st-date" value="${esc(S.retireDate || '')}"></div>
    <div><div class="lt">次の仕事</div><select id="st-next">
      <option value="gap" ${S.nextJob === 'gap' ? 'selected' : ''}>決まっていない</option>
      <option value="next" ${S.nextJob === 'next' ? 'selected' : ''}>退職日の翌日から次の会社</option>
      <option value="unknown" ${S.nextJob === 'unknown' ? 'selected' : ''}>まだ分からない</option></select></div>
    <div><div class="lt">会社に伝える期限</div><div class="muted">就業規則の「何日前までに伝える」</div><input type="number" id="st-notice" min="14" max="120" value="${S.noticeDays}"> 日前</div>
    ${canNotify() ? `<div><label><input type="checkbox" id="st-notify" ${S.notifyOn ? 'checked' : ''}> <span class="lt">期限の通知</span></label><div class="muted">やることの前日と当日の朝9時に知らせます</div></div>` : ''}
    <div><div class="lt">言語 / Language</div><select id="st-lang"><option value="ja" selected>日本語</option><option value="en">English</option></select></div>
    <div><div class="lt">${PRICE_LABEL}</div><button class="s" data-sub="buy">できること</button></div>
    <div><div class="lt">データを全部消す</div><div class="muted">入れた内容はこの端末の中だけに保存し、外へ送りません。</div><button class="s" id="st-clear">全部消す</button></div>
  </div>
  <h2>出典</h2><ul class="muted">
    <li><a href="https://www.mhlw.go.jp/stf/newpage_74837.html" target="_blank" rel="noopener">厚生労働省 雇用保険の基本手当日額の変更(令和8年8月1日〜)</a></li>
    <li><a href="https://www.hellowork.mhlw.go.jp/insurance/insurance_benefitdays.html" target="_blank" rel="noopener">ハローワーク 基本手当の所定給付日数</a></li>
    <li><a href="https://www.kyoukaikenpo.or.jp/" target="_blank" rel="noopener">全国健康保険協会(任意継続)</a></li>
    <li><a href="https://www.nenkin.go.jp/" target="_blank" rel="noopener">日本年金機構</a></li>
    <li><a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" target="_blank" rel="noopener">内閣府 国民の祝日</a></li></ul>
  <p class="muted">このアプリは一般的な手順の案内です。法律や税の判断はしません。</p>`;
}

// ---------- 描く ----------
const TITLES = { todo: 'やること', letter: '退職届・退職願', money: '失業保険の目安', settings: '設定' };
function renderEn() {
  document.documentElement.lang = 'en';
  $('#title').textContent = sub && SUB_TITLES_EN[sub] ? SUB_TITLES_EN[sub] : TITLES_EN[tab];
  const V = sub === 'buy' ? EN.viewBuy : sub === 'lump' ? EN.viewLump : sub === 'show' ? () => EN.viewShow(showId)
    : { todo: EN.viewTodo, letter: EN.viewDocs, money: EN.viewMoney, settings: EN.viewSettings }[tab];
  $('#view').innerHTML = V();
  document.querySelectorAll('#tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.textContent = TABS_EN[b.dataset.tab]; });
  if (tab === 'letter' && !sub) drawLetterPreview();
}
const TABS_JA = { todo: 'やること', letter: '退職届', money: 'お金の目安', settings: '設定' };
function render() {
  if (lang() === 'en') return renderEn();
  document.documentElement.lang = 'ja';
  document.querySelectorAll('#tabs button').forEach((b) => { b.textContent = TABS_JA[b.dataset.tab]; });
  if (sub === 'lump' || sub === 'show') sub = null;
  $('#title').textContent = sub === 'health' ? '健康保険の選び方' : sub === 'paid' ? '有給と最終出社日' : sub === 'buy' ? PRICE_LABEL : TITLES[tab];
  const V = sub === 'buy' ? viewBuy : { todo: viewTodo, letter: viewLetter, money: viewMoney, settings: viewSettings }[tab];
  $('#view').innerHTML = V();
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'letter') drawLetterPreview();
}

function num(v) { const n = +v; return Number.isFinite(n) ? n : 0; }
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; sub = null; render(); window.scrollTo(0, 0); return; }
  if (t.dataset.go) { tab = t.dataset.go; sub = null; render(); return; }
  if (t.dataset.sub !== undefined) { sub = t.dataset.sub || null; render(); window.scrollTo(0, 0); return; }
  if (t.dataset.show) { sub = 'show'; showId = t.dataset.show; render(); window.scrollTo(0, 0); return; }
  if (t.id === 'en-ob-go') {
    const d = $('#en-ob-date').value; if (!d) { $('#en-ob-date').focus(); return; }
    S.retireDate = d; S.en.plan = $('#en-ob-plan').value; S.en.departDate = $('#en-ob-depart').value || null;
    S.en.visa = $('#en-ob-visa').value; S.paidLeft = num($('#en-ob-paid').value);
    S.nextJob = S.en.plan === 'stay_job' ? 'next' : 'gap';
    commit(); resync(); return;
  }
  if (t.dataset.done) {
    const id = t.dataset.done;
    S.done = S.done.includes(id) ? S.done.filter((x) => x !== id) : [...S.done, id];
    commit(); resync(); return;
  }
  if (t.id === 'ob-go') {
    const d = $('#ob-date').value; if (!d) { $('#ob-date').focus(); return; }
    S.retireDate = d; S.nextJob = $('#ob-next').value; S.paidLeft = num($('#ob-paid').value);
    commit(); resync(); return;
  }
  if (t.id === 'shop-buy') { await shop.buy(); resync(); return; }
  if (t.id === 'shop-restore') { await shop.restore(); resync(); return; }
  if (t.id === 'ics') { await shareFile(lang() === 'en' ? 'quit-job-japan.ics' : '退職のやること.ics', new TextEncoder().encode(toICS(items())), 'text/calendar'); return; }
  if (t.id === 'lt-pdf') { t.disabled = true; try { await makeLetterPdf(); } finally { t.disabled = false; } return; }
  if (t.id === 'st-clear') { if (confirm(lang() === 'en' ? 'Delete everything you entered?' : '入れた内容を全部消します。よろしいですか?')) { clearAll(); S = load(); tab = 'todo'; render(); } return; }
  const seg = t.closest('.seg');
  if (seg && t.dataset.v) {
    const key = { 'lt-kind': 'kind', 'lt-mode': 'mode', 'lt-paper': 'paper' }[seg.id];
    if (key) { S.letter[key] = t.dataset.v; commit(); }
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target, id = el.id;
  const L = S.letter, H = S.health, M = S.money;
  const map = {
    'st-date': () => { if (el.value) S.retireDate = el.value; },
    'st-next': () => { S.nextJob = el.value; },
    'st-notice': () => { S.noticeDays = Math.max(14, num(el.value)); },
    'st-notify': () => { S.notifyOn = el.checked; },
    'pd-left': () => { S.paidLeft = num(el.value); },
    'pd-ho': () => { S.handover = num(el.value); },
    'pd-ye': () => { S.yearEnd = el.checked; },
    'hl-nk': () => { H.ninkeiMonthly = num(el.value); },
    'hl-kk': () => { H.kokuhoYearly = num(el.value); },
    'hl-fy': () => { H.fuyouOk = el.checked; },
    'hl-m': () => { H.months = Math.min(24, Math.max(1, num(el.value))); },
    'mn-age': () => { M.age = num(el.value); },
    'mn-kind': () => { M.kind = el.value; },
    'mn-years': () => { M.years = num(el.value); },
    'lt-rd': () => { if (el.value) S.retireDate = el.value; },
    'lt-sd': () => { L.submitDate = el.value; },
    'lt-dept': () => { L.dept = el.value; }, 'lt-name': () => { L.name = el.value; },
    'lt-co': () => { L.company = el.value; }, 'lt-ct': () => { L.ceoTitle = el.value; },
    'lt-ceo': () => { L.ceo = el.value; }, 'lt-hon': () => { L.honorific = el.value; },
    'st-lang': () => { S.lang = el.value; sub = null; },
    'en-st-plan': () => { S.en.plan = el.value; S.nextJob = el.value === 'stay_job' ? 'next' : 'gap'; },
    'en-st-depart': () => { S.en.departDate = el.value || null; },
    'en-st-visa': () => { S.en.visa = el.value; },
    'en-epi-m': () => { S.en.epiMonths = num(el.value); },
    'en-epi-avg': () => { S.en.epiAvg = num(el.value); },
    'en-np-m': () => { S.en.npMonths = num(el.value); },
    'en-np-last': () => { S.en.npLast = el.value; },
  };
  if (el.classList.contains('en-track')) { S.en.track = { ...(S.en.track || {}), [el.dataset.k]: el.value }; commit(); return; }
  if (el.classList.contains('mn-m')) { M.monthly[+el.dataset.i] = num(el.value); }
  else if (map[id]) map[id]();
  else return;
  // 健康保険の数字は「すべて使える版」だけ保存する(画面では使える)
  if (id.startsWith('hl-') && !unlocked()) { render(); return; }
  commit();
  if (id.startsWith('st-') || id.startsWith('en-st-') || id.startsWith('pd-') || id === 'lt-rd') resync();
});

shop.on(() => render());
render();
shop.start().then(() => resync());
