// 顔の位置と人の形を、端末の中だけで測る(MediaPipe。部品とモデルはアプリに同梱し、外から読み込まない)。
import { FilesetResolver, FaceLandmarker, ImageSegmenter } from '../vendor/mediapipe/vision_bundle.js';

let ready = null;
export function loadVision() {
  if (ready) return ready;
  ready = (async () => {
    const fs = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe/wasm', import.meta.url).href);
    const face = await FaceLandmarker.createFromOptions(fs, {
      baseOptions: { modelAssetPath: new URL('../models/face_landmarker.task', import.meta.url).href, delegate: 'CPU' },
      runningMode: 'IMAGE', numFaces: 2, outputFaceBlendshapes: true,
    });
    const seg = await ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: new URL('../models/selfie_segmenter.tflite', import.meta.url).href, delegate: 'CPU' },
      runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false,
    });
    return { face, seg };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))]; };

// canvas の写真を測る。返り値の座標は canvas の px
export async function measure(canvas) {
  const { face, seg } = await loadVision();
  const W = canvas.width, H = canvas.height;
  const fr = face.detect(canvas);
  const faces = fr.faceLandmarks || [];
  if (!faces.length) return { error: 'noface' };
  if (faces.length > 1) {
    // 2人目が小さく写り込んでいるだけなら大きい方を使う
    const size = f => Math.abs(f[454].x - f[234].x);
    const s = faces.map(size).sort((a, b) => b - a);
    if (s[1] > s[0] * 0.5) return { error: 'many' };
  }
  let idx = 0; if (faces.length > 1) { let best = 0; faces.forEach((f, i) => { const z = Math.abs(f[454].x - f[234].x); if (z > best) { best = z; idx = i; } }); }
  const lm = faces[idx].map(p => ({ x: p.x * W, y: p.y * H }));
  const bs = {}; ((fr.faceBlendshapes && fr.faceBlendshapes[idx] && fr.faceBlendshapes[idx].categories) || []).forEach(c => { bs[c.categoryName] = c.score; });
  const eyeL = lm[468] || lm[33], eyeR = lm[473] || lm[263];
  const roll = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x) * 180 / Math.PI;
  const cheekA = lm[234], cheekB = lm[454];
  const faceW = Math.hypot(cheekB.x - cheekA.x, cheekB.y - cheekA.y);
  const cx = (cheekA.x + cheekB.x) / 2;
  const yaw = (lm[1].x - cx) / (cheekB.x - cheekA.x);
  const chinY = lm[152].y, foreY = lm[10].y;

  // 人の形(髪を含む)。頭の上 = 顔の中心の左右 25% の列で、人の形が始まる高さ
  const sr = seg.segment(canvas);
  const cm = sr.confidenceMasks[0];
  const mw = cm.width, mh = cm.height;
  let mask = cm.getAsFloat32Array();
  // 背景の方の確からしさが返ってくる型なら反転する(四隅で判断)
  const corner = (mask[0] + mask[mw - 1] + mask[(mh - 1) * mw] + mask[mh * mw - 1]) / 4;
  if (corner > 0.5) mask = mask.map(v => 1 - v); else mask = new Float32Array(mask);
  cm.close && cm.close();
  const sx = mw / W, sy = mh / H;
  const tops = [];
  for (let x = Math.round((cx - faceW * 0.25) * sx); x <= Math.round((cx + faceW * 0.25) * sx); x++) {
    if (x < 0 || x >= mw) continue;
    for (let y = 0; y < Math.round(foreY * sy); y++) { if (mask[y * mw + x] > 0.5) { tops.push(y / sy); break; } }
  }
  let crownY = tops.length > 3 ? pct(tops, 0.1) : NaN;
  const faceH = chinY - foreY;
  let crownFrom = 'mask';
  if (!(crownY < foreY) || foreY - crownY > faceH * 0.9) { crownY = foreY - faceH * 0.38; crownFrom = 'guess'; }

  // 背景のようす(人の外の画素)
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const px = ctx.getImageData(0, 0, W, H).data;
  let n = 0, sum = [0, 0, 0], sumL = 0, sumL2 = 0;
  const step = Math.max(1, Math.floor(Math.sqrt(W * H / 40000)));
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const m = mask[Math.min(mh - 1, Math.floor(y * sy)) * mw + Math.min(mw - 1, Math.floor(x * sx))];
    if (m > 0.15) continue;
    const i = (y * W + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    sum[0] += r; sum[1] += g; sum[2] += b; sumL += l; sumL2 += l * l; n++;
  }
  const bgMean = n ? sum.map(v => v / n) : [255, 255, 255];
  const bgL = n ? sumL / n : 255, bgSd = n ? Math.sqrt(Math.max(0, sumL2 / n - bgL * bgL)) : 0;

  return {
    imgW: W, imgH: H, crownY, chinY, foreY, cx, faceW, roll, yaw, crownFrom,
    eyesClosed: ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) / 2 > 0.55,
    mouthOpen: (bs.jawOpen || 0) > 0.35,
    mask, mw, mh, bg: { mean: bgMean, l: bgL, sd: bgSd, n },
  };
}

// 背景の判定。無地で明るい(白〜淡い色)か
export function judgeBackground(bg) {
  const out = [];
  if (bg.sd > 22) out.push('背景に模様や物、濃い影があるようです。無地の壁の前で撮ると通りやすくなります');
  if (bg.l < 140) out.push('背景が暗めです。明るい無地の壁の前か、窓の光に向いて撮ってください');
  return out;
}
