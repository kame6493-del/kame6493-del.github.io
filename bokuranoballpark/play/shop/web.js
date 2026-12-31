// ブラウザ版だけに入る(make_web.py が index.html に差し込む)。課金の部品(RevenueCat・Capacitor)は入れない。ゲーム本体のコードは変えない。
// ブラウザ版で遊べる球場は浜風だけ(gate.js が見る)。
// 11/28 夜 持ち主「ブラウザ版はお試しに」: ほかの球場は鍵の札に「アプリ」を付け、決定すると「〜はアプリで遊べます」の案内(iPhone は App Store・Android は Google Play へ。1214trial)。
// 守備のキャリアは高校の段まで。社会人・プロの試合を始める所(キャリアの画面・結果の「次の試合へ」・選手カード)で「続きはアプリで」の案内を出す。
// 記録・ランキングは消さない(社会人・プロに進んでいた人もそのまま。続きの試合を始める所で案内)。アプリ版(make_www.py)は web.js を入れないので変わらない。
// ?webfull=1 で前の形(キャリアを最後まで遊べる・鍵の案内は「近日追加」)。
import { STADIUMS } from '../js/stadiums.js';

const $ = (s, r = document) => r.querySelector(s);
const NAME = Object.fromEntries(STADIUMS.map((s) => [s.id, s.name]));
const OLD = /[?&]webfull=1/.test(location.search);   // 1214trial 持ち主 12/14「お試しに戻す」: 高校まで・浜風だけに戻す(?webfull=1 で前の形)。元は 1205online 持ち主「アプリのみの表記も消して」: 「アプリ」の札と「続きはアプリで」を出さない(キャリアは最後まで・鍵の球場は「近日追加」)
const APPSTORE = 'https://apps.apple.com/jp/app/id6837152603?pt=129523583&ct=web_bokuranoballpark_play';
const GPLAY = 'https://play.google.com/store/apps/details?id=jp.bokuranoballpark.app&referrer=utm_source%3Dbokuranoballpark%26utm_medium%3Dweb%26utm_campaign%3Dplay';   // 1214trial Android 版は 12/7 に公開済み
const st = document.createElement('style');
st.textContent = '#stadiumScreen .stFree{display:none !important}#stadiumScreen .ipSoon{font-size:11px;font-weight:900;white-space:nowrap}'
  + '#ipAppGate{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,10,30,.6)}'
  + '#ipAppGate.hide{display:none}'
  + '#ipAppGate .ipG{width:min(420px,100%);max-height:calc(100% - 8px);overflow-y:auto;box-sizing:border-box;padding:22px 20px 16px;border-radius:18px;background:#fff;color:#1b2a44;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.45)}'
  + '#ipAppGate h2{margin:0 0 10px;font-size:22px;line-height:1.3;font-weight:900}'
  + '#ipAppGate p{margin:0 0 10px;font-size:14.5px;line-height:1.6;font-weight:700}'
  + '#ipAppGate small{display:block;margin:0 0 8px;font-size:12px;line-height:1.5;color:#4b6080;font-weight:700}'
  + '#ipAppGate .ipGo{display:flex;align-items:center;justify-content:center;min-height:48px;margin:12px 0 8px;border-radius:999px;background:#1462d8;color:#fff;font-size:16px;font-weight:900;text-decoration:none}'
  + '#ipAppGate .ipX{all:unset;cursor:pointer;display:block;margin:6px auto 0;padding:8px 22px;font-size:14px;font-weight:800;color:#4b6080}'
  + '.ipHsNote{display:block;margin:6px 0 0;font-size:12px;font-weight:700;line-height:1.5;color:#cfe0ff;text-align:center}';
document.head.appendChild(st);

function toast(text) {
  let t = $('#ippomeToast');
  if (!t) { t = document.createElement('div'); t.id = 'ippomeToast'; document.body.appendChild(t); }
  t.textContent = text; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}
