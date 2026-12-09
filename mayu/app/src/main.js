// 眉毛ガイドの鏡: 前のカメラの鏡に、眉の型を両眉そろえて重ね、型の外の毛に色を付ける。
// 映像は端末の中だけで使い、保存も送信もしない(止めて見る も、その場の画面を持っておくだけ)。
import { openTracker, track } from './tracker.js';
import { PointsFilter, OneEuro } from './smoothing.js';
import { FILTER_OPTS } from './tuning.js';
import { SHAPES, DEFAULT_ADJ, USED, faceScale, shapeEdge, SHAPE_FIX } from './browshape.js';
import { measureProfile, decideProfiles } from './browfit.js';
import { drawGuides } from './guide-render.js';
import { Unlock } from './unlock.js';
import { FREE_SHAPES, GET_PAGE } from './storekeys.js';

const $ = id => document.getElementById(id);
const KEY = 'mayu-guide.settings.1';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const st = {
  shape: SHAPES.some(s => s.id === saved.shape) ? saved.shape : 'natural',
  adj: { ...DEFAULT_ADJ, ...(saved.adj || {}) },
  zoom: saved.zoom !== false, hair: saved.hair !== false, pts: !!saved.pts,
  frozen: false,
};
const save = () => localStorage.setItem(KEY, JSON.stringify({ shape: st.shape, adj: st.adj, zoom: st.zoom, hair: st.hair, pts: st.pts }));
const unlock = new Unlock();
const isFreeShape = id => FREE_SHAPES.includes(id);
// 買う前は、ナチュラルの型・調整なし(自分の眉に合わせた位置のまま)で使う
const activeShape = () => SHAPES.find(s => s.id === (unlock.open || isFreeShape(st.shape) ? st.shape : 'natural'));
const activeAdj = () => unlock.open ? st.adj : { ...DEFAULT_ADJ };

// ---------- 型を選ぶ所(小さな絵つき) ----------
function buildShapes() {
  const box = $('shapes'); box.innerHTML = '';
  for (const s of SHAPES) {
    const b = document.createElement('button'); b.className = 'shape'; b.setAttribute('role', 'radio'); b.dataset.id = s.id;
    const cv = document.createElement('canvas'); cv.width = 92; cv.height = 34; const g = cv.getContext('2d');
    const at = x => shapeEdge(s, DEFAULT_ADJ.peak, x);
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const x = i / 30, e = at(x); g.lineTo(6 + x * 80, 28 - (e.lo + e.th) * 80); }
    for (let i = 30; i >= 0; i--) { const x = i / 30, e = at(x); g.lineTo(6 + x * 80, 28 - e.lo * 80); }
    g.closePath(); g.fillStyle = '#dfe5f0'; g.fill();
    const t = document.createElement('span'); t.textContent = s.name;
    const lock = document.createElement('i'); lock.className = 'lock'; lock.hidden = true;
    b.append(cv, t, lock);
    b.onclick = () => {
      if (!unlock.open && !isFreeShape(s.id)) { openBuy(); return; }
      st.shape = s.id; save(); syncUI(); redrawIfFrozen();
    };
    box.append(b);
  }
}
const KNOBS = ['thick', 'peak', 'length', 'height'];
function syncUI() {
  const shown = activeShape().id;
  document.querySelectorAll('.shape').forEach(b => {
    b.setAttribute('aria-checked', String(b.dataset.id === shown));
    b.querySelector('.lock').hidden = unlock.open || isFreeShape(b.dataset.id);
  });
  const adj = activeAdj();
  for (const k of KNOBS) { $('k-' + k).value = adj[k]; $('k-' + k).disabled = !unlock.open; }
  $('knobs').classList.toggle('locked', !unlock.open);
  $('knobLock').hidden = unlock.open;
  $('reset').hidden = !unlock.open;
  $('zoom').setAttribute('aria-pressed', String(st.zoom));
  $('hair').setAttribute('aria-pressed', String(st.hair));
  $('pts').setAttribute('aria-pressed', String(st.pts));
  $('freeze').textContent = st.frozen ? '鏡に戻る' : '止めて見る';
  $('frozenTag').hidden = !st.frozen; $('frozenNote').hidden = !st.frozen;
  $('zoom').style.visibility = st.frozen ? 'hidden' : ''; $('remeasure').style.visibility = st.frozen ? 'hidden' : '';
}

// ---------- 買い切りの案内 ----------
const onWeb = !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
function openBuy() { $('buySheet').hidden = false; syncBuy(); }
function syncBuy() {
  const go = $('buyGo');
  if (unlock.open) { go.textContent = 'ひらいています'; go.disabled = true; }
  else if (onWeb) { go.textContent = 'アプリ版のご案内'; go.disabled = false; }
  else if (!unlock.canBuy) { go.textContent = '機能をひらく'; go.disabled = true; }
  else { go.textContent = unlock.priceText ? `機能をひらく(${unlock.priceText})` : '機能をひらく'; go.disabled = unlock.working; }
  $('buyRestore').hidden = !unlock.canBuy || unlock.open;
  $('buyNote').textContent = unlock.note || (onWeb && !unlock.open ? 'ブラウザ版では、ナチュラルの型と止めて見るまで使えます。' : !unlock.canBuy && !unlock.open ? 'この画面では購入できません。' : '');
}
unlock.watch(() => { syncBuy(); syncUI(); redrawIfFrozen(); });

