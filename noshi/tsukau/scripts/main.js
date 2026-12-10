// 画面の流れ: 用途 → 決まりと入力 → 見本 → なぞる。見た目は ChatGPT の画面の案(notes/ui_chatgpt)に合わせた。
import { OCCASIONS, FAITHS, decide, INK_LABEL, BAGS } from './rules.js';
import { outerSvg, nakaFrontSvg, nakaBackSvg, envelopeFrontSvg } from './layout.js';
import { normalizePostal } from './daiji.js';
import { lookup, RELATIONS, AGES, SOURCES, KODEN, WEDDING, OTOSHIDAMA, OTOSHIDAMA_SOURCE } from './soba.js';
import { PAID } from './config.js';
import { Unlock, UNLOCK_STATE } from './purchase.js';
import { openTrace, loadPxPerMm, savePxPerMm, pxPerMmFromCardWidth, CARD_W, CARD_H } from './trace.js';

const $ = s => document.querySelector(s);
const purchase = new Unlock();
const locked = tab => !purchase.owned && PAID.tabs.includes(tab);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const state = {
  occasion: null, faith: 'unknown', omote: '', names: ['', '', ''], company: '', amount: '',
  postal: '', address: '', addrStyle: 'choume', to: '', honorific: '様', note: '履歴書在中', envKind: 'naga3',
  tab: 'outer', bagW: null, bagH: null, sobaKind: 'koden',
};
const history = [];

function rule() { return state.occasion ? decide(state.occasion, state.faith) : null; }
const mourning = () => state.occasion === 'funeral' || state.occasion === 'memorial';

// --- 画面の切り替え ---
function show(id, push = true) {
  const cur = document.querySelector('[data-screen]:not([hidden])');
  if (push && cur && cur.dataset.screen !== id) history.push(cur.dataset.screen);
  document.querySelectorAll('[data-screen]').forEach(s => s.hidden = s.dataset.screen !== id);
  $('#back').hidden = id === 'home';
  document.body.classList.toggle('mourning', id !== 'home' && id !== 'soba' && mourning());
  window.scrollTo(0, 0);
}
function back() { show(history.pop() || 'home', false); }

// --- はじめ ---
function renderOccasions() {
  $('#occasions').innerHTML = OCCASIONS.map(o =>
    `<button type="button" class="occ" data-id="${o.id}"><img src="img/occ_${o.id}.png" alt="" onerror="this.remove()"><span>${o.label}</span></button>`).join('');
  $('#occasions').onclick = e => {
    const b = e.target.closest('.occ'); if (!b) return;
    state.occasion = b.dataset.id;
    state.faith = 'unknown';
    const r = rule();
    state.omote = r.omote;
    state.tab = state.occasion === 'envelope' ? 'envelope' : 'outer';
    const bag = BAGS[r.bag];
    state.bagW = bag.w; state.bagH = bag.h;
    $('#bagW').value = bag.w; $('#bagH').value = bag.h;
    show('input');
    renderAll();
  };
}

function renderFaiths() {
  const o = OCCASIONS.find(x => x.id === state.occasion);
  $('#faithBox').hidden = !(o && o.needsFaith);
  $('#faithBox').innerHTML = FAITHS.map(f => `<button type="button" role="radio" aria-checked="${f.id === state.faith}" data-f="${f.id}" class="${f.id === state.faith ? 'on' : ''}">${f.label}</button>`).join('');
}

function renderRule() {
  const r = rule();
  if (!r || state.occasion === 'envelope') { $('#ruleCard').hidden = true; return; }
  $('#ruleCard').hidden = false;
  const alts = [r.omote, ...r.alts];
  $('#ruleCard').innerHTML = `<div class="omote">${esc(state.omote)}</div>
    <table><tr><th>水引</th><td>${esc(r.mizuhiki)}</td></tr><tr><th>墨</th><td>${INK_LABEL[r.ink]}</td></tr><tr><th>のし</th><td>${r.noshi ? 'あり' : 'なし'}</td></tr></table>
    ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    ${alts.length > 1 ? `<div class="alts"><span class="small">ほかの書き方</span>${alts.map(a => `<button type="button" data-omote="${esc(a)}" class="${a === state.omote ? 'on' : ''}">${esc(a)}</button>`).join('')}</div>` : ''}
    <p class="small">一般的な例です。地域や家のならわしで違う時があります。</p>`;
}

