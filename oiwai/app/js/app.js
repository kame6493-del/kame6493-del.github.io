// はじめてのおいわい — 画面。端末の中だけで動き、入れた内容も写真も外へ送らない。
import { milestones, shichigosanTable, nextUp, dayNumber, diffDays, addDays, parse } from './milestones.js';
import { rokuyo, ROKUYO_NOTE, lunarDate } from './rokuyo.js';
import { HOLIDAYS } from './holidays.js';
import { PREP } from './prep.js';
import { FRAMES, SIZE, drawCard, headline } from './card.js';
import { resync, stopAll, canRemind, calendarText } from './reminders.js';
import { readAll, writeAll, newId } from './keep.js';
import { Ticket } from './ticket.js';

const CONF = globalThis.OIWAI;
const ticket = new Ticket(CONF.ticket);
const PASS = 'ぜんぶ使えるチケット';
let D = readAll();
let tab = 'days';
let page = null; // {type:'event', id} | {type:'kid', id|null} | {type:'ticket'} | {type:'about'}
let cardState = { evId: null, frame: 'kohaku', img: null, shiftY: 0 };

const $ = (q, el = document) => el.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = '日月火水木金土';
const wd = (s) => WD[new Date(parse(s)).getUTCDay()];
const jp = (s) => { const [y, m, d] = s.split('-').map(Number); return `${y}年${m}月${d}日(${wd(s)})`; };
const jpS = (s) => { const [y, m, d] = s.split('-').map(Number); return `${y === new Date().getFullYear() ? '' : y + '/'}${m}/${d}(${wd(s)})`; };
const short = (s) => { const [, m, d] = s.split('-').map(Number); return `${m}/${d}(${wd(s)})`; };
const todayStr = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const paid = () => ticket.have;
const kid = () => D.kids.find((k) => k.id === D.current) || D.kids[0] || null;
const eventsOf = (k) => (k ? milestones({ birth: k.birth, sex: k.sex, dayOne: D.dayOne }) : []);
const rokuyoTag = (s) => { const r = rokuyo(s); return r ? `<span class="rk rk-${r}">${r}</span>` : ''; };
const offDay = (s) => wd(s) === '土' || wd(s) === '日' || HOLIDAYS[s];

function save() { writeAll(D); draw(); remindLater(); }
let remindTimer = 0;
function remindLater() {
  clearTimeout(remindTimer);
  remindTimer = setTimeout(async () => {
    if (!canRemind()) return;
    try {
      if (!D.remind) { await stopAll(); return; }
      // 無料は1人目だけ。チケットがあれば全員
      const kids = (paid() ? D.kids : D.kids.slice(0, 1)).map((k) => ({ id: k.id, name: k.name, events: eventsOf(k).map((e) => ({ ...e, rokuyo: rokuyo(e.date) })) }));
      await resync(kids);
    } catch (e) { console.warn(e); }
  }, 400);
}

function locked(what) {
  return `<div class="locked"><p>${esc(what)}は「${PASS}」で使えます。</p><button class="btn ghost" data-go="ticket">${PASS}を見る</button></div>`;
}

// ---------- はじめに ----------
function kidForm(k) {
  const v = k || { name: '', birth: '', sex: '' };
  return `
  <label class="lab">呼び名(なくても大丈夫)</label>
  <input id="f-name" maxlength="12" value="${esc(v.name)}" placeholder="例: はるちゃん">
  <label class="lab">生年月日</label>
  <input id="f-birth" type="date" value="${esc(v.birth)}" min="2015-01-01" max="2032-12-31">
  <label class="lab">男の子・女の子</label>
  <div class="seg" id="f-sex">
    ${[['girl', '女の子'], ['boy', '男の子'], ['', '選ばない']].map(([x, t]) => `<button data-sex="${x}" class="${v.sex === x ? 'on' : ''}">${t}</button>`).join('')}
  </div>
  <p class="small">お宮参りの日数・初節句・七五三の年が、男の子と女の子で違うためです。選ばない時は両方を出します。</p>`;
}
function viewWelcome() {
  return `
  <div class="welcome">
    <img class="hero" src="img/hero.jpg" alt="">
    <h2>赤ちゃんのお祝いの日を、まとめて。</h2>
    <p>生年月日を入れると、お宮参り・お食い初め・ハーフバースデー・初節句・1歳・七五三の日付と六曜を出します。</p>
  </div>
  <div class="panel">${kidForm(null)}
    <button class="btn wide" id="f-save">日取りを出す</button>
    <p class="small center">入れた内容は、この端末の中だけに置きます。</p>
  </div>`;
}

