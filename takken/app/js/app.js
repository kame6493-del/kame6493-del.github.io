// 宅建 一問一答(条文つき)。画面はこの1枚で描き分ける。記録は端末の中だけ。
import { load, save, record, isNigate, nigateOrder, isFree, isLocked, byTopic, makeChoice4, shuffle, daysTo } from './study.js';
import { createPurchase } from './purchase.js';
import { track, report, REASONS } from './track.js';
import { getAppHTML, wireGetApp, injectGetAppCss } from './getapp.js';

const CFG = window.TK_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FIELDS = ['宅建業法', '権利関係'];
const FIELD_NOTE = { '宅建業法': '宅地建物取引業法・施行令・施行規則', '権利関係': '民法(条文で答えが決まる物)' };

let D = load();
let ALL = [];       // 出題する問題(外した物を除く)
let META = {};
let withdrawn = new Set();
const P = createPurchase();
const S = { view: 'home', run: null, msg: '' };
const isApp = () => P.isApp();

function persist() { save(D); }
const owned = () => P.owned;
const examDate = () => D.settings.examDate || CFG.examDate || '';
const ymd = s => { const [y, m, d] = s.split('-').map(Number); return `${y}年${m}月${d}日`; };
// 問題の数(ブラウザ版は無料の問題だけを持つので、全体の数は meta から読む)
const total = () => META.count || ALL.length;
const fieldCount = f => (META.fieldCounts && META.fieldCounts[f]) || ALL.filter(q => q.field === f).length;
const asOfText = () => META.asOf ? `${ymd(META.asOf)}に施行されている法令で作成` : '';