function renderForm() {
  const env = state.occasion === 'envelope';
  document.querySelectorAll('.only-bag').forEach(el => el.hidden = env);
  document.querySelectorAll('.only-env').forEach(el => el.hidden = !env);
  document.querySelectorAll('.paid-only').forEach(el => { el.disabled = !purchase.owned; el.placeholder = purchase.owned ? (el.id === 'company' ? '会社名(なくても可)' : '連名の時だけ') : 'すべて使える版'; });
  document.querySelectorAll('.paid-row').forEach(el => el.classList.toggle('is-paid', !purchase.owned));
}

// --- 見本 ---
function currentSvg(guides = true) {
  const r = rule();
  const ink = r ? r.ink : 'koi';
  const names = (purchase.owned ? state.names : state.names.slice(0, 1)).filter(Boolean);
  const company = purchase.owned ? state.company : '';
  const postal = normalizePostal(state.postal);
  switch (state.tab) {
    case 'outer': return { svg: outerSvg({ w: state.bagW, h: state.bagH, omote: state.omote, names, ink, guides, company }), w: state.bagW, h: state.bagH };
    case 'nakaF': { const b = BAGS.naka; return { svg: nakaFrontSvg({ w: b.w, h: b.h, amount: state.amount, ink, guides }), w: b.w, h: b.h }; }
    case 'nakaB': { const b = BAGS.naka; return { svg: nakaBackSvg({ w: b.w, h: b.h, postal, address: state.address, name: names[0] || '', ink, guides, addrStyle: state.addrStyle }), w: b.w, h: b.h }; }
    case 'envelope': { const b = BAGS[state.envKind]; return { svg: envelopeFrontSvg({ w: b.w, h: b.h, address: state.address, to: state.to, honorific: state.honorific, note: state.note, guides, addrStyle: state.addrStyle }), w: b.w, h: b.h }; }
  }
  return { svg: '', w: 1, h: 1 };
}

function renderPreview() {
  if (!state.occasion) return;
  const { svg } = currentSvg(true);
  $('#preview').innerHTML = svg;
  $('#preview').classList.toggle('is-locked', locked(state.tab));
  $('#paywall').hidden = !locked(state.tab);
  $('#traceBtn').hidden = locked(state.tab);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
}

// --- 包む額の目安(入力の画面の帯) ---
function sobaKind() { return state.occasion === 'funeral' ? 'koden' : state.occasion === 'wedding' ? 'wedding' : null; }
const yen = v => v.toLocaleString('ja-JP') + '円';
function sobaText(r) {
  if (!r || (r.mode == null && !r.modes && r.avg == null)) return null;
  return r.mode != null ? yen(r.mode) : r.modes ? r.modes.map(yen).join('・') : null;
}
function renderSoba() {
  const kind = sobaKind();
  $('#soba').hidden = !kind;
  if (!kind) return;
  const rel = $('#sobaRel'), age = $('#sobaAge');
  if (rel.dataset.kind !== kind) {
    rel.innerHTML = '<option value="">相手との関係</option>' + RELATIONS[kind].map(r => `<option>${r}</option>`).join('');
    age.innerHTML = '<option value="">あなたの年代</option>' + AGES[kind].map(a => `<option>${a}</option>`).join('');
    rel.dataset.kind = kind;
  }
  let html = '<p class="soba-line"><b>目安</b> 関係と年代を選ぶと出ます</p>';
  if (rel.value && age.value) {
    const r = lookup(kind, rel.value, age.value);
    const main = sobaText(r);
    if (!main && !(r && r.avg != null)) html = '<p class="soba-line">調べた資料に、この組み合わせの数字がありません(回答が少ないため)。</p>';
    else {
      html = `<p class="soba-line"><b>目安</b> <strong>${main || '―'}</strong> <span>いちばん多かった額</span></p>`
        + (r.avg != null ? `<p class="small">平均 ${yen(r.avg)}${r.n != null ? `(${r.n}人の回答)` : ''}${r.few ? '・回答が少なく、ぶれが大きい数字です' : ''}</p>` : '')
        + (r.fix ? `<p class="small">${esc(r.fix)}</p>` : '')
        + `<p class="small">出典: ${r.source.name}</p>`;
    }
  }
  $('#sobaOut').innerHTML = html;
}