// ---------- 日取り ----------
function viewDays() {
  const k = kid();
  if (!k) return viewWelcome();
  const list = eventsOf(k);
  const t = todayStr();
  const nx = nextUp(list, t);
  const age = diffDays(k.birth, t);
  let h = '';
  if (D.kids.length > 1 || paid()) {
    h += `<div class="kids">${D.kids.map((x, i) => {
      const lock = !paid() && i > 0;
      return `<button class="chip ${x.id === k.id ? 'on' : ''}" data-kid="${x.id}" ${lock ? 'disabled' : ''}>${esc(x.name || '赤ちゃん' + (i + 1))}</button>`;
    }).join('')}<button class="chip add" data-go="kid-new">+ 追加</button></div>`;
  }
  h += `<section class="today">
    <div class="who">${esc(k.name || '赤ちゃん')}<span>${age >= 0 ? `きょうで生後${dayNumber(k.birth, t, D.dayOne)}日` : `生まれるまで あと${-age}日`}</span></div>`;
  if (nx) {
    h += `<button class="nextcard" data-ev="${nx.id}">
      <span class="lab2">つぎのお祝い</span>
      <span class="nt">${esc(nx.title)}</span>
      <span class="nd">${jp(nx.date)} ${rokuyoTag(nx.date)}</span>
      <span class="left">${nx.left === 0 ? 'きょう' : `あと${nx.left}日`}</span>
      <img src="img/baby.png" alt="">
    </button>`;
  }
  h += `</section><h3>お祝いの日の一覧</h3><ol class="tl">`;
  for (const e of list) {
    const past = e.date < t;
    h += `<li class="${past ? 'past' : ''}${nx && nx.id === e.id ? ' nx' : ''} k-${e.kind}"><button data-ev="${e.id}">
      <span class="dot"></span>
      <span class="tt">${esc(e.title)}</span>
      <span class="dd">${jpS(e.date)}${rokuyoTag(e.date)}</span>
      <span class="nn">${esc(e.note)}</span>
    </button></li>`;
  }
  h += `</ol><p class="small">日付は目安です。日数の数え方は「${D.dayOne ? '生まれた日を1日目' : '生まれた日を0日目'}」で出しています(設定で変えられます)。地域や家の慣わし、赤ちゃんとお母さんの体調を優先してください。</p>`;
  if (!canRemind()) h += `<p><button class="btn ghost" id="ics">カレンダーに入れる(.ics)</button></p>`;
  else if (D.remind) h += `<p class="small">お祝いの1週間前と前の日の朝9時に、お知らせします。</p>`;
  if (D.kids.length === 1 && !paid()) h += `<p><button class="btn ghost" data-go="kid-new">きょうだいを追加</button></p>`;
  return h;
}

function nearbyDays(date, span = 10) {
  const out = [];
  for (let i = -span; i <= span; i++) {
    const s = addDays(date, i);
    if (i === 0 || offDay(s)) out.push(s);
  }
  return out;
}

