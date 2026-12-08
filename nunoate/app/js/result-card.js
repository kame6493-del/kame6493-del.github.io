// 画面写しで人に見せる結果のカード(1080x1350)。値段・「無料」の字は入れない。
// 並びは ChatGPT の画面案(notes/ui_chatgpt/nunoate_ui_01b.png の結果の画面)に合わせた:
// 小見出し → 大きな季節 → ラズベリーの線 → 似合う色 8x2 → 避けたい色 6 → メモ → 骨格・顔タイプ。
// 地は色みのない明るい灰(アプリの地と同じ考え)。
import { SEASONS } from './swatches.js';
import { BODY_TYPES, FACE_TYPES } from './selfcheck.js';

const INK = '#1f1f1f', SUB = '#5a5a5a', RULE = '#d63a70', PAPER = '#f2f2f2', LINE = '#cfcfcf';
const FONT = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';

export function drawResultCard(cv, saved) {
  const W = 1080, H = 1350, M = 80;
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const key = saved.color?.season || saved.color?.near?.[0];
  const s = key ? SEASONS[key] : null;
  const both = !saved.color?.season && saved.color?.near;

  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  c.textAlign = 'center';
  c.fillStyle = SUB; c.font = `500 38px ${FONT}`;
  c.fillText('布を当てて見比べた、似合う色の季節', W / 2, 120);
  c.fillStyle = INK; c.font = `700 150px ${FONT}`;
  const title = both ? saved.color.near.map(k => SEASONS[k].label).join('・') : (s ? s.label : '—');
  c.fillText(title, W / 2, 285);
  c.font = `400 36px ${FONT}`; c.fillStyle = SUB;
  c.fillText(both ? 'どちらにも寄る' : (s ? s.sub : ''), W / 2, 345);
  c.fillStyle = RULE; c.fillRect(M, 380, W - M * 2, 5);

  c.textAlign = 'left';
  let y = 450;
  if (s) {
    c.fillStyle = INK; c.font = `600 36px ${FONT}`; c.fillText('似合う色の見本', M, y);
    const n = 8, gap = 12, sz = (W - M * 2 - gap * (n - 1)) / n;
    y += 24;
    s.good.forEach((h, i) => {
      c.fillStyle = h; box(c, M + (i % n) * (sz + gap), y + Math.floor(i / n) * (sz + gap), sz, sz);
    });
    y += sz * 2 + gap + 70;
    c.fillStyle = INK; c.font = `600 36px ${FONT}`; c.fillText('避けたい色の例', M, y);
    y += 24;
    const sz2 = sz * 1.1;
    s.avoid.forEach((h, i) => { c.fillStyle = h; box(c, M + i * (sz2 + gap), y, sz2, sz2 * 0.8); });
    y += sz2 * 0.8 + 70;
    c.fillStyle = LINE; c.fillRect(M, y - 40, W - M * 2, 2);
    c.fillStyle = INK; c.font = `400 34px ${FONT}`;
    s.memo.slice(0, 3).forEach(m => { c.fillText('・' + m, M, y); y += 52; });
  }
  y += 20;
  c.font = `500 36px ${FONT}`; c.fillStyle = INK;
  if (saved.body) { c.fillText('骨格  ' + BODY_TYPES[saved.body.main].label, M, y); y += 58; }
  if (saved.face) { c.fillText('顔タイプ  ' + FACE_TYPES[saved.face.key].label, M, y); y += 58; }
  c.fillStyle = SUB; c.font = `400 28px ${FONT}`;
  c.fillText('自分で見比べたセルフチェックの目安です', M, H - 60);
}

function box(c, x, y, w, h) {
  c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 8) : c.rect(x, y, w, h); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 2; c.stroke();
}