// --- 包む額の目安(表の画面) ---
function renderSobaTable() {
  const k = state.sobaKind;
  document.querySelectorAll('#sobaTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  let html = '';
  if (k === 'otoshidama') {
    html = `<table class="grid"><tr><th>渡す子</th><th>いちばん多かった額</th></tr>`
      + OTOSHIDAMA.map(o => `<tr><th>${o.grade}</th><td>${o.band}${o.note ? `<br><span class="small">${o.note}</span>` : ''}</td></tr>`).join('') + '</table>'
      + `<p class="small">目安です。出典: ${OTOSHIDAMA_SOURCE.name}(${OTOSHIDAMA_SOURCE.who}、${OTOSHIDAMA_SOURCE.period})</p>`;
  } else {
    const t = k === 'koden' ? KODEN : WEDDING, ages = AGES[k], src = SOURCES[k];
    html = `<p class="small">表の数字は「いちばん多かった額」です。― は回答が少なく、資料に数字がない所です。60代・70代以上は、表を横に動かすと見られます。</p>`
      + `<div class="scroll-x"><table class="grid"><tr><th>関係</th>${ages.map(a => `<th>${a}</th>`).join('')}</tr>`
      + Object.keys(t).map(rel => `<tr><th>${rel}</th>${ages.map(a => { const v = sobaText(t[rel][a]); return `<td>${v ? v.replace('円', '') : '―'}</td>`; }).join('')}</tr>`).join('')
      + `</table></div><p class="small">単位は円。目安です。出典: ${src.name}「${src.table}」(${src.who}、${src.period})</p>`;
  }
  $('#sobaTable').innerHTML = html;
}

function renderAll() { renderFaiths(); renderRule(); renderForm(); renderSoba(); renderPreview(); }

function bindInputs() {
  const bind = (sel, key, fn) => $(sel).addEventListener('input', e => { state[key] = fn ? fn(e.target.value) : e.target.value; renderPreview(); });
  bind('#name1', 'names', v => [v, state.names[1], state.names[2]]);
  bind('#name2', 'names', v => [state.names[0], v, state.names[2]]);
  bind('#name3', 'names', v => [state.names[0], state.names[1], v]);
  bind('#company', 'company');
  bind('#amount', 'amount');
  bind('#postal', 'postal');
  bind('#address', 'address');
  bind('#to', 'to');
  bind('#note', 'note');
  $('#honorific').addEventListener('change', e => { state.honorific = e.target.value; renderPreview(); });
  $('#envKind').addEventListener('change', e => { state.envKind = e.target.value; renderPreview(); });
  $('#addrStyle').addEventListener('change', e => { state.addrStyle = e.target.value; renderPreview(); });
  $('#bagW').addEventListener('input', e => { const v = +e.target.value; if (v >= 40 && v <= 400) { state.bagW = v; renderPreview(); } });
  $('#bagH').addEventListener('input', e => { const v = +e.target.value; if (v >= 40 && v <= 400) { state.bagH = v; renderPreview(); } });
  $('#faithBox').onclick = e => { const f = e.target.dataset.f; if (f) { state.faith = f; state.omote = rule().omote; renderAll(); } };
  $('#ruleCard').onclick = e => { const a = e.target.dataset.omote; if (a) { state.omote = a; renderRule(); renderPreview(); } };
  $('#tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { state.tab = t; renderPreview(); } };
  $('#sobaTabs').onclick = e => { const k = e.target.dataset.k; if (k) { state.sobaKind = k; renderSobaTable(); } };
  $('#back').onclick = back;
  $('#toPreview').onclick = () => { show('preview'); renderPreview(); };
  $('#sobaBtn').onclick = () => { show('soba'); renderSobaTable(); };
  $('#paywall').onclick = onPaywallClick;
  $('#sheetPaywall').onclick = onPaywallClick;
  $('#menuBtn').onclick = openSheet;
  $('#unlockHomeBtn').onclick = openSheet;
  $('#sheet').querySelector('[data-a=close]').onclick = closeSheet;
  $('#sheet').querySelector('[data-a=calib]').onclick = () => { closeSheet(); openCalib(); };
  $('#sheet').querySelector('[data-a=soba]').onclick = () => { closeSheet(); show('soba'); renderSobaTable(); };
  $('#sobaRel').onchange = renderSoba;
  $('#sobaAge').onchange = renderSoba;
  $('#traceBtn').onclick = async () => {
    const cal = loadPxPerMm();
    if (!cal.calibrated) { openCalib(() => $('#traceBtn').click()); return; }
    const { svg, w, h } = currentSvg(true);
    await openTrace({ svgText: svg, wMm: w, hMm: h, pxPerMm: cal.value });
  };
  $('#calibBtn').onclick = () => openCalib();
}

// --- 物差し合わせ ---
function openCalib(after) {
  const cal = loadPxPerMm();
  let px = cal.value * CARD_W;
  const box = $('#calib');
  const rect = box.querySelector('.card');
  const draw = () => { rect.style.width = px.toFixed(1) + 'px'; rect.style.height = (px * CARD_H / CARD_W).toFixed(1) + 'px'; };
  const range = box.querySelector('input[type=range]');
  range.max = Math.round(Math.max(window.innerWidth, 400) * 1.2);
  range.value = px;
  range.oninput = () => { px = +range.value; draw(); };
  box.querySelector('[data-a=minus]').onclick = () => { px -= 0.5; range.value = px; draw(); };
  box.querySelector('[data-a=plus]').onclick = () => { px += 0.5; range.value = px; draw(); };
  box.querySelector('[data-a=save]').onclick = () => { savePxPerMm(pxPerMmFromCardWidth(px)); renderRuler(); box.hidden = true; after && after(); };
  box.querySelector('[data-a=cancel]').onclick = () => { box.hidden = true; };
  box.hidden = false; draw(); renderRuler();
}

function renderRuler() {
  const cal = loadPxPerMm();
  $('#ruler').style.width = (100 * cal.value).toFixed(1) + 'px';
  $('#rulerNote').textContent = cal.calibrated ? '上の線が 10cm です。合わせたあと、手元の定規で確かめられます。' : '';
  $('#ruler').hidden = !cal.calibrated;
}

// 購入の枠。見本の画面(鍵のついたタブ)と、右上の ⋮・はじめの画面のボタンから開く枠の2か所に同じ中身を出す
function paywallHtml(inSheet) {
  if (purchase.owned) {
    return '<p>すべて使える版になっています。中袋・封筒・連名・会社名が使えます。</p>'
      + (purchase.state === UNLOCK_STATE.READY ? '<button type="button" class="text-link center-block" data-a="restore">購入を戻す</button>' : '')
      + (purchase.message ? `<p class="small">${esc(purchase.message)}</p>` : '');
  }
  const head = inSheet
    ? '<p>中袋の表・中袋の裏・封筒・連名(3人まで)・会社名が使えるようになります。買い切りで、続けての支払いはありません。外包みの表書きと名前は、買わなくてもなぞれます。</p>'
    : '<p>中袋・封筒・連名は「すべて使える版」(買い切り)で使えます。外包みの表書きと名前は、このままなぞれます。</p>';
  let body;
  if (purchase.state === UNLOCK_STATE.WEB) body = '<p class="small">ブラウザ版では購入できません。アプリ版で使えます。 <a href="../apuri/">アプリ版の入れ方 ›</a></p>';
  else if (purchase.state === UNLOCK_STATE.NO_KEY) body = '<p class="small">購入の準備をしています。</p>';
  else if (purchase.state === UNLOCK_STATE.LOADING) body = '<p class="small">読み込んでいます…</p>';
  else if (purchase.failed) body = `<p class="small">ストアの品を読み込めませんでした。通信のよい所で、もう一度お試しください。</p><button type="button" class="primary" data-a="reload"${purchase.busy ? ' disabled' : ''}>${purchase.busy ? '読み込んでいます…' : 'もう一度読み込む'}</button><button type="button" class="text-link center-block" data-a="restore">購入を戻す</button>`;
  else body = `<button type="button" class="primary" data-a="buy"${purchase.canBuy ? '' : ' disabled'}>すべて使える版にする${purchase.price ? '(' + esc(purchase.price) + ')' : ''}</button><button type="button" class="text-link center-block" data-a="restore">購入を戻す</button>`;
  return head + body + (purchase.message ? `<p class="small">${esc(purchase.message)}</p>` : '');
}
function renderPaywall() {
  $('#paywall').innerHTML = paywallHtml(false);
  $('#sheetPaywall').innerHTML = paywallHtml(true);
  const entry = $('#unlockHomeBtn');
  entry.classList.toggle('is-owned', purchase.owned);
  entry.innerHTML = purchase.owned ? 'すべて使える版になっています <span aria-hidden="true">›</span>' : '中袋・封筒・連名は <b>すべて使える版</b> <span aria-hidden="true">›</span>';
}
function onPaywallClick(e) {
  const a = e.target.closest('[data-a]'); if (!a) return;
  if (a.dataset.a === 'buy') purchase.buy();
  if (a.dataset.a === 'restore') purchase.restore();
  if (a.dataset.a === 'reload') purchase.reload();
}
function openSheet() { renderPaywall(); $('#sheet').hidden = false; $('#sheet').scrollTop = 0; }
function closeSheet() { $('#sheet').hidden = true; }

purchase.subscribe(() => { renderPaywall(); renderForm(); renderPreview(); });
renderOccasions();
bindInputs();
renderPaywall();
purchase.start();
show('home', false);
// サイトの書き方の案内から #funeral のように来た時は、その用途を開く
const fromHash = location.hash.slice(1);
if (OCCASIONS.some(o => o.id === fromHash)) $(`#occasions .occ[data-id="${fromHash}"]`).click();
