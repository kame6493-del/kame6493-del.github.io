// なぞりモード: 白地に字を実寸で出し、画面を明るく・消さない・触っても動かないようにする。
// 物差し合わせ: カード(85.60 × 53.98mm、キャッシュカード・免許証などの決まった大きさ)を当てて 1mm の px を決める。

export const CARD_W = 85.6, CARD_H = 53.98;
const KEY = 'noshi.pxPerMm';

export function loadPxPerMm(ls = globalThis.localStorage) {
  try { const v = parseFloat(ls && ls.getItem(KEY)); if (v > 1 && v < 20) return { value: v, calibrated: true }; } catch (e) { /* なし */ }
  return { value: 96 / 25.4, calibrated: false }; // CSS の決まりの値。端末では合わないので必ず合わせてもらう
}
export function savePxPerMm(v, ls = globalThis.localStorage) { try { ls && ls.setItem(KEY, String(v)); } catch (e) { /* なし */ } }

// カードの横幅に合わせた px から 1mm の px を出す
export function pxPerMmFromCardWidth(px) { return px / CARD_W; }

// --- 画面の明るさと画面を消さない ---
let wakeLock = null, prevBrightness = null;
function brightnessPlugin() {
  const P = globalThis.Capacitor && globalThis.Capacitor.Plugins;
  return P && (P.ScreenBrightness || null);
}
export async function brighten() {
  const B = brightnessPlugin();
  let ok = false;
  if (B) {
    try { const r = await B.getBrightness(); prevBrightness = r && r.brightness; await B.setBrightness({ brightness: 1 }); ok = true; } catch (e) { /* なし */ }
  }
  const P = globalThis.Capacitor && globalThis.Capacitor.Plugins;
  if (P && P.KeepAwake) { try { await P.KeepAwake.keepAwake(); } catch (e) { /* なし */ } }
  else { try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* なし */ } }
  return ok; // false の時は「端末の明るさを最大に」と出す
}
export async function restore() {
  const B = brightnessPlugin();
  if (B && prevBrightness != null) { try { await B.setBrightness({ brightness: prevBrightness }); } catch (e) { /* なし */ } }
  prevBrightness = null;
  const P = globalThis.Capacitor && globalThis.Capacitor.Plugins;
  if (P && P.KeepAwake) { try { await P.KeepAwake.allowSleep(); } catch (e) { /* なし */ } }
  try { wakeLock && await wakeLock.release(); } catch (e) { /* なし */ }
  wakeLock = null;
}

// --- 鍵: 全面の透明の板が指を全部受け止める。外すのは鍵の印を 2 秒長押し ---
export function makeLock(root, { onChange = () => {}, holdMs = 2000 } = {}) {
  const shield = document.createElement('div');
  shield.className = 'tr-shield';
  shield.hidden = true;
  const key = document.createElement('button');
  key.className = 'tr-key';
  key.type = 'button';
  key.setAttribute('aria-label', '鍵');
  const ring = document.createElement('span');
  ring.className = 'tr-ring';
  key.appendChild(ring);
  root.append(shield, key);

  let locked = false, timer = null, t0 = 0, raf = 0;
  const stopAll = e => { e.preventDefault(); e.stopPropagation(); };
  ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointerup', 'click', 'wheel', 'contextmenu', 'gesturestart'].forEach(t => shield.addEventListener(t, stopAll, { passive: false }));

  function set(v) {
    locked = v; shield.hidden = !v; key.classList.toggle('on', v);
    root.classList.toggle('locked', v);
    onChange(v);
  }
  function tick() {
    const p = Math.min(1, (performance.now() - t0) / holdMs);
    ring.style.setProperty('--p', p);
    if (p < 1) raf = requestAnimationFrame(tick);
  }
  function down(e) {
    e.preventDefault(); e.stopPropagation();
    if (!locked) { set(true); return; }
    t0 = performance.now(); tick();
    timer = setTimeout(() => { set(false); ring.style.setProperty('--p', 0); }, holdMs);
  }
  function up(e) { e && e.preventDefault(); clearTimeout(timer); cancelAnimationFrame(raf); ring.style.setProperty('--p', 0); }
  key.addEventListener('pointerdown', down);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => key.addEventListener(t, up));
  key.addEventListener('contextmenu', e => e.preventDefault());
  return { set, get locked() { return locked; } };
}