const devKind = () => { const u = navigator.userAgent || ''; if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/i.test(u)) return 'android'; return 'pc'; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// アプリへの案内(値段・「無料」は書かない。Android は 12/7 から Google Play。1214trial)
function appGate(kind, head, body, note) {
  let el = $('#ipAppGate');
  if (!el) {
    el = document.createElement('div'); el.id = 'ipAppGate'; el.className = 'hide';
    el.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === el || e.target.closest('.ipX')) el.classList.add('hide'); });
    document.body.appendChild(el);
  }
  const d = devKind();
  const gp = `<a class="ipGo" href="${GPLAY}" target="_blank" rel="noopener">${d === 'pc' ? 'Google Play で見る(Android)' : 'Google Play で見る'}</a>`;
  const as = `<a class="ipGo" href="${APPSTORE}" target="_blank" rel="noopener">${d === 'pc' ? 'App Store で見る(iPhone)' : 'App Store で見る'}</a>`;
  const foot = d === 'android' ? gp : d === 'ios' ? as : as + gp;   // 1214trial iPhone を先に
  const xf = kind === 'career' ? '<small><a href="./app.html#xfer" style="color:#1462d8">ブラウザ版の記録をアプリへ引き継ぐ</a></small>' : '';
  el.innerHTML = `<div class="ipG" role="dialog" aria-modal="true" data-gate="${esc(kind)}"><h2>${esc(head)}</h2><p>${esc(body)}</p>${note ? `<small>${esc(note)}</small>` : ''}${foot}${xf}<button type="button" class="ipX">閉じる</button></div>`;
  el.classList.remove('hide');
  window.__ipGate = kind;   // 試験で見る
}
function openSheet(k) {
  if (OLD) { toast(`${NAME[k] || 'この球場'}は近日追加します`); return; }
  appGate('park', `${NAME[k] || 'この球場'}は アプリで遊べます`, 'ブラウザ版で遊べる球場は 浜風の球場です。ほかの球場は アプリ版で遊べます。', '');
}

function decorate() {
  const scr = $('#stadiumScreen'); if (!scr) return;
  const lab = OLD ? '近日追加' : 'アプリ';
  scr.querySelectorAll('.stLock').forEach((l) => { l.removeAttribute('title'); if (!$('.ipSoon', l)) l.insertAdjacentHTML('beforeend', `<span class="ipSoon">${lab}</span>`); });
  const go = $('.stGo', scr); if (go && go.classList.contains('locked')) go.textContent = OLD ? '近日追加' : 'アプリで遊べます';
}
(function hookPicker(n) {
  const pk = window.__app && window.__app.ui && window.__app.ui.picker;
  if (pk && pk.pick && !pk.__ipHooked) {
    const orig = pk.pick.bind(pk); pk.pick = (id) => { const r = orig(id); try { decorate(); } catch (e) { /* なし */ } return r; }; pk.__ipHooked = true; decorate(); return;
  }
  if (n < 120) setTimeout(() => hookPicker(n + 1), 500);
})(0);

window.__ippomeShop = { openSheet, web: true };

