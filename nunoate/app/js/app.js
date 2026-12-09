import { STAGE1, STAGE2, TIEBREAK1, TIEBREAK2, LOOK_HINT, SEASONS, seasonOf } from './swatches.js';
import { openFrontCamera, closeCamera, stopWhenHidden } from './mirror-feed.js';
import { createDrapeBoard } from './drape-board.js';
import { createLightMeter, judgeLight } from './light-meter.js';
import { BODY_Q, BODY_TYPES, FACE_Q, FACE_TYPES, scoreBody, scoreFace } from './selfcheck.js';
import { drawResultCard } from './result-card.js';
import { passSetup, passIsOpen, passBuy, passRestore, passListen, passWhere } from './purchase.js';

const $ = s => document.querySelector(s);
const STORE = 'nicolor.v1';
const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
delete saved.unlocked;
// 地の明るさを比べる時だけ ?ground=dark|mid で切り替える(既定は明るい灰)
const groundParam = new URLSearchParams(location.search).get('ground');
if (groundParam) document.body.dataset.ground = groundParam;
const save = () => localStorage.setItem(STORE, JSON.stringify(saved));
const unlocked = () => passIsOpen();

function show(name) {
  document.querySelectorAll('.scr').forEach(s => { s.hidden = s.dataset.scr !== name; });
  if (name !== 'mirror') stopMirror();
  if (name === 'home') $('#homeResult').hidden = !(saved.color || saved.body || saved.face);
  if (name === 'result') renderResult();
  window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]')?.dataset.go;
  if (!go) return;
  if (go === 'body' || go === 'face') startQuiz(go); else show(go);
});

// ---------- 鏡と布 ----------
const video = $('#cam');
const board = createDrapeBoard($('#drape'));
const meter = createLightMeter(video);
let lightTimer = 0;
let run = null; // { stage, list, i, picks: [] , base }

function stopMirror() {
  clearInterval(lightTimer); lightTimer = 0;
  closeCamera(video);
}
stopWhenHidden(video, () => { if (!$('[data-scr=mirror]').hidden) show('light'); });

$('#openCam').addEventListener('click', async () => {
  $('#camErr').hidden = true;
  try {
    await openFrontCamera(video);
  } catch (err) {
    $('#camErr').textContent = 'カメラを開けませんでした。設定でこのアプリのカメラを許可してください。';
    $('#camErr').hidden = false;
    return;
  }
  run = { stage: 1, list: STAGE1, i: 0, picks: [] };
  show('mirror');
  // show('mirror') は stopMirror を呼ばない(name === 'mirror')
  setPair();
  lightTimer = setInterval(updateLight, 250);
  window.addEventListener('resize', board.draw);
});
$('#closeCam').addEventListener('click', () => show('home'));

function updateLight() {
  const res = judgeLight(meter());
  $('#lightbar').innerHTML = res.map(r => `<span class="${r.ok ? '' : 'bad'}" title="${r.text}">${r.ok ? r.text : r.text.split('。')[0]}</span>`).join('');
}

function setPair() {
  const p = run.list[run.i];
  board.set({ a: p.a.hex, b: p.b.hex });
  $('#nameA').textContent = 'A ' + p.a.name;
  $('#nameB').textContent = 'B ' + p.b.name;
  $('#hint').textContent = LOOK_HINT[p.look] || '顔色が明るく見えるのはどちら';
  $('#stepLabel').textContent = `${run.i + 1} / ${run.list.length}`;
  const label = run.stage === 1 ? '黄みか青みか' : '明るく澄むか、深いか';
  $('#stageLabel').textContent = run.extra && run.i >= run.baseLen ? label + '(決め手の組)' : label;
}

document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.modes button').forEach(x => x.classList.toggle('on', x === b));
  board.set({ mode: b.dataset.mode });
}));