// なぞりモードを開く。svg は mm の viewBox を持つ文字列。
export async function openTrace({ svgText, wMm, hMm, pxPerMm, shade = '#111', onClose = () => {}, warnMs = 10 * 60 * 1000 }) {
  const root = document.createElement('div');
  root.className = 'tr-root';
  root.innerHTML = `<div class="tr-stage"><div class="tr-paper"></div></div>
    <div class="tr-bar">
      <button type="button" data-a="up">上へ</button>
      <button type="button" data-a="down">下へ</button>
      <button type="button" data-a="left">左へ</button>
      <button type="button" data-a="right">右へ</button>
      <button type="button" data-a="shade">字の濃さ</button>
      <button type="button" data-a="close" class="tr-close">終わる</button>
    </div>
    <p class="tr-hint" hidden>端末の明るさを最大にしてください</p>`;
  document.body.appendChild(root);
  const paper = root.querySelector('.tr-paper');
  paper.innerHTML = svgText;
  const svg = paper.querySelector('svg');
  svg.setAttribute('width', (wMm * pxPerMm).toFixed(1));
  svg.setAttribute('height', (hMm * pxPerMm).toFixed(1));
  const shades = ['#111', '#555', '#999'];
  let si = Math.max(0, shades.indexOf(shade));
  svg.style.color = shades[si];

  // 袋が画面より大きい時(スマホの幅はおよそ 65〜75mm で、のし袋・封筒より狭い)は、
  // 上下左右に半分ずつずらして、その部分を書く。袋も同じだけずらして重ねる。鍵の間は動かない。
  // 右上から始める(縦書きは右の列から書くため)。
  const stage = root.querySelector('.tr-stage');
  const totalW = wMm * pxPerMm, totalH = hMm * pxPerMm;
  let ox = 0, oy = 0;
  function clamp() {
    const minX = Math.min(0, stage.clientWidth - totalW), minY = Math.min(0, stage.clientHeight - totalH);
    ox = Math.max(minX, Math.min(0, ox)); oy = Math.max(minY, Math.min(0, oy));
    if (totalW <= stage.clientWidth) ox = (stage.clientWidth - totalW) / 2;
    paper.style.transform = `translate(${ox}px, ${oy}px)`;
  }
  function move(dx, dy) { ox += dx * stage.clientWidth / 2; oy += dy * stage.clientHeight / 2; clamp(); }
  ox = stage.clientWidth - totalW; clamp();
  const lock = makeLock(root, { onChange: v => root.querySelector('.tr-bar').hidden = v });
  root.querySelector('.tr-bar').addEventListener('click', async e => {
    const a = e.target && e.target.dataset && e.target.dataset.a;
    if (a === 'up') move(0, 1);
    if (a === 'down') move(0, -1);
    if (a === 'left') move(1, 0);
    if (a === 'right') move(-1, 0);
    if (a === 'shade') { si = (si + 1) % shades.length; svg.style.color = shades[si]; }
    if (a === 'close') { clearTimeout(root._warnTimer); await restore(); root.remove(); try { document.exitFullscreen && document.fullscreenElement && document.exitFullscreen(); } catch (er) { /* なし */ } onClose(); }
  });
  try { root.requestFullscreen && await root.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* なし */ }
  const ok = await brighten();
  if (!ok) root.querySelector('.tr-hint').hidden = false;
  // 明るい画面に同じ字を長く出し続けると、画面に跡が残る(焼き付き)ことがある。10分で知らせる
  const warnTimer = setTimeout(() => {
    if (!root.isConnected) return;
    const w = document.createElement('div');
    w.className = 'tr-warn';
    w.innerHTML = '同じ字を10分出しています。画面に跡が残らないよう、書き終えたら「終わる」で閉じてください。<button type="button">わかった</button>';
    w.querySelector('button').onclick = () => w.remove();
    root.appendChild(w);
  }, warnMs);
  root._warnTimer = warnTimer;
  return { root, lock };
}