function viewEvent(id) {
  const k = kid();
  const e = eventsOf(k).find((x) => x.id === id);
  if (!e) { page = null; return viewDays(); }
  const r = rokuyo(e.date);
  const l = lunarDate(e.date);
  let h = `<button class="back" data-back>← 一覧へ</button>
  <section class="evhead k-${e.kind}"><h2>${esc(e.title)}</h2>
    <div class="big">${jp(e.date)}</div>
    <div>${r ? `${rokuyoTag(e.date)} <span class="small">${ROKUYO_NOTE[r]}</span>` : '<span class="small">六曜は2024〜2032年だけ出せます</span>'}</div>
    ${l ? `<div class="small">旧暦 ${l.leap ? '閏' : ''}${l.month}月${l.day}日</div>` : ''}
    ${e.day ? `<div class="small">生後${e.day}日目(${D.dayOne ? '生まれた日を1日目' : '生まれた日を0日目'}と数えた日)</div>` : ''}
  </section>
  <p class="note">目安: ${esc(e.note)}</p>`;
  if (e.alt) h += `<p class="note">ほかの考え方では ${jp(e.alt)} ${rokuyoTag(e.alt)}</p>`;
  h += `<h3>前後の土日・祝日</h3><ul class="near">`;
  for (const s of nearbyDays(e.date)) {
    h += `<li class="${s === e.date ? 'self' : ''}"><span>${short(s)}${HOLIDAYS[s] ? ' ' + esc(HOLIDAYS[s]) : ''}</span>${rokuyoTag(s)}${s === e.date ? '<span class="small">目安の日</span>' : ''}</li>`;
  }
  h += `</ul><p class="small">六曜は気にしない家も多く、神社やお店の空き・天気・体調で決めてかまいません。</p>`;
  if (e.kind === 'shichi') {
    h += `<h3>数え年と満年齢の比べ表</h3>`;
    if (paid()) {
      h += `<table class="cmp"><tr><th>年(11/15)</th><th>数え年</th><th>満年齢</th><th></th></tr>`;
      for (const row of shichigosanTable(k.birth, k.sex)) h += `<tr class="${row.marks.length ? 'hit' : ''}"><td>${row.year}</td><td>${row.kazoe}歳</td><td>${row.man}歳</td><td>${row.marks.join('・')}</td></tr>`;
      h += `</table><p class="small">数え年は生まれた年を1歳とし、元日ごとに1つ増えます。満年齢はその年の誕生日で1つ増えます。どちらで祝ってもよいとされます。</p>`;
    } else h += locked('比べ表');
  }
  const prepKey = e.kind;
  if (PREP[prepKey]) {
    h += `<h3>準備の一覧</h3>`;
    h += paid() ? prepHtml(prepKey) : locked(`${PREP[prepKey].title}の準備の一覧`);
  }
  h += `<p><button class="btn wide" data-card="${e.id}">この日の記念カードを作る</button></p>`;
  return h;
}

function prepHtml(key) {
  const p = PREP[key];
  return p.groups.map(([g, items]) => `<div class="prep"><h4>${esc(g)}</h4><ul>${items.map((x) => `<li><label><input type="checkbox" data-chk="${esc(key + ':' + x)}" ${D.checks && D.checks[key + ':' + x] ? 'checked' : ''}> ${esc(x)}</label></li>`).join('')}</ul></div>`).join('') + '<p class="small">よく紹介される例です。地域や家、神社によって違います。</p>';
}

// ---------- 準備 ----------
function viewPrep() {
  let h = `<p class="lead">お祝いごとに、用意する物と段取りの例をまとめました。</p>`;
  for (const [key, p] of Object.entries(PREP)) {
    h += `<details class="pcard" ${paid() ? '' : ''}><summary>${esc(p.title)}<span class="small">${p.groups.map((g) => g[0]).join('・')}</span></summary>`;
    h += paid() ? prepHtml(key) : locked(`${p.title}の準備の一覧`);
    h += `</details>`;
  }
  return h;
}