document.querySelectorAll('.pick button').forEach(b => b.addEventListener('click', () => {
  const p = run.list[run.i];
  const k = b.dataset.pick;
  run.picks.push({ a: p.a.name, b: p.b.name, chose: k, side: k === 'a' ? p.a.side : k === 'b' ? p.b.side : null });
  run.i++;
  if (run.i < run.list.length) return setPair();
  finishStage();
}));

function tally(picks, x, y) {
  const c = { [x]: 0, [y]: 0 };
  picks.forEach(p => { if (p.side in c) c[p.side]++; });
  return c;
}

// 数が同じに割れたら、決め手の組を続けて出す(1回だけ)。カメラは開いたまま。
function addTiebreak(pairs) {
  run.extra = true;
  run.baseLen = run.list.length;
  run.list = run.list.concat(pairs);
  $('#hint').textContent = '同じ数に分かれました。あと数組だけ見比べます';
  setTimeout(setPair, 1400);
}

function finishStage() {
  if (run.stage === 1) {
    const c = tally(run.picks, 'warm', 'cool');
    if (c.warm === c.cool && !run.extra) return addTiebreak(TIEBREAK1);
    const base = c.warm === c.cool ? 'both' : (c.warm > c.cool ? 'warm' : 'cool');
    saved.color = { base, c1: c, picks1: run.picks, at: Date.now() };
    save();
    if (base === 'both') return show('result');
    run = { stage: 2, list: STAGE2[base], i: 0, picks: [], base };
    return setPair();
  }
  const c = tally(run.picks, 'bright', 'deep');
  if (c.bright === c.deep && !run.extra) return addTiebreak(TIEBREAK2[run.base]);
  const tone = c.bright === c.deep ? 'both' : (c.bright > c.deep ? 'bright' : 'deep');
  Object.assign(saved.color, { tone, c2: c, picks2: run.picks,
    season: tone === 'both' ? null : seasonOf(run.base, tone),
    near: tone === 'both' ? [seasonOf(run.base, 'bright'), seasonOf(run.base, 'deep')] : null });
  save();
  show('result');
}

// ---------- 結果 ----------
const chips = (arr, cls = '') => `<div class="chips ${cls}">${arr.map(h => `<i style="background:${h}"></i>`).join('')}</div>`;

function renderResult() {
  const el = $('#resultBody');
  let h = '';
  const col = saved.color;
  if (col) {
    const baseText = { warm: '黄み(イエローベース)寄り', cool: '青み(ブルーベース)寄り', both: '黄みと青みのどちらにも寄る' }[col.base];
    h += `<div class="res-head">${baseText}</div><div class="res-sub">黄み ${col.c1.warm} 組 / 青み ${col.c1.cool} 組で選びました</div>`;
    if (col.base === 'both') h += `<p class="note">決め手の組を足しても差が出ませんでした。どちらの色も着こなせる人もいます。時間や場所を変えて見比べると分かれることがあります。</p><button class="big" data-go="light">明かりを変えてもう一度見比べる</button>`;
    if (col.season || col.near) {
      const ss = col.season ? [col.season] : col.near;
      ss.forEach(k => {
        const s = SEASONS[k];
        h += `<h3>${s.label}<small> ${s.sub}</small></h3>`;
        if (unlocked()) h += `<div>似合いやすい色</div>${chips(s.good)}<div>避けたい色</div>${chips(s.avoid, 'avoid')}<ul class="memo">${s.memo.map(m => `<li>${m}</li>`).join('')}</ul>`;
      });
      if (unlocked()) h += `<button class="big" id="makeCard">結果のカードを作る</button><canvas id="cardCv" hidden></canvas><img class="card-out" id="cardImg" alt="">`;
      else h += `<div class="lock">似合う色16色と避けたい色6色の見本、結果のカード、骨格・顔タイプの服と髪のメモは、すべての機能をひらくと使えます。<button class="big" data-go="unlock">くわしく</button></div>`;
    }
    h += `<details class="log"><summary>選んだ組の記録</summary>${[...(col.picks1 || []), ...(col.picks2 || [])].map(p => `${p.a} / ${p.b} → ${p.chose === 'none' ? 'わからない' : p.chose.toUpperCase()}`).join('<br>')}</details>`;
  } else {
    h += `<p class="lead">まだ見比べていません。</p>`;
  }
  if (saved.body) {
    const t = BODY_TYPES[saved.body.main];
    h += `<h3>骨格: ${t.label}${saved.body.mixed ? `(${BODY_TYPES[saved.body.mixed].label.replace('に寄る', '')}にも近い)` : ''}</h3><p class="note">${t.short}${saved.body.few ? '(「わからない」が多く、目安が弱めです)' : ''}</p>`;
    if (unlocked()) h += `<ul class="memo">${t.more.map(m => `<li>${m}</li>`).join('')}</ul>`;
  }
  if (saved.face) {
    const t = FACE_TYPES[saved.face.key];
    h += `<h3>顔タイプ: ${t.label}</h3><p class="note">${t.short}${saved.face.close ? '(境目に近い)' : ''}${saved.face.few ? '(「わからない」が多く、目安が弱めです)' : ''}</p>`;
    if (unlocked()) h += `<ul class="memo">${t.more.map(m => `<li>${m}</li>`).join('')}</ul>`;
  }
  h += `<p class="note">結果は見え方の目安です。明かりや画面で変わります。</p>`;
  el.innerHTML = h;
  $('#makeCard')?.addEventListener('click', () => {
    const cv = $('#cardCv');
    drawResultCard(cv, saved);
    $('#cardImg').src = cv.toDataURL('image/png');
  });
}