// ───────── 部品
const bar = (title, back) => `<header class="bar">${back ? `<button class="back" data-act="go" data-to="${back}" aria-label="もどる">‹</button>` : '<span class="sp"></span>'}<h1>${esc(title)}</h1><span class="sp"></span></header>`;
const btn = (label, act, attrs = '', cls = 'btn') => `<button class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;

// 条文の前後の文を出し、根拠の所に印を付ける
function hl(ctx, quote) {
  const i = ctx.indexOf(quote);
  if (i < 0) return esc(ctx);
  return esc(ctx.slice(0, i)) + '<mark>' + esc(quote) + '</mark>' + esc(ctx.slice(i + quote.length));
}
function basisHTML(q) {
  return `<div class="basis"><p class="b-h">根拠の条文</p>${q.basis.map(b => `
    <div class="b-row"><p class="b-ref">${esc(b.ref)}</p><blockquote>${hl(b.context || b.quote, b.quote)}</blockquote>
    <a href="${esc(b.url)}" target="_blank" rel="noopener">e-Gov 法令検索で開く</a></div>`).join('')}
    <p class="b-meta">基準日 ${esc(q.asOf)}(この日に施行されている法令)・条文と確かめた日 ${esc(q.checkedOn)}(別の係の2回目の突き合わせ ${esc(q.reviewedOn || '')})・次に確かめる日 ${esc(q.nextCheck)}</p>
    <details class="rep"><summary>誤りを知らせる</summary><p class="small">問題の番号(${esc(q.id)})と、選んだ理由だけが届きます。名前やメールは届きません。届いた物は7日以内に条文で確かめ、誤りなら出題から外して直します。</p>
    <div class="rep-btns">${REASONS.map(([k, l]) => `<button class="chip" data-act="report" data-id="${esc(q.id)}" data-r="${k}">${esc(l)}</button>`).join('')}</div></details></div>`;
}

// ───────── ホーム
function home() {
  const days = daysTo(examDate());
  const free = ALL.filter(isFree).length;
  const cards = FIELDS.map(f => {
    const qs = ALL.filter(q => q.field === f);
    const open = qs.filter(q => !isLocked(q, owned()));
    const seen = qs.filter(q => D.records[q.id]).length;
    const ng = qs.filter(q => isNigate(D.records[q.id])).length;
    return `<section class="card field">
      <div class="f-head"><h2>${esc(f)}</h2><span class="muted">${esc(FIELD_NOTE[f])}</span></div>
      <p class="f-nums"><b>${fieldCount(f)}</b>問のうち 解いた ${seen}問・苦手 ${ng}問${owned() ? '' : `(いま解けるのは ${open.length}問)`}</p>
      <div class="row">${btn('一問一答 10問', 'start', `data-mode="ox" data-field="${f}"`, 'btn main')}${btn('4択 5問', 'start', `data-mode="c4" data-field="${f}"`, 'btn')}</div>
      <div class="row">${btn('まだ解いていない問題', 'start', `data-mode="unseen" data-field="${f}"`, 'btn sub')}</div>
    </section>`;
  }).join('');
  const nAll = ALL.filter(q => isNigate(D.records[q.id])).length;
  return `${bar('宅建 一問一答 条文つき')}
  <div class="body">
    <section class="card exam">
      ${days != null ? `<p class="days">試験まで あと<b>${Math.max(0, days)}</b>日</p><p class="muted small">${esc(ymd(examDate()))}。${D.settings.examDate ? '設定で決めた日です。' : '宅地建物取引士資格試験は例年10月の第3日曜日です。正式な日は実施機関の発表で確かめ、設定で直してください。'}</p>` : ''}
      <p class="asof">${esc(asOfText())}</p>
    </section>
    ${cards}
    <section class="card">
      <div class="row">${btn(`苦手ノート(${nAll}問)`, 'go', 'data-to="nigate"', 'btn sub')}${btn('論点ごとの成績', 'go', 'data-to="stats"', 'btn sub')}</div>
    </section>
    ${owned() ? '' : `<section class="card upsell"><p><b>無料で解けるのは ${free}問</b>(宅建業法 30問・権利関係 10問)。完全版では ${total()}問すべてと、全部の問題から組む4択が解けます。</p>
      ${btn(isApp() ? '完全版について' : 'アプリ版について', 'go', `data-to="${isApp() ? 'paywall' : 'getapp'}"`, 'btn main')}</section>`}
    <section class="card about-mini"><p class="small">問題はすべて、法令の条文をもとに独自に作った物です。過去の本試験の問題ではありません。宅地建物取引士資格試験の実施機関とは関係ありません。広告は出しません。</p>
      <div class="row">${btn('この問題集について', 'go', 'data-to="about"', 'btn link')}${btn('設定', 'go', 'data-to="settings"', 'btn link')}</div></section>
  </div>`;
}

// ───────── 出題
function startRun(mode, field) {
  const pool = ALL.filter(q => (!field || q.field === field));
  const open = pool.filter(q => !isLocked(q, owned()));
  let items = [];
  if (mode === 'ox') items = shuffle(open).slice(0, 10).map(q => ({ kind: 'ox', q }));
  else if (mode === 'unseen') items = open.filter(q => !D.records[q.id]).slice(0, 10).map(q => ({ kind: 'ox', q }));
  else if (mode === 'nigate') items = nigateOrder(ALL.filter(q => !isLocked(q, owned())), D).slice(0, 10).map(q => ({ kind: 'ox', q }));
  else if (mode === 'c4') {
    for (let i = 0; i < 5; i++) { const c = makeChoice4(open); if (c) items.push({ kind: 'c4', ...c }); }
  }
  if (!items.length) { S.msg = mode === 'unseen' ? 'いま解ける問題は、全部1回は解きました。' : '出せる問題がありません。'; render(); return; }
  S.run = { mode, field, items, i: 0, picked: null, ok: 0, done: [] };
  S.view = 'quiz';
  track('tool_start', { once: true });
  render();
}

function quiz() {
  const r = S.run, it = r.items[r.i];
  const head = `${bar(`${r.field || '苦手ノート'} ${r.i + 1} / ${r.items.length}`, 'home')}`;
  if (it.kind === 'ox') {
    const q = it.q, rec = r.picked == null ? D.records[q.id] : r.prev;
    const ans = r.picked;
    return `${head}<div class="body">
      <section class="card q"><p class="q-meta">${esc(q.field)}・${esc(q.topic)}<span>${esc(q.id)}</span></p>
      <p class="stem">${esc(q.stem)}</p>
      ${rec ? `<p class="hist ${isNigate(rec) ? 'bad' : ''}">${isNigate(rec) ? `苦手ノート・続けて正解 ${rec.streak}/2` : `${rec.n + 1}回目・これまで正解 ${rec.ok}回`}</p>` : ''}
      ${ans == null ? `<div class="ox">${btn('○ 正しい', 'ox', 'data-v="1"', 'btn ox-o')}${btn('× 誤り', 'ox', 'data-v="0"', 'btn ox-x')}</div>`
        : `<p class="judge ${ans === q.answer ? 'good' : 'bad'}">${ans === q.answer ? '正解' : '不正解'}・この記述は「${q.answer ? '○ 正しい' : '× 誤り'}」</p>
           <p class="exp">${esc(q.explain)}</p>${basisHTML(q)}
           ${btn(r.i + 1 < r.items.length ? '次の問題' : '結果を見る', 'next', '', 'btn main')}`}
      </section></div>`;
  }
  const ask = it.askTrue ? '正しいもの' : '誤っているもの';
  const ans = r.picked;
  return `${head}<div class="body">
    <section class="card q"><p class="q-meta">${esc(r.field)}・4択</p>
    <p class="stem">次の記述のうち、${ask}はどれか。</p>
    <ol class="c4">${it.choices.map((c, k) => {
      const st = ans == null ? '' : k === it.answer ? 'good' : k === ans ? 'bad' : '';
      return `<li class="${st}">${ans == null ? `<button class="c4-btn" data-act="c4" data-k="${k}"><b>${k + 1}</b>${esc(c.stem)}</button>`
        : `<div class="c4-done"><b>${k + 1}</b><div><p>${esc(c.stem)}</p><p class="c4-j">${c.answer ? '○ 正しい' : '× 誤り'}(${esc(c.topic)}・${esc(c.id)})</p>
           <details><summary>解説と根拠の条文</summary><p class="exp">${esc(c.explain)}</p>${basisHTML(c)}</details></div></div>`}</li>`;
    }).join('')}</ol>
    ${ans == null ? '' : `<p class="judge ${ans === it.answer ? 'good' : 'bad'}">${ans === it.answer ? '正解' : '不正解'}・答えは ${it.answer + 1}</p>${btn(r.i + 1 < r.items.length ? '次の問題' : '結果を見る', 'next', '', 'btn main')}`}
    </section></div>`;
}

function answerOx(v) {
  const r = S.run, q = r.items[r.i].q;
  r.picked = v; r.prev = D.records[q.id];
  const ok = v === q.answer;
  if (ok) r.ok++;
  r.done.push({ q, ok });
  record(D, q.id, ok); persist();
  render();
}
function answerC4(k) {
  const r = S.run, it = r.items[r.i];
  r.picked = k;
  const ok = k === it.answer, key = it.choices[it.answer];
  if (ok) r.ok++;
  r.done.push({ q: key, ok });
  record(D, key.id, ok); persist();   // 4択は、答えになった記述の記録だけを付ける
  render();
}
function next() {
  const r = S.run;
  if (r.i + 1 < r.items.length) { r.i++; r.picked = null; render(); window.scrollTo(0, 0); return; }
  S.view = 'result';
  track('tool_complete', { once: true });
  render(); window.scrollTo(0, 0);
}

function result() {
  const r = S.run;
  const miss = r.done.filter(x => !x.ok);
  const cta = owned() ? '' : isApp()
    ? `<section class="card upsell"><p>完全版なら、${total()}問すべてと、全部の問題から組む4択が解けます。買い切りで、広告はありません。</p>${btn('完全版について', 'go', 'data-to="paywall"', 'btn main')}</section>`
    : `<section class="card getapp" id="ga-box">${getAppHTML(CFG.get || {}, { heading: 'アプリ版では、記録が残り、全部の問題が解けます', sub: `アプリ版の完全版では、${total()}問すべてを解けます。広告はありません。`, features: [['苦手ノート', '間違えた問題を、2回続けて正解するまで出し直します'], ['根拠の条文と基準日', '1問ごとに、条文と、何年4月1日の法令で作ったかを出します']] })}</section>`;
  return `${bar('結果', 'home')}<div class="body">
    <section class="card"><p class="score"><b>${r.ok}</b> / ${r.items.length} 正解</p>
    ${miss.length ? `<p class="muted small">間違えた問題は苦手ノートに入りました。2回続けて正解すると外れます。</p><ul class="miss">${miss.map(x => `<li>${esc(x.q.topic)}・${esc(x.q.stem.slice(0, 40))}…</li>`).join('')}</ul>` : '<p>全部正解です。</p>'}
    <div class="row">${btn('もう一度(同じ分野)', 'start', `data-mode="${r.mode === 'c4' ? 'c4' : 'ox'}" data-field="${esc(r.field || '')}"`, 'btn main')}${btn('ホームへ', 'go', 'data-to="home"', 'btn sub')}</div></section>
    ${cta}</div>`;
}

// ───────── 苦手・成績
function nigate() {
  const list = nigateOrder(ALL, D);
  return `${bar('苦手ノート', 'home')}<div class="body">
    <section class="card"><p class="small muted">間違えた問題が入ります。2回続けて正解すると外れます(ニガテ帳と同じ決め方)。</p>
    ${list.length ? btn(`苦手を解く(${Math.min(10, list.length)}問)`, 'start', 'data-mode="nigate" data-field=""', 'btn main') : '<p>いまは苦手の問題がありません。</p>'}
    <ul class="nlist">${list.map(q => `<li><span class="tag">${esc(q.field)}・${esc(q.topic)}</span>${esc(q.stem)}<span class="muted small"> 続けて正解 ${D.records[q.id].streak}/2</span></li>`).join('')}</ul></section></div>`;
}
function stats() {
  const rows = byTopic(ALL, D);
  return `${bar('論点ごとの成績', 'home')}<div class="body">${FIELDS.map(f => `<section class="card"><h2>${esc(f)}</h2>
    <table class="st"><thead><tr><th>論点</th><th>解いた</th><th>最後に正解</th><th>苦手</th></tr></thead><tbody>
    ${rows.filter(x => x.field === f).map(x => `<tr><td>${esc(x.topic)}</td><td>${x.seen}/${x.total}</td><td>${x.lastOk}</td><td class="${x.nigate ? 'bad' : ''}">${x.nigate}</td></tr>`).join('')}
    </tbody></table></section>`).join('')}</div>`;
}

// ───────── 案内・設定
function about() {
  const laws = (META.laws || []).map(l => `<li>${esc(l.title)}(e-Gov の版 ${esc(l.law_revision_id)})</li>`).join('');
  return `${bar('この問題集について', 'home')}<div class="body"><section class="card prose">
    <h2>どう作ったか</h2>
    <p>問題は、宅地建物取引士資格試験の出題の範囲(宅建業法・権利関係)をもとに、法令の条文から独自に作った ○× の問題です。過去の本試験の問題文は使っていません。</p>
    <p>1問ごとに、根拠の条文(法令名と条・項・号)、条文の文、e-Gov 法令検索へのリンク、基準日、条文と確かめた日を付けています。作った後に、別の係がもう一度、全部の問題を条文と突き合わせました。</p>
    <h2>基準日</h2><p>${esc(asOfText())}。試験の出題の根拠となる法令は、試験の年度の4月1日に施行されている物とされています。2027年4月1日の法令での見直しが済むまで、2027年度の試験に合わせたとは書きません。次に確かめる日は ${esc(META.nextCheck || '')} です。</p>
    <h2>使った法令</h2><ul>${laws}</ul>
    <h2>4択について</h2><p>4択は、同じ分野の ○× の問題から4つを組み合わせて作ります。どの選択肢にも、元の問題の根拠の条文が付きます。</p>
    <h2>誤りを見つけた時</h2><p>各問題の「誤りを知らせる」から送れます。届くのは問題の番号と理由だけです。7日以内に条文で確かめ、誤りなら、アプリの版を待たずに出題から外します。</p>
    <h2>関係について</h2><p>この問題集は個人の制作物です。宅地建物取引士資格試験の実施機関・国土交通省・都道府県とは関係ありません。法律の個別の相談には使わないでください。</p>
    <h2>記録とデータ</h2><p>解いた記録は端末の中だけに残します。アカウントはありません。数えるのは「始めた・解き終えた・アプリの案内を押した・誤りを知らせた」の回数だけで、答えた中身や個人の情報は送りません。広告は出しません。</p>
    <p><a href="${esc(CFG.privacyUrl || '#')}" target="_blank" rel="noopener">プライバシーポリシー</a></p>
  </section></div>`;
}
function settings() {
  return `${bar('設定', 'home')}<div class="body"><section class="card">
    <label class="lbl">試験の日<input type="date" id="exam-date" value="${esc(D.settings.examDate || '')}"></label>
    <p class="small muted">空にすると、例年の日(10月の第3日曜日)から数えます。</p>
    ${btn('保存', 'save-date', '', 'btn main')}
    ${isApp() ? btn('購入を復元', 'restore', '', 'btn sub') : ''}
    ${btn('記録を消す', 'reset', '', 'btn link danger')}
  </section></div>`;
}
function paywall() {
  return `${bar('完全版', 'home')}<div class="body"><section class="card prose">
    <h2>完全版で増える物</h2>
    <ul><li>${total()}問すべて(宅建業法 ${fieldCount('宅建業法')}問・権利関係 ${fieldCount('権利関係')}問)</li><li>全部の問題から組む4択</li><li>苦手ノートに、全部の問題が入る</li></ul>
    <p>買い切りです。毎月の支払いはありません。広告はありません。</p>
    <p class="small muted">${esc(asOfText())}。問題は法令の改正に合わせて直していきます。</p>
    ${P.owned ? '<p class="judge good">完全版を使えます</p>' : P.isApp() && P.pkg ? btn(`完全版を買う(${esc(P.price)})`, 'buy', P.busy ? 'disabled' : '', 'btn main') : '<p class="muted">購入の準備中です</p>'}
    ${P.isApp() ? btn('購入を復元', 'restore', '', 'btn link') : ''}
    ${P.message ? `<p class="msg">${esc(P.message)}</p>` : ''}
  </section></div>`;
}
function getapp() {
  return `${bar('アプリ版について', 'home')}<div class="body"><section class="card getapp" id="ga-box">${getAppHTML(CFG.get || {}, { heading: 'アプリ版の完全版で、全部の問題が解けます', sub: `いまの版は ${total()}問。広告はありません。`, features: [['苦手ノート', '間違えた問題を、2回続けて正解するまで出し直します'], ['根拠の条文と基準日', '1問ごとに、条文と、何年4月1日の法令で作ったかを出します'], ['オフラインで使える', '電車の中でも解けます']] })}</section></div>`;
}

// ───────── 描く
function render() {
  const v = S.view;
  const html = v === 'quiz' ? quiz() : v === 'result' ? result() : v === 'nigate' ? nigate() : v === 'stats' ? stats()
    : v === 'about' ? about() : v === 'settings' ? settings() : v === 'paywall' ? paywall() : v === 'getapp' ? getapp() : home();
  $('#screen').innerHTML = html + (S.msg ? `<div class="toast show">${esc(S.msg)}</div>` : '');
  S.msg = '';
  const ga = $('#ga-box');
  if (ga) { track('store_cta_view', { once: true, page: v }); wireGetApp(ga, CFG.get || {}); }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a && a.closest('#ga-box') && /apps\.apple\.com|play\.google\.com/.test(a.href)) track('store_cta_click', { page: S.view });
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const d = b.dataset;
  switch (d.act) {
    case 'go':
      S.view = d.to;
      if (d.to === 'paywall' || d.to === 'getapp') track(d.to === 'paywall' ? 'paywall_view' : 'getapp_view', { once: true });
      render(); window.scrollTo(0, 0); break;
    case 'start': startRun(d.mode, d.field || null); break;
    case 'ox': answerOx(d.v === '1'); break;
    case 'c4': answerC4(Number(d.k)); break;
    case 'next': next(); break;
    case 'report': if (report(d.id, d.r)) { b.closest('.rep').innerHTML = '<p class="small good">届けました。ありがとうございます。7日以内に条文で確かめます。</p>'; } break;
    case 'buy': P.buy(); break;
    case 'restore': P.restore(); break;
    case 'save-date': { const v = $('#exam-date').value; D.settings.examDate = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; persist(); S.msg = '保存しました'; S.view = 'home'; render(); break; }
    case 'reset': if (confirm('解いた記録をすべて消します。よろしいですか')) { D.records = {}; D.daily = {}; persist(); S.view = 'home'; render(); } break;
  }
});

async function boot() {
  injectGetAppCss();
  P.onChange = () => { if (S.view === 'paywall' || S.view === 'home') render(); };
  const res = await fetch('data/questions.json');
  const data = await res.json();
  META = data.meta;
  try {
    const base = await fetch('data/withdrawn.json').then(r => r.ok ? r.json() : { ids: [] }).catch(() => ({ ids: [] }));
    (base.ids || []).forEach(x => withdrawn.add(x));
    if (CFG.withdrawnUrl && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      const live = await fetch(CFG.withdrawnUrl, { cache: 'no-store' }).then(r => r.ok ? r.json() : { ids: [] }).catch(() => ({ ids: [] }));
      (live.ids || []).forEach(x => withdrawn.add(x));
    }
  } catch (e) { /* 読めなければ、手元の一覧だけ */ }
  // 根拠・基準日・確かめた日・分野のどれかが空の問題と、外した問題は出さない
  ALL = data.questions.filter(q => q.basis && q.basis.length && q.asOf && q.checkedOn && q.field && !withdrawn.has(q.id));
  render();
  await P.init();
  render();
}
boot();
