// 医療費控除 領収書まとめ。画面は ChatGPT の画面案(notes/ui_chatgpt)をもとに組んだ。
// データも写真も端末の中だけ。読み取りも端末の中(tesseract.js)。広告なし。
import { CATS, FREE_LIMIT, uid, toInt, yen, summarize, recordsOfYear, formRows, checkRows, canAddRecord, canAddPerson, canExportXlsx, transportRecord, todayStr, zenkaku } from './core.js';
import { parseReceipt } from './parse.js';
import { load, save, putPhoto, getPhoto, delPhoto, shrink, makeBackup, restoreBackup, backupName } from './store.js';
import { createPurchase } from './purchase.js';
import { I } from './icons.js';
import { getAppHTML, wireGetApp, injectGetAppCss } from './getapp.js';

const CFG = window.IR_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NTA = {
  q1122: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1122.htm',
  q1120: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1120.htm',
  form: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm',
  koujo: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-koujo.htm',
};
const CAT_ICON = { shinryo: I.stetho, iyakuhin: I.pill, kaigo: I.care, sonota: I.plusBox };
const CAT_LABEL = { shinryo: '診療・治療', iyakuhin: '医薬品購入', kaigo: '介護保険<br>サービス', sonota: 'その他の<br>医療費' };
const VERSION = '1.0.0';

let D = load();
const P = createPurchase();
const S = { route: D.seenIntro ? 'home' : 'intro', introStep: 0, homeTab: 'person', queue: [], qi: 0, stream: null, hospitalId: null, filter: null, edit: null, exportMode: 'group', back: 'home' };
window.__IR = { get D() { return D; }, S, P, render: () => render(), setData: d => { D = d; persist(); render(); } };

function persist() { save(D); }
function owned() { return !!P.owned; }
function yearRecs() { return recordsOfYear(D.records, D.year); }
function sum() { return summarize(yearRecs(), D.people, D.threshold); }
function personName(id) { return (D.people.find(p => p.id === id) || {}).name || ''; }
function applyFont() { document.documentElement.style.setProperty('--fs', String(D.fontScale || 1)); }

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
function go(route, extra = {}) { if (S.route === 'camera' && route !== 'camera') stopCamera(); Object.assign(S, extra); S.route = route; render(); window.scrollTo(0, 0); }

function bar(title, { back = null, right = '' } = {}) {
  return `<header class="bar">${back ? `<button class="icon-btn" data-act="back" data-to="${back}" aria-label="もどる">${I.back}</button>` : ''}<h1>${title}</h1>${right}</header>`;
}
function nav(on) {
  const t = (k, ic, label) => `<button class="${on === k ? 'on' : ''}" data-act="go" data-to="${k}">${ic}<span>${label}</span></button>`;
  return `<nav class="nav">${t('home', I.home, '一覧')}${t('persons', I.family, '家族')}${t('export', I.doc, '書き出し')}${t('settings', I.gear, '設定')}</nav>`;
}
function sheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel" role="dialog">${html}</div>`; s.hidden = false; }
function closeSheet() { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; }

// ---------- はじめての案内 ----------
const INTRO = [
  { h: '領収書を撮るだけで<br>医療費の集計ができます', art: 'img/intro1.png', checks: ['領収書を撮るだけ', '人と病院ごとに自動で合計', '国税庁の医療費集計フォームの形で書き出し'] },
  { h: '人と病院ごとに<br>自動で合計', art: 'img/intro2.png', checks: ['家族ごとに分かる', '病院・薬局ごとに分かる', '今年の合計もすぐ分かる'] },
  { h: '国税庁の形で<br>書き出し', art: 'img/intro3.png', checks: ['医療費集計フォーム(Excel)', '領収書の写真つき PDF', '写真もデータも端末の中だけ'] },
];
function vIntro() {
  const st = INTRO[S.introStep];
  return `<div class="intro">
    ${S.introStep === 0 ? `<div class="logo"><img src="img/icon.png" alt=""><span>医療費控除<br>領収書まとめ</span></div>` : ''}
    <h2>${st.h}</h2>
    <img class="art" src="${st.art}" alt="">
    <div class="checks">${st.checks.map(c => `<div>${I.checkCircle}<span>${c}</span></div>`).join('')}</div>
    <div class="lock">${I.lock}<span>写真もデータも、この端末の中だけに保存します(外へ送信しません)</span></div>
    <div class="spacer"></div>
    <div class="dots">${INTRO.map((_, i) => `<i class="${i === S.introStep ? 'on' : ''}"></i>`).join('')}</div>
    ${S.introStep === 1 ? `<div class="introbtns"><button class="btn sub" data-act="intro-prev">${I.back} 戻る</button><button class="btn" data-act="intro-next">次へ ${I.chev}</button></div>` : `<button class="btn" data-act="intro-next">${S.introStep < 2 ? '次へ' : 'はじめる'} ${I.chev}</button>`}
    ${S.introStep < 2 ? '<button class="link" data-act="intro-skip">とばす</button>' : ''}
  </div>`;
}

// ---------- 一覧 ----------
function vHome() {
  const s = sum(), recs = yearRecs();
  const thLabel = s.threshold === 100000 ? '10万円' : `所得の5%(${yen(s.threshold)}円)`;
  const left = s.remaining > 0
    ? `<div class="left"><div class="t">${thLabel}まであと<br><b>${yen(s.remaining)}</b> 円</div><button class="outline-btn" data-act="th">${D.threshold.mode === 'income' ? '10万円に戻す' : '所得の5%に切り替え'} ${I.swap}</button></div>`
    : `<div class="left done"><div class="t">${thLabel}を<br><b>${yen(s.over)}</b> 円こえています</div><button class="outline-btn" data-act="th">${D.threshold.mode === 'income' ? '10万円に戻す' : '所得の5%に切り替え'} ${I.swap}</button></div>`;
  const list = S.homeTab === 'person'
    ? s.byPerson.map(p => `<button class="row" data-act="records" data-person="${p.personId}">${I.person.replace('<svg', '<svg class="lead"')}<span class="name">${esc(p.name)}<small>${p.count}件</small></span><span class="amt">${yen(p.total)}<small>円</small></span>${I.chev.replace('<svg', '<svg class="chev"')}</button>`).join('')
    : s.byPayee.map(p => `<button class="row" data-act="records" data-payee="${esc(p.payee)}">${I.hospital.replace('<svg', '<svg class="lead"')}<span class="name">${esc(p.payee)}<small>${p.count}件${p.transport ? '(交通費)' : ''}</small></span><span class="amt">${yen(p.total)}<small>円</small></span>${I.chev.replace('<svg', '<svg class="chev"')}</button>`).join('');
  const lim = !owned() && D.records.length >= FREE_LIMIT - 5
    ? `<div class="limit"><span>${D.records.length >= FREE_LIMIT ? `記録が${FREE_LIMIT}件になりました。` : `あと${FREE_LIMIT - D.records.length}件記録できます。`}</span><button class="outline-btn" data-act="go" data-to="buy">${P.isApp() ? 'すべて使える版' : 'アプリ版について'}</button></div>` : '';
  return `${bar(`一覧(${D.year}年の医療費)`, { right: `<button class="icon-btn" data-act="go" data-to="settings" aria-label="設定">${I.gear}</button>` })}
  <div class="body with-nav">
    <div class="total"><span class="lbl">今年の合計</span><span class="num" data-total>${yen(s.net)}<small>円</small></span></div>
    ${left}
    ${lim}
    <div class="seg"><button class="${S.homeTab === 'person' ? 'on' : ''}" data-act="tab" data-tab="person">人ごとの合計</button><button class="${S.homeTab === 'payee' ? 'on' : ''}" data-act="tab" data-tab="payee">病院・薬局ごとの合計</button></div>
    <div class="rows">${list || `<div class="empty">まだ記録がありません。<br>下の「領収書を撮る」から始めてください。</div>`}</div>
    ${recs.length ? `<button class="link" data-act="records">${recs.length}件の記録をすべて見る</button>` : ''}
    <div class="big2">
      <button class="tile" data-act="camera">${I.camera}<span>領収書を撮る</span></button>
      <button class="tile" data-act="go" data-to="transport">${I.train}<span>交通費を登録<br>(通院)</span></button>
    </div>
    <button class="link" data-act="manual">写真なしで手で入れる</button>
  </div>${nav('home')}`;
}