// ------------------------------------------------ 11/28 夜 守備のキャリアは高校の段まで(js/career.js の window.__career を包む。career.js は変えない)
// 社会人・プロ(data.stage が 1 以上・キャリアを終えていない)の試合を始めようとしたら、始めずに「続きはアプリで」を出す。
// 終えた選手(done)は今まで通り「新しい選手で始める」で高校から遊べる。
const careerLocked = (C) => { try { return !OLD && C && C.data && C.data.stage >= 1 && !C.data.done; } catch (e) { return false; } };
function careerGate() {
  appGate('career', '続きはアプリで', 'ブラウザ版の守備のキャリアは 高校の段までです。社会人・プロの試合は アプリ版で遊べます。',
    'ここまでの記録とランキングは このブラウザに残ります(アプリ版の記録とは別です)。ノック・守備の試合は このまま遊べます。');
}
function relabel(C) {
  const lock = careerLocked(C);
  const set = (b, on, txt) => { if (!b || b.disabled || !on) return; if (b.textContent !== txt) b.textContent = txt; if (!b.classList.contains('blue')) b.classList.add('blue'); };
  set($('#carHub [data-act="go"]'), lock, '続きはアプリで');
  set($('#carRes [data-act="next"]'), lock, '続きはアプリで');
  set($('#carCard [data-act="go"]'), lock && !!(C.data && C.data.name), '続きはアプリで');
  // 高校の段の間は、キャリアの画面の「社会人へ上がる条件」の枠の下に 1 行だけ
  const hub = $('#carHub .carSheet');
  if (hub && !OLD) {
    const want = C.data && C.data.stage === 0 && !C.data.done, cur = $('.ipHsNote', hub);
    if (want && !cur) { const gl = $('.cGoal', hub); if (gl) gl.insertAdjacentHTML('beforeend', '<div class="ipHsNote">ブラウザ版で遊べるのは 高校の段までです(社会人からはアプリ版で)</div>'); }
    else if (!want && cur) cur.remove();
  }
}
(function hookCareer(n) {
  const C = window.__career;
  if (C && C.start && C.ui && C.ui.hub && !C.__ipGate) {
    C.__ipGate = true;
    const orig = C.start.bind(C);
    C.start = (o) => {
      if (!careerLocked(C)) return orig(o);
      try { if (C.ui.hub.classList.contains('hide')) C.ui.openHub(); } catch (e) { /* なし */ }
      careerGate(); relabel(C);
      return true;
    };
    const mo = new MutationObserver(() => { try { relabel(C); } catch (e) { /* なし */ } });
    const watch = () => { for (const id of ['carHub', 'carRes', 'carCard']) { const el = document.getElementById(id); if (el && !el.__ipObs) { el.__ipObs = true; mo.observe(el, { childList: true, subtree: true }); } } };
    watch();
    // 選手カードは初めて開いた時に作られる: 後からできた分も見る
    new MutationObserver(() => { watch(); try { relabel(C); } catch (e) { /* なし */ } }).observe(document.body, { childList: true });
    relabel(C);
    return;
  }
  if (n < 400) setTimeout(() => hookCareer(n + 1), 250);
})(0);
window.__ipWeb = { careerLocked: () => careerLocked(window.__career), careerGate, appGate, APPSTORE };

// ------------------------------------------------ 11/25 結果を X に出す(window.IPPOME_APP.shareX が true の時だけ。make_web.py が shop/config.js に書く。アプリ版の make_www.py は書かないので出ない)
// 作戦: ios_release/promo/x_growth_1125/deep_strategy.md 2-1。ゲーム本体のコードは変えず、ここで ui.result を包んで数を受け取り、結果の画面に小さなボタンを1つ足す。
// 置く所: 守備の試合・ノックの結果(#result)、守備のキャリアの結果(#carRes)、写真モードの「この画面を保存」の横(#photoBar)。
// 文: 球場の名前・守った位置・捕った数・ノックの連続・ダイビングキャッチの数と「超えられる?」。タグは #ぼくらのボールパーク の1つ。実在の球団の名前・色は入れない。
// 開き方: スマホ(指で触る端末)で絵のファイルを共有できる時は端末の共有シート(絵 + 文)。返りは待たない(iOS の「画像を保存」で返りが来ない不具合)。
//         それ以外は https://x.com/intent/post?text=… を新しいタブで。押した回数は数えない。
import { POS_LABEL } from '../js/rules.js';
const SHARE_URL = 'https://yurustudio.github.io/bokuranoballpark/play/';
const SHARE_TAG = '#ぼくらのボールパーク';
const shareOn = () => !!(window.IPPOME_APP && window.IPPOME_APP.shareX);
const plays = { dive: 0, jump: 0 };
addEventListener('defense-eval', (e) => { const s = e.detail && e.detail.special; if (s === 'dive' || s === 'jump') plays[s]++; });
const stadiumName = () => { const a = window.__app; const id = a && a.ui && a.ui.app && a.ui.app.stadium; return NAME[id] || NAME.koshien || '浜風の球場'; };
const intentUrl = (text) => 'https://x.com/intent/post?text=' + encodeURIComponent(text);

