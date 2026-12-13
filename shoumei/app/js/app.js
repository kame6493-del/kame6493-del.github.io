// 画面の流れ: 用途を選ぶ → 撮る(顔の枠・合ったら自動で撮る) → 確かめ → 仕上がり(背景・L判) → 印刷の手順。
// 写真はこの端末の中だけで扱い、どこにも送らない。残すのは用途と日付だけ(写真は残さない)。
import { USAGES, byId } from './specs.js';
import { planCrop, checkResult, mmToPx } from './geom.js';
import { loadVision, measure, judgeBackground } from './vision.js';
import { toCanvas, rotate, renderPhoto, renderSheet, toJpeg, canvasOf } from './render.js';
import { createPurchase } from './purchase.js';
import { ICON, iconFor } from './icons.js';
import { getAppHTML, wireGetApp, injectGetAppCss } from './getapp.js';

const $ = (s, el = document) => el.querySelector(s);
const scr = $('#screen'), sheet = $('#sheet'), toastEl = $('#toast');
const Buy = createPurchase();
const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const CFG = window.SP_CONFIG || { freeExports: 1 };
const S = { usage: null, src: null, m: null, plan: null, photo: null, sheet: null, bg: false, bgColor: [255, 255, 255], result: null, stream: null, loop: 0, facing: 'user', camGen: 0 };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const exportsUsed = () => +(LS && LS.getItem('shoumei.exports') || 0);
// 保存できる回数: アプリは freeExports、ブラウザ版は browserExports(config.js の1か所で変える)
const freeLimit = () => Buy.isApp() ? (CFG.freeExports || 1) : (CFG.browserExports || CFG.freeExports || 1);
const canExport = () => Buy.owned || exportsUsed() < freeLimit();
function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('on'), 2600); }
const today = () => { const d = new Date(); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };

const SCREENS = {};
function go(name, opt = {}) {
  stopCamera();
  document.getElementById('app').dataset.screen = name;
  SCREENS[name](opt); scr.scrollTop = 0;
  try { history.replaceState(null, '', name === 'home' ? location.pathname + (location.search.includes('demo') ? location.search : '') : location.pathname + location.search); } catch (e) { }
}
export const APP_NAME = '規格ぴったり証明写真';
const STEPS = 4;
const bar = (title, back = 'home', step = 0) => `<header class="bar"><button class="back" data-back="${back}" aria-label="戻る">${ICON.back}</button><h1>${step ? `<i class="num">${step}</i>` : ''}${title}</h1><span class="bar-r"></span></header>`
  + (step ? `<div class="progress" aria-label="${step}/${STEPS}"><ol>${Array.from({ length: STEPS }, (_, i) => `<li class="${i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}">${i + 1 < step ? ICON.check : i + 1}</li>`).join('')}</ol><span>${step}/${STEPS}</span></div>` : '');
function wireBack() { scr.querySelectorAll('[data-back]').forEach(b => b.onclick = () => go(b.dataset.back)); }
const privacyLine = `<p class="privacy">${ICON.lock}写真はこの端末の中だけで処理します。外へは送りません</p>`;

// ---- 用途を選ぶ
SCREENS.home = () => {
  scr.innerHTML = `
  <header class="hero"><p class="brand"><span class="logo">${ICON.logo}</span><span>${APP_NAME}</span></p>
    <div class="progress"><ol><li class="now">1</li><li>2</li><li>3</li><li>4</li></ol><span>1/${STEPS}</span></div>
    <h1>使う用途を選んでください</h1><p class="lead">家で撮って、コンビニで印刷。用途の規格の寸法と顔の大きさに合わせて仕上げます。</p></header>
  ${usageList(USAGES.filter(u => u.group === 'main'))}
  <h2 class="sec">${iconFor('exam')}国家試験の願書</h2>
  ${usageList(USAGES.filter(u => u.group === 'exam'))}
  ${privacyLine}
  <footer class="homefoot"><button class="link" id="howprint">${ICON.print}コンビニでの印刷のしかた</button>${Buy.owned ? '' : `<button class="link" id="openbuy">${ICON.infinity}${Buy.isApp() ? '何回でも使える版について' : 'アプリ版について(何回でも保存)'}</button>`}</footer>`;
  scr.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { S.usage = byId(b.dataset.u); go('prep'); });
  $('#howprint').onclick = () => go('print', { back: 'home' });
  const ob = $('#openbuy'); if (ob) ob.onclick = () => openBuy();
};