// ---------- 記録の一覧 ----------
function vRecords() {
  let recs = yearRecs();
  let title = `${D.year}年の記録`;
  if (S.filter && S.filter.person) { recs = recs.filter(r => r.personId === S.filter.person); title = personName(S.filter.person) + 'の記録'; }
  if (S.filter && S.filter.payee) { recs = recs.filter(r => (r.payee || '(名前なし)') === S.filter.payee); title = S.filter.payee; }
  recs = [...recs].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const total = recs.reduce((a, r) => a + toInt(r.amount) - Math.min(toInt(r.hoten), toInt(r.amount)), 0);
  const md = d => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[1]}月${+m[2]}日` : '日付なし'; };
  return `${bar(esc(title), { back: 'home' })}<div class="body">
    <div class="card blue"><p>${recs.length}件 / 合計 <b>${yen(total)}</b> 円</p>
    ${S.filter && S.filter.payee ? `<button class="outline-btn" data-act="rename-payee">${I.edit} 名前をまとめて直す</button>` : ''}</div>
    <div>${recs.map(r => `<button class="rec" data-act="edit" data-id="${r.id}"><span class="d">${md(r.date)}</span><span class="p">${esc(r.payee || '(名前なし)')}<small>${esc(personName(r.personId))}・${CATS.filter(c => r.cats && r.cats[c.key]).map(c => c.label).join('・')}${r.kind === 'transport' ? '(交通費)' : ''}${r.photoId ? '・写真あり' : ''}</small></span><span class="a">${yen(r.amount)}円</span></button>`).join('') || '<div class="empty">記録がありません</div>'}</div>
  </div>`;
}

// ---------- 撮る ----------
function vCamera() {
  return `${bar('領収書を撮る', { back: 'home', right: `<button class="chip-btn" data-act="pick">${I.image}写真から選ぶ</button>` })}
  <div class="cam">
    <video id="video" playsinline muted autoplay></video>
    <div class="frame"><i></i><i></i><i></i><i></i></div>
    <div class="hint">領収書を枠に合わせて、明るい所で</div>
    <div class="msg hidden" id="cammsg"></div>
    <div class="flash" id="flash"></div>
    <div class="shots" id="shots">撮った枚数: <b>${S.queue.length}</b>枚</div>
    <div class="controls"><span></span><button class="shutter" data-act="shoot" aria-label="撮る"></button>
      <button class="done-btn ${S.queue.length ? '' : 'hidden'}" id="donebtn" data-act="review">${I.checkCircle}<span>撮り終わって<br>確かめる</span></button></div>
  </div>`;
}

async function startCamera() {
  const v = $('#video'); if (!v) return;
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    v.srcObject = S.stream; await v.play().catch(() => {});
  } catch (e) {
    const m = $('#cammsg'); if (m) { m.classList.remove('hidden'); m.innerHTML = 'カメラを使えませんでした。<br>端末の設定でカメラを許可するか、右上の「写真から選ぶ」を使ってください。'; }
  }
}
function stopCamera() { if (S.stream) { S.stream.getTracks().forEach(t => t.stop()); S.stream = null; } }

async function shoot() {
  const v = $('#video'); if (!v || !v.videoWidth) { toast('カメラの準備ができていません'); return; }
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const f = $('#flash'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
  addToQueue(await shrink(blob));
  const sh = $('#shots'); if (sh) sh.innerHTML = `撮った枚数: <b>${S.queue.length}</b>枚`;
  $('#donebtn') && $('#donebtn').classList.remove('hidden');
}

function addToQueue(blob, name = '') {
  const item = { id: uid(), name, blob, url: URL.createObjectURL(blob), status: 'wait', touched: {}, rec: { personId: D.currentPerson || D.people[0].id, date: '', payee: '', amount: '', hoten: 0, cats: {} }, cand: null };
  S.queue.push(item); runOcr();
  return item;
}

let ocrBusy = false;
async function runOcr() {
  if (ocrBusy) return; ocrBusy = true;
  try {
    const { readText } = await import('./ocr.js');
    // 保存で列から抜けても飛ばさないよう、毎回「待ち」の先頭を探す
    for (let it = S.queue.find(q => q.status === 'wait'); it; it = S.queue.find(q => q.status === 'wait')) {
      it.status = 'reading'; if (S.route === 'review') refreshReading();
      try {
        const text = await readText(it.blob);
        const known = [...new Set(D.records.map(r => r.payee).filter(Boolean))];
        const p = parseReceipt(text, { year: D.year, knownPayees: known });
        it.cand = p; it.text = text;
        if (!it.touched.amount && p.amount) it.rec.amount = p.amount;
        if (!it.touched.date && p.date) it.rec.date = p.date;
        if (!it.touched.payee && p.payee) it.rec.payee = p.payee;
        if (!it.touched.cats && p.payee) it.rec.cats = p.cats;
        it.status = 'done';
      } catch (e) { it.status = 'fail'; it.error = String(e && e.message || e); }
      if (S.route === 'review' && S.queue[S.qi] === it) render();
    }
  } finally { ocrBusy = false; }
}
function refreshReading() { const r = $('#reading'); const it = S.queue[S.qi]; if (r && it) r.classList.toggle('hidden', !(it.status === 'wait' || it.status === 'reading')); }

// ---------- 読み取り結果の直し(撮った物と、前の記録の直しの両方) ----------
function vReview() {
  const it = S.edit ? S.edit : S.queue[S.qi];
  if (!it) { go('home'); return ''; }
  const r = it.rec, isEdit = !!S.edit;
  const n = S.queue.length;
  const cand = it.cand || {};
  const candBtns = (list, key, fmt) => (list || []).filter(x => String(x) !== String(r[key])).slice(0, 3).map(x => `<button data-act="cand" data-key="${key}" data-v="${esc(x)}">${esc(fmt ? fmt(x) : x)}</button>`).join('');
  const reading = it.status === 'wait' || it.status === 'reading';
  const isTransport = r.kind === 'transport';
  return `${bar(isEdit ? '記録を直す' : '領収書の内容を確認', { back: isEdit ? 'records' : 'camera', right: isEdit ? '' : `<span class="count">${S.qi + 1} / ${n}</span>` })}
  <div class="body">
    ${it.url ? `<div class="photo-top"><div class="thumb"><img src="${it.url}" alt="領収書の写真"></div><div class="side"><button class="pill-btn" data-act="zoom">${I.search}写真を拡大</button>
      <div class="reading ${reading ? '' : 'hidden'}" id="reading"><i class="spin"></i>文字を読んでいます</div>
      ${it.status === 'fail' ? '<div class="note">文字を読めませんでした。手で入れてください。</div>' : ''}
      ${it.status === 'done' && !cand.amount ? '<div class="note">金額を見つけられませんでした。手で入れてください。</div>' : ''}</div></div>` : ''}
    <div class="field"><label for="f-date">日付</label><div class="box"><input id="f-date" type="date" value="${esc(r.date)}" data-f="date">${''}</div>
      <div class="cands">${candBtns(cand.dates, 'date', d => d.replace(/-/g, '/'))}</div></div>
    <div class="field"><label for="f-payee">${isTransport ? '交通機関' : '病院・薬局'}</label><div class="box"><input id="f-payee" type="text" value="${esc(r.payee)}" data-f="payee" maxlength="40" placeholder="${isTransport ? '例: JR、市営バス' : '例: ○○クリニック'}"></div>
      <div class="cands">${candBtns(cand.payees, 'payee')}</div></div>
    <div class="field"><label for="f-amount">金額</label><div class="box"><input id="f-amount" type="text" inputmode="numeric" value="${r.amount === '' ? '' : yen(r.amount)}" data-f="amount" placeholder="0"><span class="unit">円</span></div>
      <div class="cands">${candBtns((cand.amounts || []).filter(a => a.score >= 2).map(a => a.value), 'amount', v => yen(v) + '円')}</div></div>
    <div class="sec-title">医療を受けた人</div>
    <div class="people">${D.people.map(p => `<button class="${r.personId === p.id ? 'on' : ''}" data-act="rperson" data-id="${p.id}">${esc(p.name)}${r.personId === p.id ? I.check : ''}</button>`).join('')}<button data-act="go-persons" aria-label="家族を足す">${I.more}</button></div>
    <div class="sec-title">区分(種類)</div>
    <div class="cats">${CATS.map(c => `<button class="${r.cats && r.cats[c.key] ? 'on' : ''}" data-act="cat" data-k="${c.key}">${CAT_ICON[c.key].replace('<svg', '<svg class="ci"')}<span>${CAT_LABEL[c.key]}</span>${I.checkCircle.replace('<svg', '<svg class="ok"')}</button>`).join('')}</div>
    <details ${toInt(r.hoten) ? 'open' : ''}><summary class="note">保険金などで補てんされる金額がある時</summary>
      <div class="field" style="margin-top:8px"><label for="f-hoten">補てんされる金額</label><div class="box"><input id="f-hoten" type="text" inputmode="numeric" value="${toInt(r.hoten) ? yen(r.hoten) : ''}" data-f="hoten" placeholder="0"><span class="unit">円</span></div></div>
      <p class="note">高額療養費・入院給付金など。給付の目的になった医療費の分だけ差し引きます(<a href="${NTA.q1120}" target="_blank" rel="noopener">国税庁 No.1120</a>)。</p></details>
    <p class="note">対象になるか迷ったら<a href="${NTA.q1122}" target="_blank" rel="noopener">国税庁のページ(No.1122)</a>で確かめてください。アプリは判断をしません。</p>
    <div class="stick">
      ${isEdit
        ? `<button class="btn" data-act="save-edit">保存する</button><button class="btn sub small" data-act="delete">${I.trash}この記録を消す</button>`
        : `<button class="btn" data-act="save">${S.qi < n - 1 ? '保存して次の領収書へ' : '保存して次を撮る'} ${I.chev}</button>
           <div class="big2"><button class="btn sub small" data-act="save-home">保存して一覧へ</button><button class="btn sub small" data-act="skip">${S.qi < n - 1 ? 'これは保存しない' : '保存せずにもどる'}</button></div>`}
    </div>
  </div>`;
}

function readFields() {
  const it = S.edit || S.queue[S.qi]; if (!it) return null;
  const r = it.rec;
  const v = id => { const e = document.getElementById(id); return e ? e.value : undefined; };
  if (v('f-date') !== undefined) r.date = v('f-date');
  if (v('f-payee') !== undefined) r.payee = v('f-payee').trim();
  if (v('f-amount') !== undefined) r.amount = v('f-amount') === '' ? '' : toInt(v('f-amount'));
  if (v('f-hoten') !== undefined) r.hoten = toInt(v('f-hoten'));
  return it;
}
function validRec(r) {
  if (!r.date) return '日付を入れてください';
  if (String(r.date).slice(0, 4) !== String(D.year)) return `${D.year}年の日付ではありません。年を切り替えるか、日付を直してください`;
  if (!r.payee) return '病院・薬局の名前を入れてください';
  if (r.amount === '' || toInt(r.amount) <= 0) return '金額を入れてください';
  if (!CATS.some(c => r.cats && r.cats[c.key])) return '区分を選んでください';
  return '';
}
async function saveCurrent() {
  const it = readFields(); const r = it.rec;
  const err = validRec(r); if (err) { toast(err); return false; }
  if (!canAddRecord(owned(), D.records.length)) { go('buy', { buyReason: 'limit' }); return false; }
  const photoId = await putPhoto(it.blob);
  D.records.push({ id: uid(), kind: r.kind || 'receipt', personId: r.personId, date: r.date, payee: r.payee, cats: { ...r.cats }, amount: toInt(r.amount), hoten: toInt(r.hoten), photoId, createdAt: Date.now() });
  persist();
  URL.revokeObjectURL(it.url);
  S.queue.splice(S.qi, 1);
  toast('保存しました');
  return true;
}

// ---------- 家族 ----------
function vPersons() {
  const s = sum();
  const tot = id => (s.byPerson.find(p => p.personId === id) || { total: 0 }).total;
  return `${bar('人(家族)の管理', { back: 'home' })}<div class="body with-nav">
    <div class="card blue" style="flex-direction:row;align-items:center"><span class="avatar" style="background:#fff">${I.family}</span><p><b>医療費をまとめる人(ご家族)を登録します。</b></p></div>
    <div class="rows">${D.people.map(p => `<div class="row person-row ${D.currentPerson === p.id ? 'on' : ''}"><button class="name" style="background:none;border:0;text-align:left;padding:0;display:flex;gap:12px;align-items:center" data-act="cur" data-id="${p.id}">${I.person.replace('<svg', '<svg class="lead"')}<span>${esc(p.name)}<small>医療費の合計: ${yen(tot(p.id))}円</small></span></button>${D.currentPerson === p.id ? `<span style="color:var(--main);width:30px">${I.checkCircle}</span>` : ''}<button class="icon-btn" style="background:none;border:0;width:40px;height:40px;color:var(--sub)" data-act="person-edit" data-id="${p.id}" aria-label="${esc(p.name)}を直す">${I.edit}</button></div>`).join('')}</div>
    <p class="note">選んだ人(チェックの付いた人)が、撮る時の「医療を受けた人」になります。</p>
    <button class="btn sub" data-act="person-add">${I.plusCircle} 人(家族)を追加</button>
    <p class="note" style="text-align:center">例: 夫・妻・子・父・母・同居の家族 など<br>集計フォームでは名前が全角10文字までです。</p>
    ${owned() ? '' : '<p class="note" style="text-align:center">2人目からは「すべて使える版」で足せます。</p>'}
  </div>${nav('persons')}`;
}
function personSheet(p) {
  sheet(`<h3>${p ? '名前を直す' : '人(家族)を追加'}</h3>
    <div class="field"><label for="s-name">名前</label><div class="box"><input id="s-name" type="text" maxlength="20" value="${esc(p ? p.name : '')}" placeholder="例: 山田 花子"></div></div>
    <p class="note">確定申告の集計フォームには、この名前がそのまま入ります(全角10文字まで)。「妻」などでも記録はできますが、書き出す前に氏名にしておくと安心です。</p>
    <button class="btn" data-act="person-save" data-id="${p ? p.id : ''}">保存する</button>
    ${p && D.people.length > 1 ? `<button class="btn sub small" data-act="person-del" data-id="${p.id}">${I.trash}この人を消す</button>` : ''}
    <button class="link" data-act="close">やめる</button>`);
}

// ---------- 交通費 ----------
function vTransport() {
  const hs = D.hospitals;
  if (!hs.length) {
    return `${bar('交通費(通院の記録)', { back: 'home' })}<div class="body with-nav">
      <div class="card blue"><h3>${I.train}病院ごとに往復の運賃を覚えます</h3><p>一度入れておけば、通院した日に「今日通院した」を押すだけで交通費が1件入ります。</p></div>
      <button class="btn" data-act="hosp-add">${I.plusCircle} 病院・薬局を登録</button>
      <p class="note">電車・バスなどの通院費の扱い、タクシーや自家用車の扱いは<a href="${NTA.q1122}" target="_blank" rel="noopener">国税庁のページ(No.1122)</a>に書かれています。アプリは対象かどうかを決めません。</p>
    </div>${nav('')}`;
  }
  const h = hs.find(x => x.id === S.hospitalId) || hs[0]; S.hospitalId = h.id;
  const hist = D.records.filter(r => r.kind === 'transport' && r.hospitalId === h.id && String(r.date).startsWith(String(D.year))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const wd = d => { const dt = new Date(d + 'T00:00:00'); return isNaN(dt) ? d : `${dt.getMonth() + 1}月${dt.getDate()}日(${'日月火水木金土'[dt.getDay()]})`; };
  return `${bar('交通費(通院の記録)', { back: 'home', right: `<button class="icon-btn" data-act="transport-help" aria-label="説明">${I.help}</button>` })}<div class="body with-nav">
    <button class="row" data-act="hosp-pick" style="background:var(--panel);border-color:transparent">${I.hospital.replace('<svg', '<svg class="lead" style="color:var(--main)"')}<span class="name" style="font-size:1.3rem">${esc(h.name)}<small>${esc(h.transportName || '')}${hs.length > 1 ? `・ほかに${hs.length - 1}件(押して切り替え)` : ''}</small></span>${I.chev.replace('<svg', '<svg class="chev"')}</button>
    <div class="sec-title">往復の運賃</div>
    <div style="display:flex;gap:10px;align-items:center"><div class="field" style="flex:1;grid-template-columns:1fr"><div class="box"><input type="text" inputmode="numeric" value="${yen(h.fare)}" id="f-fare" style="text-align:right"><span class="unit">円</span></div></div><button class="pill-btn" data-act="fare-save" style="min-height:54px">変更</button></div>
    <button class="btn" data-act="went" style="min-height:76px;font-size:1.5rem">${I.train} 今日通院した</button>
    <p class="note" style="margin-top:-6px">医療を受けた人: <b>${esc(personName(D.currentPerson))}</b>(家族の画面で切り替え)</p>
    <div class="card" style="padding:0;gap:0"><div style="background:var(--panel);padding:10px 14px;font-weight:800;display:flex;gap:8px;align-items:center;border-radius:14px 14px 0 0">${I.calendar.replace('<svg', '<svg style="width:24px;height:24px"')}通院の記録(この病院)</div>
      ${hist.map(r => `<button class="rec" data-act="edit" data-id="${r.id}" style="padding:12px 14px"><span class="p" style="font-size:1.1rem">${wd(r.date)}<small>${esc(personName(r.personId))}</small></span><span class="a" style="font-size:1.1rem">${yen(r.amount)}円</span>${I.chev.replace('<svg', '<svg style="width:20px;height:20px"')}</button>`).join('') || '<div class="empty" style="margin:10px">まだありません</div>'}
    </div>
    <button class="btn sub" data-act="hosp-add">${I.plusCircle} 別の病院・薬局を登録</button>
  </div>${nav('')}`;
}
function hospSheet(h) {
  const payees = [...new Set(yearRecs().filter(r => r.kind !== 'transport').map(r => r.payee).filter(Boolean))].slice(0, 6);
  sheet(`<h3>${h ? '病院・薬局を直す' : '病院・薬局を登録'}</h3>
    <div class="field"><label for="s-hname">病院・薬局</label><div class="box"><input id="s-hname" type="text" value="${esc(h ? h.name : '')}" placeholder="例: ○○クリニック"></div></div>
    ${!h && payees.length ? `<div class="cands" style="grid-column:auto">${payees.map(p => `<button data-act="hname" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
    <div class="field"><label for="s-hfare">往復の運賃</label><div class="box"><input id="s-hfare" type="text" inputmode="numeric" value="${h ? yen(h.fare) : ''}" placeholder="0"><span class="unit">円</span></div></div>
    <div class="field"><label for="s-hvia">乗る交通機関</label><div class="box"><input id="s-hvia" type="text" value="${esc(h ? h.transportName : '')}" placeholder="例: JR、市営バス"></div></div>
    <p class="note">集計フォームの「病院・薬局などの名称」には、この交通機関の名前が入ります(国税庁の入力例「JR、○×バス」に合わせています)。区分は「その他の医療費」です。</p>
    <button class="btn" data-act="hosp-save" data-id="${h ? h.id : ''}">保存する</button>
    ${h ? `<button class="btn sub small" data-act="hosp-del" data-id="${h.id}">${I.trash}この病院を消す(記録は残ります)</button>` : ''}
    <button class="link" data-act="close">やめる</button>`);
}

// ---------- 書き出し ----------
function vExport() {
  const recs = yearRecs();
  const rows = formRows(recs, D.people, S.exportMode);
  const probs = checkRows(rows);
  return `${bar('書き出し', { back: 'home' })}<div class="body with-nav">
    <div class="card blue" style="flex-direction:row;align-items:center">${I.laptop.replace('<svg', '<svg style="width:40px;height:40px;flex:none;color:var(--main)"')}<p><b>確定申告(医療費控除)で使うファイルを作ります。</b><br><span class="note">${D.year}年・${recs.length}件</span></p></div>
    <div class="radio2"><button class="${S.exportMode === 'group' ? 'on' : ''}" data-act="xmode" data-m="group">人と病院ごとにまとめる<small>行が少なく、作成コーナーで確かめやすい</small></button><button class="${S.exportMode === 'each' ? 'on' : ''}" data-act="xmode" data-m="each">領収書1枚ずつ<small>日付も入る(${rows.length}行)</small></button></div>
    ${probs.length ? `<div class="problems"><b>書き出す前に直す所があります</b>${probs.slice(0, 6).map(p => `<span>・${esc(p.message)}</span>`).join('')}${probs.length > 6 ? `<span>ほか${probs.length - 6}件</span>` : ''}</div>` : ''}
    <button class="card export-card" data-act="xlsx" style="text-align:left">
      <span class="ficon" style="background:#1D7044">X</span>
      <span class="t"><b>医療費集計フォーム(Excel)</b><span>国税庁の医療費集計フォーム(Ver.3.1)と同じ形式で出力します${owned() ? '' : P.isApp() ? '(すべて使える版)' : '(アプリ版の機能)'}</span></span>${I.chev.replace('<svg', '<svg style="width:24px;height:24px;flex:none"')}</button>
    <button class="card export-card" data-act="pdf" style="text-align:left">
      <span class="ficon" style="background:#C62828;font-size:1rem">PDF</span>
      <span class="t"><b>領収書の写真つき PDF</b><span>領収書の写真と一覧をまとめたファイルを作成します</span></span>${I.chev.replace('<svg', '<svg style="width:24px;height:24px;flex:none"')}</button>
    <div class="card blue"><h3>${I.laptop}PC での取り込み手順</h3>
      <ol class="steps"><li>ファイルを PC に送る(メール・クラウドなど)。Excel などで一度開いて中身を確かめ、上書き保存する</li><li>国税庁の「確定申告書等作成コーナー」で医療費控除の入力に進み、「医療費集計フォームを利用する」を選ぶ</li><li>「ファイルを選択」で選んで読み込み、出た内容を必ず確かめる</li></ol>
      <p class="note">スマホだけで申告する時は、国税庁の案内では集計フォームの編集・保存は PC で行うことになっています。一覧の合計を見ながら、作成コーナーの入力画面に入れてください。</p>
    </div>
    <a class="btn sub small" href="${NTA.form}" target="_blank" rel="noopener" style="text-decoration:none">${I.external} 国税庁のページで確認する</a>
    <p class="note">Excel は国税庁ホームページの「医療費集計フォーム」を加工して作成しています(出典: 国税庁ホームページ)。セルフメディケーション税制では使えません。</p>
  </div>${nav('export')}`;
}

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

async function exportXlsx() {
  if (!canExportXlsx(owned())) { go('buy', { buyReason: 'xlsx' }); return; }
  const rows = formRows(yearRecs(), D.people, S.exportMode);
  if (!rows.length) { toast('記録がありません'); return; }
  const probs = checkRows(rows); if (probs.length) { toast('先に、赤い枠の所を直してください'); return; }
  const { fillForm, readForm } = await import('./xlsx.js');
  const tpl = new Uint8Array(await (await fetch(new URL('../vendor/iryouhi_form_v3.1.xlsx', import.meta.url))).arrayBuffer());
  const out = fillForm(tpl, rows);
  const back = readForm(out); // 書いた物を読み戻して、行の数と金額の合計を照らす
  const sumOut = back.rows.reduce((a, r) => a + toInt(r.H), 0), sumIn = rows.reduce((a, r) => a + toInt(r.amount), 0);
  if (back.rows.length !== rows.length || sumOut !== sumIn) { toast('書き出しの確かめで合いませんでした。もう一度お試しください'); return; }
  await saveFile(`医療費集計フォーム_${D.year}年分.xlsx`, out, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`${rows.length}行を書き出しました`);
}
async function exportPdf() {
  const recs = yearRecs(); if (!recs.length) { toast('記録がありません'); return; }
  toast('PDF を作っています');
  const { makePdf } = await import('./pdf.js');
  const out = await makePdf({ year: D.year, people: D.people, records: recs, sum: sum(), getPhoto });
  await saveFile(`医療費の領収書_${D.year}年分.pdf`, out, 'application/pdf');
}

// ---------- 設定 ----------
function vSettings() {
  const fsLabel = { 1: '標準', 1.12: '大きい', 1.25: 'とても大きい' }[D.fontScale || 1] || '標準';
  const row = (act, ic, t, sub, v = '') => `<button class="card set-row" data-act="${act}" style="flex-direction:row;border:1.5px solid var(--line);border-radius:14px;padding:14px 12px">${ic.replace('<svg', '<svg class="lead"')}<span style="flex:1">${t}${sub ? `<small style="display:block;font-weight:400;color:var(--sub);font-size:.85rem">${sub}</small>` : ''}</span><span class="v">${v}${I.chev}</span></button>`;
  return `${bar('設定', { back: 'home' })}<div class="body with-nav" style="gap:10px">
    ${row('backup', I.folderUp, 'バックアップの書き出し', 'データをファイルに保存します')}
    ${row('restore', I.folderDown, 'バックアップの読み込み', '保存したファイルから復元します')}
    ${row('year', I.calendar, '年の切り替え', '', `${D.year}年`)}
    ${row('font', I.text, '文字の大きさ', '', fsLabel)}
    ${row('buy', I.restore, owned() ? 'すべて使える版(購入済み)' : 'すべて使える版・購入を戻す', '機種変更後の再インストールなど')}
    ${row('privacy', I.shield, 'プライバシーについて', 'データは端末の中だけで処理します')}
    ${row('faq', I.help, 'よくある質問', '')}
    ${row('nta', I.external, '医療費控除について(国税庁)', '')}
    ${row('about', I.info, 'アプリについて', `バージョン ${VERSION}`)}
    <input type="file" id="restore-file" accept=".zip,application/zip" hidden>
  </div>${nav('settings')}`;
}

// ---------- 買う画面 ----------
// 購入の窓口の名前(iPhone・iPad は App Store、ほかは Google Play)
function storeName() { try { return window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios' ? 'App Store' : 'Google Play'; } catch (e) { return 'Google Play'; } }
// ブラウザ版: 買えないので、アプリ版へ移る案内にする(端末で出し分け・getapp.js)
function vGetApp() {
  injectGetAppCss();
  const r = S.buyReason;
  const top = { limit: `記録が${FREE_LIMIT}件になりました`, xlsx: 'Excel の書き出しはアプリ版で', person: '家族の分はアプリ版で' }[r];
  const heading = { limit: '家族の分も、1年分も、アプリで', xlsx: '集計フォームの書き出しはアプリで', person: '家族の分も、アプリでまとめられます' }[r] || '家族の分も、1年分も、アプリで';
  const sub = r === 'limit' ? `ブラウザ版で記録できるのは、本人の分の${FREE_LIMIT}件までです。アプリ版は一度の購入で、次の3つが使えるようになります。`
    : 'ブラウザ版で使えるのは、本人の分の記録だけです。アプリ版は一度の購入で、次の3つが使えるようになります。';
  const feats = [['件数の制限なし', '1年分、家族全員の領収書を記録できます', I.infinity], ['家族の追加', '人ごとに分けて合計できます', I.family], ['国税庁の集計フォーム(Excel)の書き出し', '医療費集計フォームと同じ並びで書き出せます', I.excel]];
  return `${bar('アプリ版のご案内', { back: S.back || 'home' })}${top ? `<div class="ga-top">${esc(top)}</div>` : ''}<div class="body getapp" style="--ga:var(--main);--ga-bg:var(--panel)">
    <img class="buy-art" src="img/buy_art.png" alt="">
    ${getAppHTML(CFG.get || {}, { heading, sub, features: feats, qr: 'img/qr_get.png' })}
    <div class="card blue"><p>ブラウザ版の記録は、このブラウザの中に残ります。アプリ版へは、設定の「バックアップ」で書き出したファイルを読み込んで移せます。</p></div>
    <p class="note">一度払うだけ・サブスクなし・広告なし。医療費控除の対象かどうかの判断はしません。</p>
  </div>`;
}

function vBuy() {
  const app = P.isApp();
  if (!app && !owned()) return vGetApp();
  const reason = { limit: `記録は${FREE_LIMIT}件まで使えます。続けて記録するには、すべて使える版にしてください。`, xlsx: '集計フォーム(Excel)の書き出しは、すべて使える版の機能です。', person: '家族を足すのは、すべて使える版の機能です。' }[S.buyReason] || '';
  return `${bar('すべて使える版', { back: S.back || 'home' })}<div class="body">
    <img class="buy-art" src="img/buy_art.png" alt="">
    ${reason ? `<div class="card blue"><p>${reason}</p></div>` : ''}
    <div class="badges"><span>一度払うだけ</span><span>サブスクなし</span><span>広告なし</span></div>
    <div>
      <div class="feat">${I.infinity}<div><b>件数の制限なし</b><span>1年分、家族全員の領収書を記録できます</span></div></div>
      <div class="feat"><span class="ficon-s">X</span><div><b>集計フォーム(Excel)の書き出し</b><span>国税庁の医療費集計フォームの形で書き出せます</span></div></div>
      <div class="feat">${I.family}<div><b>家族の追加</b><span>人ごとに分けて合計できます</span></div></div>
    </div>
    ${owned() ? `<div class="card blue"><p><b>購入済みです。</b>すべての機能が使えます。</p></div>`
      : app ? `<button class="btn green" data-act="purchase" ${P.busy ? 'disabled' : ''}>${P.busy ? 'お待ちください' : '購入する'}${P.price ? `(${esc(P.price)})` : ''}</button>
               <button class="link" data-act="restore-purchase">購入を戻す(機種変更・入れ直しの時)</button>`
            : `<div class="card blue"><p>ブラウザ版では購入できません。Android のアプリ版で購入すると、すべての機能が使えます。</p></div>${CFG.playUrl ? `<a class="btn" href="${CFG.playUrl}" target="_blank" rel="noopener" style="text-decoration:none">Google Play で見る</a>` : ''}`}
    ${P.message ? `<p class="note" style="text-align:center">${esc(P.message)}</p>` : ''}
    <p class="note">購入は ${storeName()} を通して行います。データは購入の後もこの端末の中だけにあります。</p>
  </div>`;
}

// ---------- 描画 ----------
function render() {
  applyFont();
  const v = { intro: vIntro, home: vHome, records: vRecords, camera: vCamera, review: vReview, persons: vPersons, transport: vTransport, export: vExport, settings: vSettings, buy: vBuy }[S.route] || vHome;
  $('#screen').innerHTML = v();
  if (S.route === 'buy' && !P.isApp()) wireGetApp($('#screen'), CFG.get || {});
  if (S.route === 'camera') startCamera();
  const rf = $('#restore-file'); if (rf) rf.onchange = () => restoreAsk(rf.files[0]);
}

// 入力欄: 直したら「触った」印を付けて、読み取りの結果で上書きしない
document.addEventListener('input', e => {
  const f = e.target.dataset && e.target.dataset.f; if (!f) return;
  const it = S.edit || S.queue[S.qi]; if (it) it.touched[f] = true;
});
document.addEventListener('focusout', e => {
  const t = e.target; if (!t || !t.dataset) return;
  if (t.dataset.f === 'amount' || t.dataset.f === 'hoten' || t.id === 'f-fare') { if (t.value !== '') t.value = yen(t.value); }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, ds = b.dataset;
  if (a === 'close') return closeSheet();
  if (a === 'intro-next') { if (S.introStep < 2) { S.introStep++; render(); } else { D.seenIntro = true; persist(); go('home'); } return; }
  if (a === 'intro-prev') { S.introStep = Math.max(0, S.introStep - 1); return render(); }
  if (a === 'intro-skip') { D.seenIntro = true; persist(); return go('home'); }
  if (a === 'go') { if (ds.to === 'buy') S.buyReason = ''; S.back = S.route; return go(ds.to); }
  if (a === 'back') { if (S.route === 'review' && !S.edit) return go('camera'); S.edit = null; return go(ds.to || 'home'); }
  if (a === 'tab') { S.homeTab = ds.tab; return render(); }
  if (a === 'th') {
    if (D.threshold.mode === 'income') { D.threshold.mode = 'fixed'; persist(); return render(); }
    sheet(`<h3>所得の5%に切り替え</h3><p>国税庁のタックスアンサー No.1120 では、その年の総所得金額等が200万円未満の人は、10万円のかわりに総所得金額等の5%の金額になります。</p>
      <div class="field"><label for="s-inc">総所得金額等</label><div class="box"><input id="s-inc" type="text" inputmode="numeric" value="${D.threshold.income ? yen(D.threshold.income) : ''}" placeholder="0"><span class="unit">円</span></div></div>
      <p class="note">総所得金額等が分からない時は、源泉徴収票や国税庁のページで確かめてください(<a href="${NTA.q1120}" target="_blank" rel="noopener">No.1120</a>)。200万円以上なら10万円のままです。</p>
      <button class="btn" data-act="th-save">切り替える</button><button class="link" data-act="close">やめる</button>`);
    return;
  }
  if (a === 'th-save') { D.threshold = { mode: 'income', income: toInt($('#s-inc').value) }; persist(); closeSheet(); return render(); }
  if (a === 'records') { S.filter = ds.person ? { person: ds.person } : ds.payee ? { payee: ds.payee } : null; return go('records'); }
  if (a === 'rename-payee') {
    sheet(`<h3>名前をまとめて直す</h3><p class="note">「${esc(S.filter.payee)}」の記録すべての名前を直します。集計フォームは全角20文字までです。</p><div class="field"><label for="s-pn">新しい名前</label><div class="box"><input id="s-pn" type="text" value="${esc(S.filter.payee)}"></div></div><button class="btn" data-act="rename-save">直す</button><button class="link" data-act="close">やめる</button>`);
    return;
  }
  if (a === 'rename-save') { const nv = $('#s-pn').value.trim(); if (!nv) return; yearRecs().forEach(r => { if ((r.payee || '(名前なし)') === S.filter.payee) r.payee = nv; }); S.filter = { payee: nv }; persist(); closeSheet(); return render(); }
  if (a === 'camera') {
    if (!canAddRecord(owned(), D.records.length)) return go('buy', { buyReason: 'limit', back: 'home' });
    return go('camera');
  }
  if (a === 'manual') {
    if (!canAddRecord(owned(), D.records.length)) return go('buy', { buyReason: 'limit', back: 'home' });
    S.edit = null; const it = { id: uid(), blob: null, url: '', status: 'done', touched: {}, rec: { personId: D.currentPerson, date: todayStr().startsWith(String(D.year)) ? todayStr() : `${D.year}-12-31`, payee: '', amount: '', hoten: 0, cats: {} }, cand: null, manual: true };
    S.queue = [it]; S.qi = 0; return go('review');
  }
  if (a === 'pick') {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = async () => { for (const f of inp.files) addToQueue(await shrink(f), f.name); if (S.queue.length) { S.qi = 0; go('review'); } };
    inp.click(); return;
  }
  if (a === 'shoot') return shoot();
  if (a === 'review') { if (S.queue.length) { S.qi = 0; S.edit = null; go('review'); } return; }
  if (a === 'zoom') { const it = S.edit || S.queue[S.qi]; if (!it || !it.url) return; const d = document.createElement('div'); d.className = 'viewer'; d.innerHTML = `<img src="${it.url}" alt=""><button class="btn" data-act="unzoom">閉じる</button>`; document.body.appendChild(d); return; }
  if (a === 'unzoom') { b.closest('.viewer').remove(); return; }
  if (a === 'cand') { readFields(); const it = S.edit || S.queue[S.qi]; it.rec[ds.key] = ds.key === 'amount' ? toInt(ds.v) : ds.v; it.touched[ds.key] = true; if (ds.key === 'payee' && !it.touched.cats) { const { guessCats } = await import('./parse.js'); it.rec.cats = guessCats(ds.v); } return render(); }
  if (a === 'rperson') { readFields(); const it = S.edit || S.queue[S.qi]; it.rec.personId = ds.id; return render(); }
  if (a === 'go-persons') { readFields(); if (!canAddPerson(owned(), D.people.length)) return go('buy', { buyReason: 'person', back: 'review' }); personSheet(null); return; }
  if (a === 'cat') { readFields(); const it = S.edit || S.queue[S.qi]; it.rec.cats = it.rec.cats || {}; it.rec.cats[ds.k] = !it.rec.cats[ds.k]; it.touched.cats = true; return render(); }
  if (a === 'save' || a === 'save-home') {
    const manual = S.queue[S.qi] && S.queue[S.qi].manual;
    if (!(await saveCurrent())) return;
    if (a === 'save-home' || manual) { if (!manual) { S.queue.forEach(q => URL.revokeObjectURL(q.url)); } S.queue = []; return go('home'); }
    if (S.qi < S.queue.length) return render();
    return go('camera');
  }
  if (a === 'skip') {
    const it = S.queue[S.qi]; if (it && it.url) URL.revokeObjectURL(it.url); S.queue.splice(S.qi, 1);
    if (S.queue.length && S.qi < S.queue.length) return render();
    return go(it && it.manual ? 'home' : 'camera');
  }
  if (a === 'edit') {
    const r = D.records.find(x => x.id === ds.id); if (!r) return;
    const blob = r.photoId ? await getPhoto(r.photoId) : null;
    S.edit = { id: r.id, blob, url: blob ? URL.createObjectURL(blob) : '', status: 'done', touched: { amount: 1, date: 1, payee: 1, cats: 1 }, rec: { ...r, cats: { ...r.cats } }, cand: null };
    S.back = S.route; return go('review');
  }
  if (a === 'save-edit') {
    const it = readFields(); const err = validRec(it.rec); if (err) return toast(err);
    const i = D.records.findIndex(x => x.id === it.id); if (i >= 0) D.records[i] = { ...D.records[i], ...it.rec, amount: toInt(it.rec.amount), hoten: toInt(it.rec.hoten) };
    persist(); if (it.url) URL.revokeObjectURL(it.url); S.edit = null; toast('直しました'); return go(S.back === 'transport' ? 'transport' : 'records');
  }
  if (a === 'delete') {
    sheet(`<h3>この記録を消しますか</h3><p>写真も消えます。元にはもどせません。</p><button class="btn" style="background:var(--warn)" data-act="delete-ok">消す</button><button class="link" data-act="close">やめる</button>`); return;
  }
  if (a === 'delete-ok') {
    const it = S.edit; const i = D.records.findIndex(x => x.id === it.id);
    if (i >= 0) { await delPhoto(D.records[i].photoId); D.records.splice(i, 1); persist(); }
    closeSheet(); S.edit = null; toast('消しました'); return go(S.back === 'transport' ? 'transport' : 'records');
  }
  // 家族
  if (a === 'cur') { D.currentPerson = ds.id; persist(); return render(); }
  if (a === 'person-add') { if (!canAddPerson(owned(), D.people.length)) return go('buy', { buyReason: 'person', back: 'persons' }); return personSheet(null); }
  if (a === 'person-edit') return personSheet(D.people.find(p => p.id === ds.id));
  if (a === 'person-save') {
    const name = $('#s-name').value.trim(); if (!name) return toast('名前を入れてください');
    if ([...zenkaku(name)].length > 10) toast('集計フォームは10文字までです。書き出す前に短くしてください');
    if (ds.id) { D.people.find(p => p.id === ds.id).name = name; }
    else { const p = { id: uid(), name }; D.people.push(p); D.currentPerson = p.id; if (S.route === 'review') { const it = S.edit || S.queue[S.qi]; if (it) it.rec.personId = p.id; } }
    persist(); closeSheet(); return render();
  }
  if (a === 'person-del') {
    const n = D.records.filter(r => r.personId === ds.id).length;
    if (n) { toast(`この人の記録が${n}件あります。先に記録を消すか、別の人に直してください`); return; }
    D.people = D.people.filter(p => p.id !== ds.id); if (D.currentPerson === ds.id) D.currentPerson = D.people[0].id; persist(); closeSheet(); return render();
  }
  // 交通費
  if (a === 'hosp-add') return hospSheet(null);
  if (a === 'hname') { $('#s-hname').value = ds.v; return; }
  if (a === 'hosp-pick') {
    sheet(`<h3>病院・薬局を選ぶ</h3>${D.hospitals.map(h => `<button class="row" data-act="hosp-sel" data-id="${h.id}"><span class="name">${esc(h.name)}<small>${esc(h.transportName || '')}</small></span><span class="amt">${yen(h.fare)}<small>円</small></span></button>`).join('')}
      <button class="btn sub small" data-act="hosp-edit">${I.edit}今の病院を直す</button><button class="link" data-act="close">閉じる</button>`); return;
  }
  if (a === 'hosp-sel') { S.hospitalId = ds.id; closeSheet(); return render(); }
  if (a === 'hosp-edit') { closeSheet(); return hospSheet(D.hospitals.find(h => h.id === S.hospitalId)); }
  if (a === 'hosp-save') {
    const name = $('#s-hname').value.trim(), fare = toInt($('#s-hfare').value), via = $('#s-hvia').value.trim();
    if (!name) return toast('病院・薬局の名前を入れてください'); if (!fare) return toast('往復の運賃を入れてください');
    if (ds.id) Object.assign(D.hospitals.find(h => h.id === ds.id), { name, fare, transportName: via });
    else { const h = { id: uid(), name, fare, transportName: via }; D.hospitals.push(h); S.hospitalId = h.id; }
    persist(); closeSheet(); return render();
  }
  if (a === 'hosp-del') { D.hospitals = D.hospitals.filter(h => h.id !== ds.id); S.hospitalId = null; persist(); closeSheet(); return render(); }
  if (a === 'fare-save') { const h = D.hospitals.find(x => x.id === S.hospitalId); h.fare = toInt($('#f-fare').value); persist(); toast('運賃を変えました'); return render(); }
  if (a === 'went') {
    if (!canAddRecord(owned(), D.records.length)) return go('buy', { buyReason: 'limit', back: 'transport' });
    const h = D.hospitals.find(x => x.id === S.hospitalId); if (!h.fare) return toast('先に往復の運賃を入れてください');
    const today = todayStr();
    const rec = transportRecord({ hospital: { ...h, transportName: h.transportName || ('交通費 ' + h.name).slice(0, 20) }, personId: D.currentPerson, date: String(D.year) === today.slice(0, 4) ? today : `${D.year}-12-31` });
    rec.hospitalId = h.id;
    if (D.records.some(r => r.kind === 'transport' && r.hospitalId === h.id && r.date === rec.date && r.personId === rec.personId)) {
      sheet(`<h3>今日の分はもう入っています</h3><p>同じ日にもう1回入れますか(1日に2回通院した時など)。</p><button class="btn" data-act="went-ok">もう1件入れる</button><button class="link" data-act="close">やめる</button>`); S._pendingRec = rec; return;
    }
    D.records.push(rec); persist(); toast(`${yen(rec.amount)}円の交通費を入れました`); return render();
  }
  if (a === 'went-ok') { D.records.push(S._pendingRec); S._pendingRec = null; persist(); closeSheet(); toast('入れました'); return render(); }
  if (a === 'transport-help') {
    sheet(`<h3>交通費について</h3><p>国税庁のタックスアンサー No.1122 では、診療を受けるために直接必要な通院費が対象の例に挙がっています。タクシー代は電車やバスが利用できない場合を除き含まれず、自家用車のガソリン代や駐車場代は含まれない、とされています。</p><p class="note">アプリは対象かどうかを決めません。<a href="${NTA.q1122}" target="_blank" rel="noopener">国税庁のページ</a>で確かめてください。</p><button class="btn" data-act="close">閉じる</button>`); return;
  }
  // 書き出し
  if (a === 'xmode') { S.exportMode = ds.m; return render(); }
  if (a === 'xlsx') return exportXlsx().catch(err => toast('書き出せませんでした: ' + err.message));
  if (a === 'pdf') return exportPdf().catch(err => toast('PDF を作れませんでした: ' + err.message));
  // 設定
  if (a === 'backup') { toast('バックアップを作っています'); const z = await makeBackup(D); return saveFile(backupName(), z, 'application/zip'); }
  if (a === 'restore') { $('#restore-file').click(); return; }
  if (a === 'restore-ok') {
    try { const d = await restoreBackup(S._restore); D = d; persist(); closeSheet(); toast(`読み込みました(${D.records.length}件)`); return go('home'); }
    catch (err) { closeSheet(); return toast(err.message || '読み込めませんでした'); }
  }
  if (a === 'year') {
    const ys = [...new Set([new Date().getFullYear(), new Date().getFullYear() - 1, ...D.records.map(r => +String(r.date).slice(0, 4)).filter(Boolean)])].sort((x, y) => y - x);
    sheet(`<h3>年の切り替え</h3><p class="note">医療費控除は1月1日〜12月31日に支払った分で数えます(国税庁 No.1120)。</p>${ys.map(y => `<button class="row" data-act="year-set" data-y="${y}"><span class="name">${y}年</span><span class="amt">${recordsOfYear(D.records, y).length}<small>件</small></span>${D.year === y ? `<span style="color:var(--main);width:28px">${I.checkCircle}</span>` : ''}</button>`).join('')}<button class="link" data-act="close">閉じる</button>`); return;
  }
  if (a === 'year-set') { D.year = +ds.y; persist(); closeSheet(); return render(); }
  if (a === 'font') {
    sheet(`<h3>文字の大きさ</h3><div class="sizes">${[[1, '標準'], [1.12, '大きい'], [1.25, 'とても大きい']].map(([v, l]) => `<button class="${(D.fontScale || 1) === v ? 'on' : ''}" data-act="font-set" data-v="${v}" style="font-size:${v}rem">${l}</button>`).join('')}</div><button class="link" data-act="close">閉じる</button>`); return;
  }
  if (a === 'font-set') { D.fontScale = +ds.v; persist(); applyFont(); closeSheet(); return render(); }
  if (a === 'buy') { S.buyReason = ''; S.back = 'settings'; return go('buy'); }
  if (a === 'privacy') {
    sheet(`<h3>プライバシーについて</h3><p>領収書の写真、読み取った文字、記録はすべてこの端末の中に保存します。読み取り(文字の認識)も端末の中で行い、外へは送りません。</p><p>アカウントの登録はありません。広告は入れていません。アプリ版の購入の確認だけ、${storeName()} と購入の管理のサービス(RevenueCat)と通信します。このとき記録や写真は送りません。</p><p>バックアップのファイルは、自分で選んだ保存先に置かれます。</p><button class="btn" data-act="close">閉じる</button>`); return;
  }
  if (a === 'faq') {
    sheet(`<h3>よくある質問</h3>
      <p><b>この医療費は対象になりますか</b><br>アプリは判断しません。<a href="${NTA.q1122}" target="_blank" rel="noopener">国税庁のタックスアンサー No.1122</a>などで確かめてください。</p>
      <p><b>スマホの作成コーナーで Excel を読み込めますか</b><br>国税庁の集計フォームのページでは、スマホで使う場合も、編集・保存は推奨環境の PC で行うよう案内されています。PC で開いて確かめてから読み込むのが確実です。</p>
      <p><b>機種を変えるときは</b><br>設定の「バックアップの書き出し」でファイルを作り、新しい端末で「バックアップの読み込み」をしてください。</p>
      <p><b>領収書の紙は捨ててよいですか</b><br>国税庁のページには、医療費の領収書は自宅で5年間保管する必要があると書かれています。写真は紙の代わりになりません。</p>
      <button class="btn" data-act="close">閉じる</button>`); return;
  }
  if (a === 'nta') { window.open(NTA.koujo, '_blank', 'noopener'); return; }
  if (a === 'about') {
    sheet(`<h3>医療費控除 領収書まとめ</h3><p>バージョン ${VERSION}</p><p class="note">集計フォームの書き出しは、国税庁ホームページの「医療費集計フォーム」(Ver.3.1)を加工して作成しています。出典: 国税庁ホームページ(${esc(NTA.form)})。このアプリは国税庁とは関係ありません。</p><p class="note">文字の読み取りに tesseract.js(Apache License 2.0)、ファイルの圧縮に fflate(MIT)を使っています。</p><button class="btn" data-act="close">閉じる</button>`); return;
  }
  if (a === 'purchase') { await P.buy(); return; }
  if (a === 'restore-purchase') { await P.restore(); return; }
});

function restoreAsk(file) {
  if (!file) return;
  file.arrayBuffer().then(buf => {
    S._restore = new Uint8Array(buf);
    sheet(`<h3>バックアップを読み込みますか</h3><p>今この端末にある記録(${D.records.length}件)は、バックアップの中身に置きかわります。</p><button class="btn" data-act="restore-ok">読み込む</button><button class="link" data-act="close">やめる</button>`);
  });
}

$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
P.onChange = () => { if (S.route === 'buy' || S.route === 'home' || S.route === 'export' || S.route === 'settings') render(); };
P.init();
render();