// ---------- カメラと描く所 ----------
const video = document.createElement('video'); video.playsInline = true; video.muted = true; video.setAttribute('playsinline', '');
const work = document.createElement('canvas'); const wctx = work.getContext('2d', { willReadFrequently: true });
const still = document.createElement('canvas'); const sctx = still.getContext('2d', { willReadFrequently: true });
const view = $('view'); const vctx = view.getContext('2d');
let stream = null, running = false, P = null, prof = null, pending = { R: [], L: [] }, lastSeen = 0, frameNo = 0;
const pf = new PointsFilter(FILTER_OPTS);
const cropF = [new OneEuro({ minCutoff: 0.4, beta: 2 }), new OneEuro({ minCutoff: 0.4, beta: 2 }), new OneEuro({ minCutoff: 0.4, beta: 2 })];

function setState(t) { if ($('state').textContent !== t) $('state').textContent = t; }

async function startCamera() {
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream; await video.play();
}
function stopCamera() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }

function resizeView() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.width = Math.round(view.clientWidth * dpr); view.height = Math.round(view.clientHeight * dpr);
}

let skipped = 0, pendingOff = false;
function remeasure() { prof = null; pending = { R: [], L: [] }; frameNo = 0; skipped = 0; pendingOff = false; }

// 顔の左右の向きの目安: 鼻先が顔の左右の端の間のどこにあるか(正面で 0.5)
const yawOf = Pc => (Pc[1].x - Pc[234].x) / ((Pc[454].x - Pc[234].x) || 1);
const FRONT = 0.15;      // 正面とみなす幅(0.35〜0.65)
const WAIT_FRONT = 90;   // 正面の顔を待つこま数(約3秒)。来なければ、その向きのまま測る

// 少し前のこま(約0.5秒)で、眉の広がりを絵から測る。測りが外れた側は点からの決まった補正に戻す
// 12/7 夜: 横を向いた顔で測ると、奥の眉の端が縮んで・手前の端が伸びて覚えてしまうので、正面に近いこまだけで測る。
// 3秒待っても正面が来なければその向きで測り、あとで正面のこまが12こま集まったら測り直す
function calibrate(ctx, Pc) {
  if (!SHAPE_FIX.on) {
    if (prof) return;
    frameNo++; if (frameNo % 2) return;
    for (const s of ['R', 'L']) pending[s].push(measureProfile(ctx, Pc, s));
    if (pending.R.length >= 12) prof = decideProfiles(Pc, pending);
    return;
  }
  if (prof && !prof.offPose) return;
  const front = Math.abs(yawOf(Pc) - 0.5) <= FRONT;
  if (prof && prof.offPose && !front) return;
  if (!front && !prof && ++skipped < WAIT_FRONT) return;
  frameNo++; if (frameNo % 2) return;
  for (const s of ['R', 'L']) pending[s].push(measureProfile(ctx, Pc, s));
  pendingOff = pendingOff || !front;
  if (pending.R.length >= 12) {
    const p = decideProfiles(Pc, pending); p.offPose = pendingOff;
    if (!prof || !pendingOff) prof = p;
    pending = { R: [], L: [] }; pendingOff = false;
  }
}

function compose(src, Pc, tSec) {
  if (work.width !== src.width || work.height !== src.height) { work.width = src.width; work.height = src.height; }
  wctx.drawImage(src, 0, 0);
  if (Pc && prof) drawGuides(wctx, wctx, Pc, activeShape(), activeAdj(), { prof, current: st.pts, outside: st.hair });
  else if (Pc && st.pts) drawGuides(wctx, wctx, Pc, activeShape(), activeAdj(), { current: true, outside: false });
  // 画面へ(左右反転の鏡)。眉に寄る時は、両眉が上の見える所の真ん中に来るように切り出す
  const VW = view.width, VH = view.height, k = VW / view.clientWidth;
  const dockH = document.querySelector('.dock').getBoundingClientRect().height * k;
  const topH = document.querySelector('.topbar').getBoundingClientRect().height * k;
  let cx = work.width / 2, cy = work.height / 2, s = Math.min(work.width / VW, work.height / VH);
  let ty = VH / 2;
  if (Pc) cx = (Pc[234].x + Pc[454].x) / 2;
  if (st.zoom && Pc) {
    const a = Pc[70], b = Pc[300];
    s = Math.hypot(b.x - a.x, b.y - a.y) * 1.4 / VW;
    cx = (a.x + b.x) / 2; // 両方の眉尻の真ん中(顔が少し横を向いても両眉が入る)
    cy = (Pc[105].y + Pc[334].y) / 2;
    ty = topH + (VH - topH - dockH) * 0.5;
  }
  if (tSec != null) { cx = cropF[0].filter(cx, tSec, work.width); cy = cropF[1].filter(cy, tSec, work.width); s = cropF[2].filter(s, tSec, 1); }
  s = Math.min(s, work.width / VW, work.height / VH);
  const sx = Math.min(Math.max(0, cx - (VW / 2) * s), work.width - VW * s), sy = Math.min(Math.max(0, cy - ty * s), work.height - VH * s);
  vctx.save(); vctx.fillStyle = '#000'; vctx.fillRect(0, 0, VW, VH);
  vctx.translate(VW, 0); vctx.scale(-1, 1);
  vctx.drawImage(work, sx, sy, VW * s, VH * s, 0, 0, VW, VH);
  vctx.restore();
}