// ---------- カード ----------
function viewCard() {
  const k = kid();
  if (!k) return viewWelcome();
  const list = eventsOf(k);
  if (!cardState.evId) { const n = nextUp(list, todayStr()); cardState.evId = (n || list[list.length - 1]).id; }
  const ev = list.find((e) => e.id === cardState.evId) || list[0];
  return `
  <p class="lead">写真に「生後100日」などの文字を入れた、記念のカードを作ります。写真は端末の中だけで使います。</p>
  <canvas id="cv" width="${SIZE.w}" height="${SIZE.h}" class="cv"></canvas>
  <div class="panel">
    <label class="lab">写真</label>
    <input type="file" id="photo" accept="image/*">
    <label class="lab">お祝い</label>
    <select id="c-ev">${list.map((e) => `<option value="${e.id}" ${e.id === ev.id ? 'selected' : ''}>${esc(e.title)} ${short(e.date)}</option>`).join('')}</select>
    <label class="lab">枠</label>
    <div class="seg" id="c-frame">${FRAMES.map((f) => `<button data-frame="${f.id}" class="${cardState.frame === f.id ? 'on' : ''}">${f.name}</button>`).join('')}</div>
    <label class="lab">写真の上下</label>
    <input type="range" id="c-shift" min="-1" max="1" step="0.05" value="${cardState.shiftY}">
    ${paid() ? '<button class="btn wide" id="c-save">カードを保存する</button>' : locked('記念カードの保存')}
  </div>`;
}
function paintCard() {
  const cv = $('#cv'); if (!cv) return;
  const k = kid(); const ev = eventsOf(k).find((e) => e.id === cardState.evId);
  const hl = headline(ev, ev ? dayNumber(k.birth, ev.date, D.dayOne) : 0);
  const [y, m, d] = (ev ? ev.date : todayStr()).split('-').map(Number);
  drawCard(cv.getContext('2d'), { img: cardState.img, frame: cardState.frame, big: hl.big, sub: hl.sub, name: k.name, date: `${y}.${m}.${d}`, shiftY: cardState.shiftY });
  if (!paid()) { // 見本の印
    const c = cv.getContext('2d'); c.save(); c.globalAlpha = 0.35; c.fillStyle = '#000'; c.font = '700 64px sans-serif'; c.textAlign = 'center';
    c.translate(SIZE.w / 2, SIZE.h / 2 - 150); c.rotate(-0.4); c.fillText('見本', 0, 0); c.restore();
  }
}
async function saveCard() {
  const cv = $('#cv');
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92));
  const name = `oiwai_${cardState.evId}_${Date.now()}.jpg`;
  await shareFile(name, blob, 'image/jpeg');
}
async function shareFile(name, blob, type) {
  const cap = globalThis.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const { Filesystem, Share } = cap.Plugins;
    const b64 = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
    const r = await Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' });
    await Share.share({ title: name, url: r.uri });
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([blob], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- 設定 ----------
function viewSettings() {
  let h = `<h3>子ども</h3><ul class="list">`;
  D.kids.forEach((k, i) => { h += `<li><button data-editkid="${k.id}">${esc(k.name || '赤ちゃん' + (i + 1))}<span class="small">${jp(k.birth)}生まれ</span></button></li>`; });
  h += `</ul><button class="btn ghost" data-go="kid-new">+ 子どもを追加</button>
  <h3>日数の数え方</h3>
  <div class="seg" id="s-count"><button data-one="1" class="${D.dayOne ? 'on' : ''}">生まれた日を1日目</button><button data-one="0" class="${!D.dayOne ? 'on' : ''}">0日目</button></div>
  <p class="small">「生後100日目」などは、生まれた日を1日目と数える紹介が多いです。地域や家で違うので、目安として出しています。</p>
  <h3>お知らせ</h3>
  ${canRemind() ? `<label class="sw"><input type="checkbox" id="s-remind" ${D.remind ? 'checked' : ''}> 1週間前と前の日の朝9時に知らせる</label>` : '<p class="small">ブラウザ版はお知らせの代わりに、日取りの画面から .ics をカレンダーに入れられます。</p>'}
  <h3>${PASS}</h3>
  <p>${paid() ? 'お持ちです。ありがとうございます。' : '2人目からの登録・記念カード・準備の一覧・七五三の比べ表が使えます。'}</p>
  <button class="btn ghost" data-go="ticket">${PASS}について</button>
  <h3>このアプリについて</h3>
  <ul class="list"><li><button data-go="about">日付の決め方と出典</button></li>
  <li><a href="${CONF.site}privacy.html" target="_blank" rel="noopener">プライバシーポリシー</a></li></ul>
  <p class="small">入れた内容と写真は、この端末の外へ送りません。広告はありません。</p>`;
  return h;
}
function viewKid(id) {
  const k = id ? D.kids.find((x) => x.id === id) : null;
  if (!k && D.kids.length >= 1 && !paid()) return `<button class="back" data-back>← もどる</button>${locked('2人目からの登録')}`;
  return `<button class="back" data-back>← もどる</button><h2>${k ? '子どもの情報' : '子どもを追加'}</h2><div class="panel">${kidForm(k)}
  <button class="btn wide" id="f-save" data-id="${k ? k.id : ''}">保存</button>
  ${k ? `<button class="btn danger wide" id="f-del" data-id="${k.id}">この子の情報を消す</button>` : ''}</div>`;
}
function viewTicket() {
  const st = ticket.status;
  let buy = '';
  if (paid()) buy = '<p class="ok">お持ちです。すべての機能が使えます。</p>';
  else if (st === 'browser') buy = `<p>ブラウザ版では購入できません。Android のアプリで使えます。</p><p><a class="btn" href="../get/">Android アプリの入れ方</a></p>`;
  else if (st === 'nokey') buy = '<p>準備中です。もうしばらくお待ちください。</p>';
  else buy = `<button class="btn wide" id="t-buy" ${st !== 'ready' || ticket.busy ? 'disabled' : ''}>${ticket.label ? ticket.label + 'で' : ''}購入する(買い切り)</button>`;
  return `<button class="back" data-back>← もどる</button>
  <h2>${PASS}</h2>
  <p>一度買うと、ずっと使えます(月額ではありません)。</p>
  <ul class="feat"><li>きょうだいの登録(2人目から)</li><li>記念カードの保存(枠4種)</li><li>行事ごとの準備の一覧(お食い初めの献立・お宮参りの服装など)</li><li>七五三の数え年と満年齢の比べ表</li></ul>
  <p class="small">日付の一覧・六曜・お知らせは、無料のまま使えます。</p>
  ${buy}
  ${st !== 'browser' && st !== 'nokey' ? '<button class="btn ghost wide" id="t-restore">購入を復元</button>' : ''}
  ${ticket.message ? `<p class="note">${esc(ticket.message)}</p>` : ''}
  <p class="small">支払いは Google Play の画面で行います。このアプリはカードの情報を見ません。</p>`;
}
function viewAbout() {
  return `<button class="back" data-back>← もどる</button><h2>日付の決め方と出典</h2>
  <div class="prose">
  <p>お宮参り: 男の子は生後31日目、女の子は生後32日目とする言い伝えが広く紹介されています(30〜33日目とする地域も)。いまは生後1か月ごろ、体調や天気に合わせて行う家が多いです。</p>
  <p>お食い初め: 生後100日目。生まれた日を1日目と数える紹介が多く、110日目・120日目の地域もあります(農林水産省「うちの郷土料理・お食い初め」ほか)。</p>
  <p>ハーフバースデー: 生まれて6か月の日。その月に同じ日が無い時は月の最後の日にしています。</p>
  <p>初節句: 女の子は3月3日、男の子は5月5日。生まれてすぐの時は翌年に祝う家も多いため、生後2か月に満たない時は翌年の日も出しています。</p>
  <p>七五三: 11月15日。女の子は3歳と7歳、男の子は5歳(3歳も祝う地域あり)。数え年(生まれた年を1歳とし元日ごとに1つ増える)と満年齢の両方を出しています。</p>
  <p>六曜: 国立天文台 暦計算室の「暦要項」の朔(新月)と二十四節気から旧暦の月を決め、(旧暦の月+日)を6で割った余りで出しています(2024〜2032年)。六曜は占いの一つで、根拠のある吉凶ではありません。</p>
  <p>祝日: 内閣府「国民の祝日について」の一覧(2027年まで)。</p>
  </div>`;
}

// ---------- 描き分け ----------
function draw() {
  const v = $('#view');
  const title = $('#title');
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const k = kid();
  $('#tabs').hidden = !k;
  if (page?.type === 'event') { v.innerHTML = viewEvent(page.id); title.textContent = 'お祝いの日'; }
  else if (page?.type === 'kid') { v.innerHTML = viewKid(page.id); title.textContent = '子ども'; }
  else if (page?.type === 'ticket') { v.innerHTML = viewTicket(); title.textContent = PASS; }
  else if (page?.type === 'about') { v.innerHTML = viewAbout(); title.textContent = '出典'; }
  else if (tab === 'days' || !k) { v.innerHTML = viewDays(); title.textContent = 'はじめてのおいわい'; }
  else if (tab === 'card') { v.innerHTML = viewCard(); title.textContent = '記念カード'; paintCard(); }
  else if (tab === 'prep') { v.innerHTML = viewPrep(); title.textContent = '準備'; }
  else { v.innerHTML = viewSettings(); title.textContent = '設定'; }
}

// ---------- 画面の行き来 ----------
// 履歴(history)に「どの画面か」と「送った位置 y」を持たせる。画面の「もどる」・端末の「戻る」・ブラウザの「戻る」は、どれも popstate の1か所を通る。
// d は最初の画面(日取り)からの深さ。d が 0 の時の「戻る」はアプリを終える(MainActivity.java)。
let afterBase = null;
let backAt = -1e9; // 戻る途中の二度押しで、2つ戻らないように
const depth = () => history.state?.d || 0;
const moving = () => performance.now() - backAt < 500;
const keepY = () => history.replaceState({ ...history.state, y: window.scrollY }, '');
function show(s) {
  tab = s.tab; page = s.page;
  if (page?.type === 'event' && !eventsOf(kid()).some((e) => e.id === page.id)) page = null; // 消した子の画面へ「進む」で来た時など
  draw(); window.scrollTo(0, s.y || 0);
}
function push(s) { const n = { d: depth() + 1, tab, page: null, y: 0, ...s }; history.pushState(n, ''); show(n); }
function go(p) { if (moving()) return; keepY(); push({ page: p }); }
function goBack() { if (moving() || !depth()) return; backAt = performance.now(); history.back(); }
// 最初の画面まで戻してから fn(下のタブ・保存の後)
function toBase(fn) {
  if (moving()) return;
  if (!depth()) { fn(); return; }
  backAt = performance.now(); afterBase = fn; history.go(-depth());
}
function openTab(t) { toBase(() => { if (t === 'days') show({ tab: t, page: null }); else push({ tab: t }); }); }
window.addEventListener('popstate', (ev) => {
  backAt = -1e9;
  const fn = afterBase; afterBase = null;
  if (fn) fn(); else show(ev.state || { tab: 'days', page: null });
});

function readKidForm() {
  const sexBtn = document.querySelector('#f-sex button.on');
  return { name: $('#f-name').value.trim(), birth: $('#f-birth').value, sex: sexBtn ? sexBtn.dataset.sex : '' };
}

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button, a');
  if (!t) return;
  if (t.dataset.tab) { openTab(t.dataset.tab); return; }
  if (t.dataset.back !== undefined) { goBack(); return; }
  if (t.dataset.go === 'ticket') return go({ type: 'ticket' });
  if (t.dataset.go === 'about') return go({ type: 'about' });
  if (t.dataset.go === 'kid-new') return go({ type: 'kid', id: null });
  if (t.dataset.editkid) return go({ type: 'kid', id: t.dataset.editkid });
  if (t.dataset.ev) return go({ type: 'event', id: t.dataset.ev });
  if (t.dataset.kid) { D.current = t.dataset.kid; cardState.evId = null; save(); return; }
  if (t.dataset.card) { if (moving()) return; cardState.evId = t.dataset.card; keepY(); push({ tab: 'card' }); return; }
  if (t.dataset.sex !== undefined) { t.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t)); return; }
  if (t.dataset.frame) { cardState.frame = t.dataset.frame; t.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t)); paintCard(); return; }
  if (t.dataset.one) { D.dayOne = t.dataset.one === '1'; save(); return; }
  if (t.id === 'f-save') {
    if (moving()) return;
    const f = readKidForm();
    if (!parse(f.birth)) { alert('生年月日を入れてください'); return; }
    const id = t.dataset.id;
    if (id) Object.assign(D.kids.find((k) => k.id === id), f);
    else { const k = { id: newId(), ...f }; D.kids.push(k); D.current = k.id; }
    cardState.evId = null; writeAll(D); remindLater(); openTab('days'); return;
  }
  if (t.id === 'f-del') {
    if (moving()) return;
    if (!confirm('この子の情報を消します。よろしいですか?')) return;
    D.kids = D.kids.filter((k) => k.id !== t.dataset.id);
    if (D.current === t.dataset.id) D.current = D.kids[0]?.id || null;
    writeAll(D); remindLater();
    if (D.kids.length) goBack(); else openTab('days');
    return;
  }
  if (t.id === 'ics') {
    const kids = (paid() ? D.kids : D.kids.slice(0, 1)).map((k) => ({ id: k.id, name: k.name, events: eventsOf(k) }));
    await shareFile('おいわいの日.ics', new Blob([calendarText(kids)], { type: 'text/calendar' }), 'text/calendar'); return;
  }
  if (t.id === 'c-save') { try { await saveCard(); } catch (e) { alert('保存できませんでした'); } return; }
  if (t.id === 't-buy') { await ticket.buy(); return; }
  if (t.id === 't-restore') { await ticket.bringBack(); return; }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'photo' && t.files && t.files[0]) {
    const img = new Image();
    img.onload = () => { cardState.img = img; paintCard(); };
    img.src = URL.createObjectURL(t.files[0]);
  } else if (t.id === 'c-ev') { cardState.evId = t.value; paintCard(); }
  else if (t.id === 's-remind') { D.remind = t.checked; save(); }
  else if (t.dataset.chk) { D.checks = D.checks || {}; D.checks[t.dataset.chk] = t.checked; writeAll(D); }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'c-shift') { cardState.shiftY = Number(ev.target.value); paintCard(); }
});

ticket.watch(() => { if (page?.type === 'ticket' || tab === 'settings') draw(); remindLater(); });
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--bar', `${e.target.offsetHeight}px`)).observe($('.bar')); // 「もどる」を止める高さ
history.scrollRestoration = 'manual';
if (!history.state) history.replaceState({ d: 0, tab: 'days', page: null, y: 0 }, '');
show(history.state);
ticket.open().then(() => { draw(); remindLater(); });