// ---------- セルフチェック ----------
function startQuiz(kind) {
  const qs = kind === 'body' ? BODY_Q : FACE_Q;
  const ans = [];
  $('#quizTitle').textContent = kind === 'body' ? '骨格のセルフチェック' : '顔タイプのセルフチェック';
  const step = () => {
    if (ans.length === qs.length) {
      saved[kind] = kind === 'body' ? scoreBody(ans) : scoreFace(ans);
      save(); return show('result');
    }
    const q = qs[ans.length];
    $('#qCount').textContent = `${ans.length + 1} / ${qs.length}`;
    $('#qBar').style.width = `${(ans.length + 1) / qs.length * 100}%`;
    $('#qText').textContent = q.q;
    $('#qHow').textContent = q.how || '';
    // どの問いにも「わからない」を置く(数えない)。迷う問いで無理に選ばせない
    const opts = [...q.opts, ['わからない', null]];
    $('#qOpts').innerHTML = opts.map((o, i) => `<button data-i="${i}"${o[1] ? '' : ' class="soft"'}>${o[0]}</button>`).join('');
    $('#qOpts').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { ans.push(opts[b.dataset.i][1]); step(); }));
  };
  show('quiz');
  step();
}

const WHY = {
  web: 'ブラウザ版ではひらけません。Android のアプリでひらけます。',
  nokey: 'いまは準備中で、ひらけません。',
  cancel: '', noitem: '品が見つかりませんでした。時間をおいてお試しください。',
  none: 'この端末のアカウントでは、購入が見つかりませんでした。',
  notgranted: '購入の確認が取れませんでした。「購入を戻す」をお試しください。',
  error: 'つながりませんでした。通信を確かめてお試しください。',
};
async function passAction(fn) {
  const r = await fn();
  $('#buyMsg').textContent = r.ok ? 'ひらきました。' : (WHY[r.why] ?? '');
  if (r.ok) setTimeout(() => show('result'), 600);
}
$('#buy').addEventListener('click', () => passAction(passBuy));
$('#restore').addEventListener('click', () => passAction(passRestore));
passListen(() => { if (!$('[data-scr=result]').hidden) renderResult(); });

passSetup().then(where => {
  if (where === 'web') { $('#buyMsg').innerHTML = 'ブラウザ版ではひらけません。アプリ版でひらけます。 <a href="../get/">アプリ版の入れ方 ›</a>'; return; }
  $('#buyMsg').textContent = where === 'native' ? '' : WHY[where];
});
show('home');