export function shareTextFor(r, extra = {}) {
  const s = r.stats || {}, pos = POS_LABEL[r.pos] || '', st = extra.stadium || stadiumName();
  const dv = extra.dive != null ? extra.dive : plays.dive, jp = extra.jump != null ? extra.jump : plays.jump;
  const fine = [dv ? `ダイビングキャッチ ${dv}回` : '', jp ? `ジャンピングキャッチ ${jp}回` : ''].filter(Boolean).join('・');
  let head;
  if (r.kind === 'knock') head = `${st}で${pos}のノック ${r.caught}/${r.done}本 捕った⚾ 連続 ${r.streak || 0}本${fine ? '・' + fine : ''}`;
  else if (extra.career) head = `守備のキャリア、${st}で${pos}を守って 守備評価 ${extra.career}・捕った ${s.caught || 0}・アウト ${s.outs || 0}⚾${fine ? ' ' + fine : ''}`;
  else head = `${st}で${pos}を守って 捕った ${s.caught || 0}・アウト ${s.outs || 0}⚾${fine ? ' ' + fine : ''}`;
  return `${head}。超えられる? ${SHARE_TAG} ${SHARE_URL}`;
}

// 3D の画面をその場で絵にする(写真モード・結果の絵)。描いた直後に写すので preserveDrawingBuffer は要らない
function grabScene() {
  const a = window.__app; if (!a || !a.renderer) return null;
  try {
    a.render(1);
    const src = a.renderer.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0); return cv;
  } catch (e) { return null; }
}
function canvasFile(cv, name) {
  try {
    const d = cv.toDataURL('image/jpeg', 0.9), bin = atob(d.split(',')[1]), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], name, { type: 'image/jpeg' });
  } catch (e) { return null; }
}
// 結果の絵(1200x630): 球場の画面の下に、題名と今回の数の帯
function resultCard(text) {
  const sc = grabScene(); if (!sc) return null;
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const k = Math.max(W / sc.width, H / sc.height); g.drawImage(sc, (W - sc.width * k) / 2, (H - sc.height * k) / 2, sc.width * k, sc.height * k);
  const band = g.createLinearGradient(0, H - 200, 0, H); band.addColorStop(0, 'rgba(8,20,40,0)'); band.addColorStop(0.45, 'rgba(8,20,40,.78)'); band.addColorStop(1, 'rgba(8,20,40,.9)');
  g.fillStyle = band; g.fillRect(0, H - 200, W, 200);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.font = "900 40px 'Dela Gothic One', system-ui, sans-serif"; g.fillText('ぼくらのボールパーク', 36, H - 92);
  const line = text.split('。超えられる?')[0];
  let fs = 30; g.font = `800 ${fs}px system-ui, sans-serif`;
  while (g.measureText(line).width > W - 72 && fs > 18) { fs -= 1; g.font = `800 ${fs}px system-ui, sans-serif`; }
  g.fillText(line, 36, H - 40);
  return canvasFile(cv, 'ballpark_result.jpg');
}
function shareNow(text, file) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  try {
    if (coarse && file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], text }).catch(() => {});   // 返りを待たない
      window.__shareX = 'sheet'; return 'sheet';
    }
  } catch (e) { /* 下の X の画面へ */ }
  window.open(intentUrl(text), '_blank', 'noopener');
  window.__shareX = 'intent'; return 'intent';
}

const XSVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-7.4 8.5L23.3 22h-6.8l-5.3-7-6.1 7H2l7.9-9.1L1.6 2h7l4.8 6.4L18.9 2Zm-1.2 18h1.9L7.4 3.9h-2L17.7 20Z"/></svg>';
function mkBtn(id, onClick) {
  const b = document.createElement('button'); b.id = id; b.className = 'ipShareX'; b.type = 'button';
  b.innerHTML = XSVG + '<span>X に出す</span>';
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(b); });
  return b;
}