function usageList(list) {
  return `<ul class="usages">${list.map(u => `<li><button data-u="${u.id}"><span class="ic">${iconFor(u.id)}</span>
    <b>${u.name}</b><span class="mm">${u.h} × ${u.w} mm</span></button></li>`).join('')}</ul>`;
}
const srcList = u => u.src.map(([n, url]) => `<a href="${url}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' / ');
const getScale = () => { const v = +(LS && LS.getItem('shoumei.scale') || 1); return v > 0.8 && v < 1.2 ? v : 1; };

// ---- 規格と撮り方
SCREENS.prep = () => {
  const u = S.usage;
  const g = r => r.guide ? '<em class="guide">目安</em>' : '';
  scr.innerHTML = `${bar('撮る前に', 'home', 2)}
  <h2 class="h2 pad">${u.name}の写真の規格</h2>
  <section class="spec">
    <div class="frame-demo">${specFigure(u)}</div>
    <table class="spectable">
      <tr><th>写真の大きさ</th><td>縦${u.h}×横${u.w}mm</td></tr>
      <tr><th>顔の大きさ</th><td>頭の上からあごまで ${u.head.min}〜${u.head.max}mm ${g(u.head)}</td></tr>
      <tr><th>頭の上の余白</th><td>${u.top.min}〜${u.top.max}mm ${g(u.top)}</td></tr>
      <tr><th>期限</th><td>${u.expire}</td></tr>
    </table>
    <ul class="rules">${u.rules.map(r => `<li>${ICON.check}${esc(r)}</li>`).join('')}</ul>
  </section>
  <section class="tips"><h2>撮り方</h2>
    <ol><li><b>明るい無地の壁の前</b>に立つ。壁から50cmほど離れると影が出にくい</li>
    <li>カメラは<b>目の高さ</b>で、顔から1mほど離す(腕をのばすか、置いて撮る)</li>
    <li>前髪が眉や目にかからないように、帽子は取る</li></ol></section>
  <div class="dock"><button class="btn primary" id="cam">${ICON.cam}カメラで撮る</button>
    <label class="btn ghost">${ICON.img}写真から選ぶ<input type="file" accept="image/*" id="file" hidden></label></div>
  ${u.note ? `<p class="note pad">${ICON.warnSm}${esc(u.note)}</p>` : ''}
  <p class="src">規格の出どころ: ${srcList(u)}(2026年12月6日に確かめました)。受け付けるかどうかは、最後は窓口の判断です。</p>`;
  wireBack();
  $('#cam').onclick = () => go('camera');
  $('#file').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) loadFile(f); };
  loadVision().catch(() => {}); // 先に読み込んでおく
};
function specFigure(u) {
  // 写真の枠と、頭の上・あごの線(規格の比率どおり)
  const W = 120, H = W * u.h / u.w, k = H / u.h;
  const top = (u.top.min + u.top.max) / 2 * k, head = (u.head.min + u.head.max) / 2 * k;
  return `<svg viewBox="-40 -6 ${W + 80} ${H + 12}" width="100%" height="190" aria-label="規格の図">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#EEF3F8" stroke="#1B2733" stroke-width="1.2"/>
    <ellipse cx="${W / 2}" cy="${top + head * 0.5}" rx="${head * 0.36}" ry="${head * 0.5}" fill="none" stroke="#1E5BD8" stroke-width="1.4"/>
    <path d="M${W / 2 - head * 0.9} ${H} q${head * 0.1} ${-head * 0.38} ${head * 0.5} ${-head * 0.42} M${W / 2 + head * 0.9} ${H} q${-head * 0.1} ${-head * 0.38} ${-head * 0.5} ${-head * 0.42}" fill="none" stroke="#1E5BD8" stroke-width="1.4"/>
    <line x1="${W + 4}" x2="${W + 4}" y1="${top}" y2="${top + head}" stroke="#1B2733" stroke-width="1"/><text x="${W + 7}" y="${top + head / 2 + 3}" font-size="8" fill="#1B2733">${u.head.min}〜${u.head.max}</text>
    <line x1="-4" x2="-4" y1="0" y2="${top}" stroke="#1B2733" stroke-width="1"/><text x="-7" y="${top / 2 + 3}" font-size="7" text-anchor="end" fill="#1B2733">${u.top.min}〜${u.top.max}</text>
    <text x="${W / 2}" y="${H + 10}" font-size="8" text-anchor="middle" fill="#5B6672">${u.w}mm</text>
  </svg>`;
}

// ---- 撮る: 前のカメラの映像に枠を重ね、顔が枠に合ったら3秒数えて撮る
SCREENS.camera = async () => {
  const u = S.usage;
  scr.innerHTML = `${bar('撮る', 'prep', 2)}
  <div class="cam">
    <video id="v" playsinline muted autoplay></video>
    <svg class="guide" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
      <path d="M40 30h-20v20M260 30h20v20M40 370h-20v-20M260 370h20v-20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <ellipse id="ring" cx="150" cy="170" rx="74" ry="98" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 6"/>
      <line x1="70" x2="230" y1="72" y2="72" stroke="#fff" stroke-width="1.6" stroke-dasharray="5 5"/>
      <line x1="70" x2="230" y1="268" y2="268" stroke="#fff" stroke-width="1.6" stroke-dasharray="5 5"/></svg>
    <span class="tag t1">頭の上の余白</span><span class="tag t2">あごの位置</span>
    <span class="pill">${u.name} ${u.h}×${u.w}mm</span>
    <div class="count" id="count" hidden></div>
    <button class="camflip" id="flip" type="button" hidden aria-label="カメラを切り替え"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.2h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M9 12.2a3.2 3.2 0 0 1 5.6-1.2M15 14.2a3.2 3.2 0 0 1-5.6 1.2M14.8 9.4v1.8H13M9.2 17v-1.8H11"/></svg><span>カメラを切り替え</span></button>
  </div>
  <ul class="camtips"><li>${ICON.sun}明るい無地の壁の前</li><li>${ICON.person}正面を向く</li><li>${ICON.cap}帽子を取る</li></ul>
  <p class="cam-msg" id="msg">${ICON.okSm}<span>カメラを準備しています</span><i class="ring3" id="ring3">${ICON.timer}</i></p>
  <div class="dock row"><label class="btn ghost">${ICON.img}写真から選ぶ<input type="file" accept="image/*" id="file2" hidden></label>
    <button class="btn primary" id="shot">${ICON.cam}撮影する</button></div>`;
  wireBack();
  $('#file2').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) loadFile(f); };
  const v = $('#v'), msgEl = $('#msg'), msg = { set textContent(t) { msgEl.querySelector('span').textContent = t; msgEl.classList.toggle('ready', t === 'そのまま動かないで'); } };
  // 12/13 camflip: 人に撮ってもらう時のために外側のカメラへ切り替える(Discord ohayou さん 12/12)。
  // 外側の時は映像の左右反転を外す(撮った画像はもとから反転しない)。外側が無い端末ではボタンを出さない。
  const camEl = scr.querySelector('.cam'), flipBtn = $('#flip');
  const openCam = async facing => {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing === 'environment' ? { exact: 'environment' } : 'user', width: { ideal: 1920 }, height: { ideal: 2560 } }, audio: false });
    if (!v.isConnected) { s.getTracks().forEach(t => t.stop()); throw new Error('left'); } // 待つ間に別の画面へ移った
    S.stream = s; S.facing = facing; camEl.classList.toggle('camenv', facing === 'environment'); camEl.dataset.facing = facing;
    v.srcObject = s; await v.play();
  };
  try {
    try { await openCam(S.facing || 'user'); } catch (e) { if (!v.isConnected || S.facing !== 'environment') throw e; await openCam('user'); }
  } catch (e) { if (v.isConnected) msg.textContent = 'カメラを使えませんでした。「写真から選ぶ」から撮った写真を読み込んでください'; return; }
  try { const ds = await navigator.mediaDevices.enumerateDevices(); flipBtn.hidden = ds.filter(d => d.kind === 'videoinput').length < 2 && S.facing !== 'environment'; } catch (e) { }
  $('#shot').onclick = () => capture(v);
  let vision = null; try { vision = await loadVision(); } catch (e) { }
  msg.textContent = '顔を枠に合わせてください';
  let goodSince = 0, counting = false;
  const small = canvasOf(360, 480), sg = small.getContext('2d');
  const tick = async () => {
    if (!S.stream) return;
    if (vision && v.videoWidth) {
      const k = Math.min(360 / v.videoWidth, 480 / v.videoHeight);
      small.width = Math.round(v.videoWidth * k); small.height = Math.round(v.videoHeight * k);
      sg.drawImage(v, 0, 0, small.width, small.height);
      const r = vision.face.detect(small); const f = r.faceLandmarks && r.faceLandmarks[0];
      const hint = f ? liveHint(f, small.width / small.height) : '顔が見えません。明るい所で、正面を向いてください';
      msg.textContent = hint || 'そのまま動かないで';
      $('#ring').setAttribute('stroke', hint ? '#fff' : '#3DDC97');
      if (!hint && !counting) { if (!goodSince) goodSince = Date.now(); if (Date.now() - goodSince > 700) { counting = true; countdown(v, () => { counting = false; goodSince = 0; }); } }
      if (hint) goodSince = 0;
    }
    S.loop = setTimeout(tick, 250);
  };
  flipBtn.onclick = async () => {
    if (flipBtn.disabled) return;
    const prev = S.facing || 'user', next = prev === 'environment' ? 'user' : 'environment';
    flipBtn.disabled = true; S.camGen = (S.camGen || 0) + 1; $('#count').hidden = true;
    stopCamera(); // 前の映像のトラックを止めてから開く
    let ok = true;
    try { await openCam(next); }
    catch (e) {
      ok = false;
      if (!v.isConnected) return;
      try { await openCam(prev); } catch (e2) { msg.textContent = 'カメラを使えませんでした。「写真から選ぶ」から撮った写真を読み込んでください'; return; }
    } finally { flipBtn.disabled = false; }
    if (ok) toast(next === 'environment' ? '外側のカメラにしました。撮る人が画面を見て枠に合わせてください' : '内側のカメラにしました');
    else if (next === 'environment') { flipBtn.hidden = true; toast('外側のカメラが見つかりませんでした。今のカメラのまま撮れます'); }
    counting = false; goodSince = 0;
    tick();
  };
  tick();
};
// 映像の中の顔(0〜1の座標)が、枠(頭の上 18%・あご 67%、中心 50%)にどれだけ近いか
function liveHint(f, aspect) {
  // 画面の枠は 300x400 の viewBox を slice で重ねているので、映像の縦横比が 3:4 と違えば少しずれる。目安として扱う
  const fore = f[10].y, chin = f[152].y, crown = fore - (chin - fore) * 0.42;
  const head = chin - crown, cx = (f[234].x + f[454].x) / 2;
  const roll = Math.atan2(f[263].y - f[33].y, f[263].x - f[33].x) * 180 / Math.PI;
  const yaw = (f[1].x - cx) / (f[454].x - f[234].x);
  if (head < 0.36) return 'もう少し近づいてください';
  if (head > 0.6) return 'もう少し離れてください';
  if (crown < 0.08) return 'カメラを少し上へ(頭の上が切れそうです)';
  if (cx < 0.4 || cx > 0.6) return '顔を真ん中に';
  if ((crown + chin) / 2 < 0.32) return 'カメラを少し上へ';
  if ((crown + chin) / 2 > 0.52) return 'カメラを少し下へ';
  if (Math.abs(roll) > 4) return '顔をまっすぐに(傾いています)';
  if (Math.abs(yaw) > 0.07) return 'カメラを正面から見てください';
  return '';
}
function countdown(v, done) {
  const gen = S.camGen; // 12/13 camflip: 数えている間に切り替えたら止める
  const c = $('#count'), r3 = $('#ring3'); let n = 3; c.hidden = false; c.textContent = n; r3.textContent = n;
  const t = setInterval(() => { n--; if (!S.stream) { clearInterval(t); return; } if (S.camGen !== gen) { clearInterval(t); c.hidden = true; done(); return; } if (n > 0) { c.textContent = n; r3.textContent = n; } else { clearInterval(t); c.hidden = true; capture(v); done(); } }, 800);
}
function capture(v) {
  if (!v.videoWidth) return;
  const c = canvasOf(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0);
  stopCamera(); analyze(c);
}
function stopCamera() { clearTimeout(S.loop); if (S.stream) { S.stream.getTracks().forEach(t => t.stop()); S.stream = null; } }
function loadFile(f) {
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => { const c = toCanvas(img, 2400); URL.revokeObjectURL(url); analyze(c); };
  img.onerror = () => toast('この画像を読み込めませんでした');
  img.src = url;
}

// ---- 測る(傾きを直してから測り直す)
async function analyze(canvas) {
  go('busy');
  try {
    let m = await measure(canvas);
    if (m.error) { S.m = m; S.src = canvas; go('check'); return; }
    let src = canvas;
    if (Math.abs(m.roll) > 0.3 && Math.abs(m.roll) <= 8) { src = rotate(canvas, m.roll, m.bg.mean); m = await measure(src); m.rolled = true; }
    S.src = src; S.m = m;
    S.plan = m.error ? null : planCrop(m, S.usage);
    S.bg = false; S.result = null;
    if (S.plan && S.plan.ok) await finish();
    go('check');
  } catch (e) { console.error(e); toast('写真を調べられませんでした'); go('prep'); }
}
async function finish() {
  const u = S.usage;
  S.photo = renderPhoto(S.src, S.plan.crop, u, S.bg ? { bgColor: S.bgColor, m: S.m } : {});
  // 出来上がりをもう一度測り、規格に入っているかを数字で確かめる
  try { const om = await measure(S.photo); S.result = om.error ? null : checkResult(om, u, S.photo.width, S.photo.height); } catch (e) { S.result = null; }
  S.sheet = renderSheet(S.photo, u, { label: u.name, date: today(), scale: getScale() });
  // 1枚だけ保存は 600dpi(マイナンバーのスマホ申請の 480px 以上・宅建のネット申込みの 720×900px 以上に届く)
  S.photoHi = renderPhoto(S.src, S.plan.crop, u, S.bg ? { bgColor: S.bgColor, m: S.m, dpi: 600 } : { dpi: 600 });
}
SCREENS.busy = () => { scr.innerHTML = `<div class="busy"><div class="spin"></div><p>規格の数字で確かめています</p>${privacyLine}</div>`; };

// ---- 確かめ
SCREENS.check = () => {
  const u = S.usage, m = S.m, p = S.plan;
  const rows = [];
  if (!m || m.error) rows.push(['bad', '顔', m && m.error === 'many' ? '2人以上写っています。1人で撮ってください' : '顔が見つかりませんでした。明るい所で正面から撮ってください']);
  else {
    const r = S.result;
    const iss = k => p.issues.find(i => i.k === k);
    rows.push(iss('top') || iss('bottom') || iss('side') ? ['bad', '写る範囲', (iss('top') || iss('bottom') || iss('side')).t] : ['ok', '写る範囲', '頭の上から胸まで入っています']);
    rows.push(iss('small') ? ['bad', '画質', iss('small').t] : ['ok', '画質', '印刷に足りる大きさです']);
    rows.push(r ? [r.headOk ? 'ok' : 'bad', '顔の大きさ', `頭の上からあごまで ${r.head.toFixed(1)}mm(規格 ${u.head.min}〜${u.head.max}mm)`] : ['ok', '顔の大きさ', `${u.head.min}〜${u.head.max}mm に合わせて切ります`]);
    rows.push(r ? [r.topOk ? 'ok' : 'bad', '頭の上の余白', `${r.top.toFixed(1)}mm(規格 ${u.top.min}〜${u.top.max}mm)`] : ['ok', '頭の上の余白', `${u.top.min}〜${u.top.max}mm に合わせます`]);
    rows.push(iss('roll') ? ['bad', '傾き', iss('roll').t] : ['ok', '傾き', m.rolled ? 'まっすぐに直しました' : 'まっすぐです']);
    rows.push(iss('yaw') ? ['bad', '向き', iss('yaw').t] : ['ok', '向き', '正面です']);
    if (iss('eyes') || iss('mouth')) rows.push(['bad', '目と口', (iss('eyes') || iss('mouth')).t]); else rows.push(['ok', '目と口', '目が開き、口が閉じています']);
    const bgw = judgeBackground(m.bg);
    rows.push(bgw.length ? ['warn', '背景', bgw[0]] : ['ok', '背景', '明るい無地です']);
    if (m.crownFrom === 'guess') rows.push(['warn', '頭の上', '髪の上の線がはっきりしないため、見立てで合わせました。仕上がりを目で確かめてください']);
  }
  const bad = rows.some(r => r[0] === 'bad') || !p || !p.ok;
  const word = { ok: '合格', warn: '注意', bad: '直す' };
  scr.innerHTML = `${bar('確かめ', 'prep', 3)}
  <div class="checktop">
    <figure class="dimfig">${S.photo && !bad ? `<span class="dw">${u.w} mm</span><span class="dh">${u.h}<br>mm</span><img src="${S.photo.toDataURL('image/jpeg', .9)}" alt="切った写真">` : `<div class="nophoto">${ICON.person}</div>`}</figure>
    <div class="speccard"><b>${iconFor(u.id)}${u.name}</b><span>${u.h} × ${u.w} mm</span><small>${bad ? '撮り直すと規格に合います' : '規格の数字で確かめました'}</small></div>
  </div>
  <ul class="checks">${rows.map(([st, h, t]) => `<li class="${st}">${st === 'ok' ? ICON.okSm : st === 'warn' ? ICON.warnSm : ICON.badSm}<div><p><b>${h}</b><em>${word[st]}</em></p><span>${esc(t)}</span></div></li>`).join('')}</ul>
  <div class="dock row">${bad ? `<button class="btn primary" id="retake">${ICON.cam}撮り直す</button>` : `<button class="btn ghost" id="retake">撮り直す</button><button class="btn primary" id="next">背景を整える${ICON.arr}</button>`}</div>`;
  wireBack();
  $('#retake').onclick = () => go('camera');
  const n = $('#next'); if (n) n.onclick = () => go('bg');
};

// ---- 背景を整える(用途によっては加工と見られるので、初めは元の背景)
SCREENS.bg = () => {
  const u = S.usage, caution = u.bgEdit === 'caution';
  const COLORS = [[[255, 255, 255], '白'], [[234, 237, 241], '薄いグレー'], [[219, 233, 248], '薄い青']];
  const draw = () => {
    scr.innerHTML = `${bar('背景を整える', 'check', 4)}
    <div class="seg"><button data-bg="0" aria-pressed="${!S.bg}">元の背景</button><button data-bg="1" aria-pressed="${S.bg}">整えた背景</button></div>
    <div class="stage"><img class="photo" src="${S.photo.toDataURL('image/jpeg', .9)}" alt="仕上がりの写真"></div>
    <h2 class="sec plain">背景の色を選ぶ</h2>
    <div class="chips">${COLORS.map(([c, n]) => `<button data-c="${c}" aria-pressed="${S.bg && String(c) === String(S.bgColor)}"><i style="background:rgb(${c})"></i>${n}${S.bg && String(c) === String(S.bgColor) ? ICON.check : ''}</button>`).join('')}</div>
    ${caution ? `<p class="warnbox">${ICON.warnSm}<span>${u.name}は加工した写真を受け付けないことがあります。壁が無地なら「元の背景」のままがおすすめです。最後は提出先の窓口の判断です。</span></p>` : ''}
    <div class="dock"><button class="btn primary" id="use">${S.bg ? 'この背景で使う' : 'この写真で仕上げる'}${ICON.arr}</button>
      ${S.bg ? '<button class="btn ghost" id="keep">背景は変更しない</button>' : ''}</div>
    ${privacyLine}`;
    wireBack();
    const redo = async v => { S.bg = v; await finish(); draw(); };
    scr.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => redo(b.dataset.bg === '1'));
    scr.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { S.bgColor = b.dataset.c.split(',').map(Number); redo(true); });
    $('#use').onclick = () => go('result');
    const k = $('#keep'); if (k) k.onclick = () => redo(false);
  };
  draw();
};

// ---- 仕上がり(背景・L判・保存)
SCREENS.result = () => {
  const u = S.usage, r = S.result;
  scr.innerHTML = `${bar('仕上がり', 'bg', 0)}
  <div class="donehead">${ICON.okBig}<div><b>仕上がりました</b><small>規格の写真と、コンビニで印刷するL判の画像ができました。</small></div></div>
  <section class="card"><h2>規格の写真(1枚)</h2>
    <div class="one"><img src="${S.photo.toDataURL('image/jpeg', .92)}" alt="規格の写真">
    <dl><dt>選んだ用途</dt><dd>${u.name}</dd><dt>寸法</dt><dd>縦 ${u.h} × 横 ${u.w} mm</dd>${r ? `<dt>顔の大きさ</dt><dd>${r.head.toFixed(1)} mm(規格 ${u.head.min}〜${u.head.max})</dd><dt>頭の上の余白</dt><dd>${r.top.toFixed(1)} mm</dd>` : ''}</dl></div>
    <button class="btn ghost small wide" id="save1">${ICON.save}1枚だけ保存(${S.photoHi.width}×${S.photoHi.height}px)</button></section>
  <section class="card"><h2>L判の印刷用画像 <small>(89 × 127 mm)</small></h2>
    <div class="ruled"><img src="${S.sheet.toDataURL('image/jpeg', .9)}" alt="L判に並べた画像"></div>
    <p class="cap">下の目盛りを、刷ったあと定規で測ってください。10mmなら等倍です。</p></section>
  <div class="dock row sticky"><button class="btn ghost" id="share">${ICON.share}共有</button><button class="btn primary" id="save">${ICON.save}保存</button></div>
  ${browserNote()}
  <button class="link center" id="howprint">${ICON.print}コンビニでの印刷のしかた</button>`;
  wireBack();
  const ga = $('#toapp'); if (ga) ga.onclick = () => openBuy(canExport() ? 'info' : 'limit');
  $('#save').onclick = () => save(S.sheet, `証明写真_${u.name}_L判_${today()}.jpg`);
  $('#share').onclick = () => save(S.sheet, `証明写真_${u.name}_L判_${today()}.jpg`, true);
  $('#save1').onclick = () => save(S.photoHi, `証明写真_${u.name}_${u.h}x${u.w}mm_${today()}.jpg`);
  $('#howprint').onclick = () => go('print', { back: 'result' });
};
async function save(canvas, name, share = false) {
  if (!canExport()) { openBuy('limit'); return; }
  const jpg = await toJpeg(canvas, 0.95, canvas === S.photoHi ? 600 : 300);
  const C = window.Capacitor, P = C && C.isNativePlatform && C.isNativePlatform() ? C.Plugins : null;
  try {
    if (P && P.Filesystem && P.Share) {
      let b = ''; for (let i = 0; i < jpg.length; i += 0x8000) b += String.fromCharCode.apply(null, jpg.subarray(i, i + 0x8000));
      const w = await P.Filesystem.writeFile({ path: name.replace(/[^\w.\-]/g, '_'), data: btoa(b), directory: 'CACHE' });
      await P.Share.share({ files: [w.uri], dialogTitle: '保存・プリントのアプリへ送る' });
    } else {
      const file = new File([jpg], name, { type: 'image/jpeg' });
      if (share && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
    }
    if (!Buy.owned && LS) LS.setItem('shoumei.exports', exportsUsed() + 1);
    toast('保存しました');
    const bn = $('#browsernote'); if (bn) bn.outerHTML = browserNote();
    const ga = $('#toapp'); if (ga) ga.onclick = () => openBuy(canExport() ? 'info' : 'limit');
  } catch (e) { if (!(e && /cancel/i.test(String(e.message || e)))) toast('保存できませんでした'); }
}

// ---- 印刷の手順
SCREENS.print = (o = {}) => {
  const sc = getScale();
  scr.innerHTML = `${bar('印刷の手順', o.back || 'home')}
  <p class="lead pad">刷り方は2つあります。どちらも、アプリから直接は送りません。各社の公式のアプリ・サイトに、ご自分で画像を登録します。</p>
  <h2 class="sec">${ICON.print}A. L判の写真プリントで刷る</h2>
  <ol class="steps cards">
    <li><b>L判の画像を保存する</b><span>仕上がりの画面の「保存」。写真のアプリか、ファイルに入ります。</span><i>${ICON.phone}</i></li>
    <li><b>公式のプリントのアプリ・サイトに登録する</b><span>セブン-イレブン: 「セブン‐イレブン マルチコピー」アプリ(Wi-Fiで送る)や「かんたんnetprint」。ローソン・ファミリーマート: シャープの「ネットワークプリント」(会員でなくても使えます)。</span><i>${ICON.upload}</i></li>
    <li><b>マルチコピー機で写真プリントの「L判」を選んで刷る</b><span>シャープの機械は「プリント領域」でフチありを選べます。L判はフチなしで少し拡大・カットされることがあります。</span><i>${ICON.copier}</i></li>
    <li><b>下の目盛りを定規で測る</b><span>10mmなら等倍です。ずれていたら、下に測った長さを入れると、次から写真の大きさを直して並べます。</span></li>
  </ol>
  <div class="fix"><h3>${ICON.ruler}印刷後のサイズを確かめて直す</h3><label for="mm">目盛りの10mmの線の長さ</label><div class="fixrow"><input id="mm" type="number" inputmode="decimal" step="0.1" min="8.5" max="11.5" value="${(10 / sc).toFixed(1)}"><span>mm</span><button class="btn ghost small" id="setmm">直す</button></div>
    <p class="cap">今の直し: ${sc === 1 ? 'なし(等倍)' : (sc * 100).toFixed(1) + '%'}</p></div>
  <h2 class="sec">${ICON.print}B. 店の証明写真プリントで刷る</h2>
  <ol class="steps cards">
    <li><b>「1枚だけ保存」で保存する</b><span>規格の寸法に切った1枚の画像です。</span></li>
    <li><b>マルチコピー機の証明写真プリントで、同じ寸法を選ぶ</b><span>選べる寸法は店で違います。セブン-イレブンの証明写真プリントは、パスポートには使えないと案内されています。美肌などの補正は使わないでください。</span></li>
  </ol>
  <p class="src pad">各社の公式の案内(2026年12月6日に確かめました): <a href="https://www.sej.co.jp/services/popup/svflow_idphoto.html" target="_blank" rel="noopener">セブン-イレブン 証明写真プリント</a> / <a href="https://networkprint.ne.jp/sharp_netprint/ja/howto.aspx" target="_blank" rel="noopener">シャープ ネットワークプリント</a>。サービスの名前や値段は変わることがあるので、店頭とアプリの案内も確かめてください。</p>`;
  wireBack();
  $('#setmm').onclick = () => {
    const v = parseFloat($('#mm').value);
    if (!(v >= 8.5 && v <= 11.5)) { toast('8.5〜11.5mm の間で入れてください'); return; }
    if (LS) LS.setItem('shoumei.scale', (10 / v).toFixed(4));
    if (S.photo && S.usage) S.sheet = renderSheet(S.photo, S.usage, { label: S.usage.name, date: today(), scale: getScale() });
    toast(Math.abs(v - 10) < 0.05 ? '等倍のままにしました' : '次から大きさを直して並べます'); go('print', o);
  };
};

// ---- 何回でも使える版
// ブラウザ版の仕上がりの画面に出す、保存の回数の一言(アプリでは出さない)
function browserNote() {
  if (Buy.isApp() || Buy.owned) return '';
  return canExport()
    ? `<p class="browsernote" id="browsernote">ブラウザ版で保存できるのは${freeLimit()}回です(あと${freeLimit() - exportsUsed()}回)。それより多く保存するなら、アプリ版で。<button class="link inline" id="toapp">アプリ版について</button></p>`
    : `<p class="browsernote used" id="browsernote">ブラウザ版の保存は使い終わりました。この続きはアプリ版でできます。<button class="link inline" id="toapp">アプリで続ける</button></p>`;
}
const GA_FEATS = () => [['何回でも保存できる', '回数の制限はありません。一度の購入で、ずっと使えます。', ICON.infinity], ['撮り直し・別の用途も', 'パスポートのあとに履歴書、なども続けて作れます。', ICON.img], ['広告なし', '写真は端末の外へ送りません。', ICON.noad]];
function openBuyBrowser(reason) {
  injectGetAppCss();
  sheet.hidden = false;
  const limit = reason === 'limit';
  sheet.innerHTML = `<div class="sheet-in" role="dialog" aria-label="アプリ版のご案内">
    <button class="x" id="closebuy" aria-label="閉じる">${ICON.x}</button>
    <img class="buy-art" src="img/buy_art.png" alt="">
    ${getAppHTML(CFG.get || {}, { heading: limit ? 'この続きはアプリで' : 'アプリ版なら何回でも', sub: limit ? `ブラウザ版で保存できるのは${freeLimit()}回です。アプリ版は一度の購入で、回数の制限なく使えます。サブスクではありません。` : `ブラウザ版で保存できるのは${freeLimit()}回です。アプリ版は一度の購入で、回数の制限なく使えます。サブスクではありません。`, features: GA_FEATS(), qr: 'img/qr_get.png' })}</div>`;
  $('#closebuy').onclick = closeBuy;
  wireGetApp(sheet, CFG.get || {});
}
function openBuy(reason) {
  const app = Buy.isApp();
  if (!app && !Buy.owned) return openBuyBrowser(reason);
  sheet.hidden = false;
  sheet.innerHTML = `<div class="sheet-in" role="dialog" aria-label="何回でも使える版">
    <button class="x" id="closebuy" aria-label="閉じる">${ICON.x}</button>
    <img class="buy-art" src="img/buy_art.png" alt="">
    <h2>何回でも使える版のご案内</h2>
    <p class="c">はじめの1回は保存まで最後まで使えます。2回目からは、一度のお支払いで回数の制限なくご利用いただけます。<b class="nosub">サブスクではありません。一度買えば、ずっと使えます。</b></p>
    <ul class="buylist"><li><i>${ICON.infinity}</i><div><b>何回でも使える</b><span>撮り直しも、別の用途の写真も、何回でも保存できます。</span></div></li>
      <li><i>${ICON.coin}</i><div><b>一度の支払いだけ</b><span>買い切りです。月ごとの支払いはありません。</span></div></li>
      <li><i>${ICON.noad}</i><div><b>広告なし</b><span>広告は出ません。写真も端末の外へ送りません。</span></div></li></ul>
    ${app ? `<button class="btn primary" id="buy" ${Buy.busy ? 'disabled' : ''}>何回でも使える版にする${Buy.price ? `(${esc(Buy.price)})` : ''}</button><button class="link center" id="restore">購入を戻す</button>`
      : `<p class="note">ブラウザ版では購入できません。アプリ版(iPhone・Android)でお使いください。 <a href="../get/">アプリ版の入れ方 ›</a></p>`}
    <p class="msg">${esc(Buy.message || '')}</p></div>`;
  $('#closebuy').onclick = closeBuy;
  const b = $('#buy'); if (b) b.onclick = () => Buy.buy();
  const r = $('#restore'); if (r) r.onclick = () => Buy.restore();
}
function closeBuy() { sheet.hidden = true; sheet.innerHTML = ''; }
Buy.onChange = () => { if (!sheet.hidden && Buy.isApp()) { if (Buy.owned) { closeBuy(); toast('何回でも使える版になりました'); } else openBuy(); } };
Buy.init();

// ?u=passport で用途を選んだ所から始める(案内のページから来た時)
const qu = new URLSearchParams(location.search).get('u');
if (qu && byId(qu)) { S.usage = byId(qu); go('prep'); } else go('home');
window.__SP = { S, go, analyze, finish, measure, USAGES }; // 試験用