let scheduled = false;
function schedule() {
  if (scheduled || !running || st.frozen || !stream) return;
  scheduled = true;
  const go = () => { scheduled = false; loop(); };
  video.requestVideoFrameCallback ? video.requestVideoFrameCallback(go) : requestAnimationFrame(go);
}
function loop() {
  if (!running) return;
  if (!st.frozen && video.readyState >= 2) {
    const now = performance.now(); const t = now / 1000;
    const w = video.videoWidth, h = video.videoHeight;
    const raw = track(video, w, h, now);
    if (raw) {
      const pts = USED.map(k => raw[k]);
      if (now - lastSeen > 500) pf.reset();
      const f = pf.filter(pts, t, faceScale(raw));
      P = {}; USED.forEach((k, i) => { P[k] = f[i]; });
      lastSeen = now;
    } else if (now - lastSeen > 300) P = null;
    if (still.width !== w || still.height !== h) { still.width = w; still.height = h; }
    sctx.drawImage(video, 0, 0, w, h);
    if (P) calibrate(sctx, P);
    if (!P) setState('顔をカメラの正面に向けてください');
    else if (!prof) setState(SHAPE_FIX.on && Math.abs(yawOf(P) - 0.5) > FRONT && skipped < WAIT_FRONT ? '顔をカメラの正面に向けると、眉を測ります' : '眉を測っています。そのまま動かずに');
    else if (prof.R.why === 'bangs' || prof.L.why === 'bangs' || prof.R.bangs || prof.L.bangs) setState('前髪を上げると、眉の端まで合わせられます');
    else if (prof.R.fromPoints || prof.L.fromPoints) setState('眉の端が見えにくいので、顔の点から型を置いています');
    else setState('');
    compose(still, P, t);
  }
  schedule();
}

function redrawIfFrozen() { if (st.frozen && still.width) compose(still, P, null); }

function toggleFreeze() {
  st.frozen = !st.frozen; syncUI();
  if (st.frozen) { setState(''); redrawIfFrozen(); }
  else { cropF.forEach(f => f.reset()); schedule(); }
}

async function begin() {
  const msg = $('introMsg'); msg.textContent = '';
  $('start').disabled = true;
  try { await startCamera(); }
  catch (e) { $('start').disabled = false; msg.textContent = 'カメラを使えませんでした。設定でこのアプリのカメラを許可してください。'; return; }
  msg.textContent = '顔の点を読み込んでいます';
  try { await openTracker(); }
  catch (e) { msg.textContent = '顔の点を読み込めませんでした。アプリを開き直してください。'; $('start').disabled = false; stopCamera(); return; }
  $('intro').hidden = true; $('mirror').hidden = false; resizeView(); syncUI();
  running = true; schedule();
}

// ---------- つなぐ ----------
buildShapes(); syncUI(); unlock.start();
$('start').onclick = begin;
$('zoom').onclick = () => { st.zoom = !st.zoom; save(); syncUI(); cropF.forEach(f => f.reset()); redrawIfFrozen(); };
$('hair').onclick = () => { st.hair = !st.hair; save(); syncUI(); redrawIfFrozen(); };
$('pts').onclick = () => { st.pts = !st.pts; save(); syncUI(); redrawIfFrozen(); };
$('remeasure').onclick = () => { if (st.frozen) toggleFreeze(); remeasure(); };
$('reset').onclick = () => { st.adj = { ...DEFAULT_ADJ }; save(); syncUI(); redrawIfFrozen(); };
$('freeze').onclick = toggleFreeze;
$('knobLock').onclick = openBuy;
$('buyClose').onclick = () => { $('buySheet').hidden = true; };
$('buySheet').addEventListener('click', e => { if (e.target === $('buySheet')) $('buySheet').hidden = true; });
$('buyGo').onclick = () => { if (onWeb && !unlock.open) location.href = GET_PAGE; else unlock.buy(); };
$('buyRestore').onclick = () => unlock.restore();
for (const k of KNOBS) $('k-' + k).addEventListener('input', e => { if (!unlock.open) return; st.adj[k] = +e.target.value; save(); redrawIfFrozen(); });
window.addEventListener('resize', () => { resizeView(); redrawIfFrozen(); });
document.addEventListener('visibilitychange', async () => {
  if (!running) return;
  if (document.hidden) { stopCamera(); }
  else { try { await startCamera(); remeasure(); schedule(); } catch (e) { setState('カメラを開き直せませんでした'); } }
});