if (shareOn()) {
  const css = document.createElement('style');
  css.textContent = '.ipShareRow{display:flex;justify-content:center;grid-column:1/-1;margin-top:10px}'
    + '.ipShareX{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 16px;min-height:36px;border-radius:999px;border:2px solid rgba(255,255,255,.8);background:rgba(10,18,30,.6);color:#fff;font-size:14px;font-weight:800;cursor:pointer;white-space:nowrap}'
    + '.ipShareX svg{width:14px;height:14px;flex:none}#photoBar .ipShareX{min-height:44px}';
  document.head.appendChild(css);
  const place = (r) => {
    const car = document.getElementById('carRes'), carOn = !!(car && !car.classList.contains('hide'));
    const rank = carOn ? ((car.querySelector('.cMain .cStamp span') || {}).textContent || '').trim() : '';
    const text = shareTextFor(r, carOn ? { career: rank || '-' } : {});
    let file = null; setTimeout(() => { file = resultCard(text); }, 350);   // 絵は先に作っておく(押した時は待たない)
    document.querySelectorAll('.ipShareRow').forEach((x) => x.remove());
    const row = document.createElement('div'); row.className = 'ipShareRow';
    const b = mkBtn('ipShareRes', () => shareNow(text, file)); b.dataset.text = text; row.appendChild(b);
    const host = carOn ? car.querySelector('.carSheet') : document.querySelector('#result .sheet');
    if (host) host.appendChild(row);
  };
  (function hookResult(n) {
    const a = window.__app, ui = a && a.ui;
    // 守備のキャリア(js/career.js)が ui.result を包み終わってから、その外側を包む(キャリアの試合の数も受け取るため)
    const careerReady = !!(ui && ui.result && /onResult/.test(String(ui.result)));
    if (ui && ui.result && a.ready && (careerReady || n > 40) && !ui.result.__ipShare) {
      const orig = ui.result;
      const wrapped = function (r) {
        const out = orig.apply(this, arguments);
        if (r && r.stats) setTimeout(() => { try { place(r); } catch (e) { console.warn('share', e); } plays.dive = 0; plays.jump = 0; }, 60);
        return out;
      };
      wrapped.__ipShare = true; ui.result = wrapped; return;
    }
    if (n < 400) setTimeout(() => hookResult(n + 1), 250);
  })(0);
  // 写真モード: 「この画面を保存」の横
  (function photo(n) {
    const save = document.getElementById('photoSave');
    if (save) {
      if (!document.getElementById('ipSharePhoto')) {
        save.insertAdjacentElement('afterend', mkBtn('ipSharePhoto', (b) => {
          const text = `${stadiumName()}で一枚📸 ここで守ってみる? ${SHARE_TAG} ${SHARE_URL}`; b.dataset.text = text;
          const cv = grabScene(); shareNow(text, cv ? canvasFile(cv, 'ballpark_photo.jpg') : null);
        }));
      }
      return;
    }
    if (n < 200) setTimeout(() => photo(n + 1), 300);
  })(0);
}
window.__ippomeShare = { shareTextFor, intentUrl, on: shareOn() };

// ------------------------------------------------ 11/28 作者のほかのゲーム(ブラウザ版だけ。アプリ版の make_www.py は web.js を入れないので出ない)
// 持ち主 11/28「とにかく頑張って宣伝」。一時停止の画面のいちばん下(「不具合・要望を送る」の下)に小さい1行。× で閉じたら、その端末では出さない。
// 行き先はビートぽん!のブラウザ版(その場で遊べる)。値段・「無料」の字は入れない。
(function xpromo() {
  const KEY = 'ippome_xpromo_closed_1128';
  try { if (localStorage.getItem(KEY)) return; } catch (e) { /* なし */ }
  const sheet = document.querySelector('#panel .sheet.pause');
  if (!sheet || document.getElementById('ipXpromo')) return;
  const css = document.createElement('style');
  css.textContent = '#ipXpromo{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:6px;margin:10px 0 2px;font-size:12px;line-height:1.5;opacity:.85}'
    + '#ipXpromo a{color:inherit;text-decoration:underline;text-underline-offset:3px}'
    + '#ipXpromo button{all:unset;cursor:pointer;padding:2px 8px;font-size:14px;line-height:1;opacity:.7}';
  document.head.appendChild(css);
  const row = document.createElement('div');
  row.id = 'ipXpromo';
  row.innerHTML = '<span>作者のほかのゲーム: <a href="https://yurustudio.github.io/beatpon/play/?from=bokura_web" target="_blank" rel="noopener">リズムゲーム『ビートぽん!』</a></span>'
    + '<button type="button" aria-label="閉じる">×</button>';
  row.querySelector('button').addEventListener('click', () => { row.remove(); try { localStorage.setItem(KEY, '1'); } catch (e) { /* なし */ } });
  sheet.appendChild(row);
})();

// ------------------------------------------------ 12/31 遊び終わった結果の画面に、アプリ版の案内を1つ足す(ブラウザ版だけ)
// 訪問が1日400人を超えたのに、案内が出るのは鍵の球場と社会人・プロの所だけだったため。遊んでいる間は出さない。値段・「無料」の字は入れない。
// 出た数と押した数は GoatCounter のイベント(cta-view / cta-click)で数える。?noresapp=1 で前の形。
(function resultApp() {
  if (OLD || /[?&]noresapp=1/.test(location.search)) return;
  const IOS = APPSTORE.replace(/ct=[^&]*/, 'ct=web_bokura_result');
  const AND = GPLAY.replace('utm_campaign%3Dplay', 'utm_campaign%3Dresult');
  const count = (k) => { try { const g = window.goatcounter; if (g && g.count) g.count({ path: `cta-${k}-bokuranoballpark-play-result@${location.host}`, title: 'result app', referrer: '', event: true }); } catch (e) { /* なし */ } };
  const css = document.createElement('style');
  css.textContent = '#ipResApp{grid-column:1/-1;margin:12px 0 2px;padding:12px 14px;border-radius:14px;background:#eaf2ff;color:#1b2a44;text-align:center;box-sizing:border-box}'
    + '#ipResApp b{display:block;font-size:15px;line-height:1.45;font-weight:900}#ipResApp span{display:block;margin:3px 0 0;font-size:12.5px;line-height:1.55;font-weight:700;color:#33486b}'
    + '#ipResApp .ipR{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:9px}'
    + '#ipResApp a{display:flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;background:#1462d8;color:#fff;font-size:14.5px;font-weight:900;text-decoration:none}';
  document.head.appendChild(css);
  let seen = false;
  const put = () => {
    const el = $('#result'), sheet = $('#result .sheet'); if (!el || !sheet) return;
    if (el.classList.contains('hide')) { seen = false; return; }
    if (!$('#ipResApp')) {
      const d = devKind(), a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
      const ios = a(IOS, d === 'pc' ? 'iPhone 版' : 'App Store で見る'), and = a(AND, d === 'pc' ? 'Android 版' : 'Google Play で見る');
      const box = document.createElement('div'); box.id = 'ipResApp';
      box.innerHTML = `<b>次は ほかの球場でも 守ってみませんか</b><span>アプリ版では、ほかの球場と、社会人・プロのキャリアも遊べます。</span><div class="ipR">${d === 'ios' ? ios : d === 'android' ? and : ios + and}</div>`;
      box.addEventListener('click', (e) => { if (e.target.closest('a')) count('click'); });
      const row = $('.row2', sheet); if (row) row.insertAdjacentElement('afterend', box); else sheet.appendChild(box);
    }
    if (!seen) { seen = true; count('view'); }
  };
  const res = $('#result'); if (!res) return;
  new MutationObserver(put).observe(res, { attributes: true, attributeFilter: ['class'] }); put();
})();
