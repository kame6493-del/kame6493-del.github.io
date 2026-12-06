// 寸法の計算だけを受け持つ(画面・カメラに触らない。node の試験でそのまま動く)。
export const DPI = 300;
export const mmToPx = (mm, dpi = DPI) => Math.round(mm / 25.4 * dpi);
export const pxToMm = (px, dpi = DPI) => px / dpi * 25.4;
export const L_SIZE = { w: 89, h: 127 }; // L判(mm)
const mid = r => (r.min + r.max) / 2;

// m: 測った顔(元の写真の px)。{ crownY, chinY, cx, faceW, roll, yaw, eyesClosed, mouthOpen, imgW, imgH }
// spec: 用途の規格。返り値: 切り抜く四角(元の写真の px)と、撮り直しの理由の一覧
export function planCrop(m, spec) {
  const issues = [];
  if (Math.abs(m.roll) > 8) issues.push({ k: 'roll', t: '顔が大きく傾いています。まっすぐにして撮り直してください' });
  if (Math.abs(m.yaw) > 0.09) issues.push({ k: 'yaw', t: '顔が横を向いています。カメラを正面から見てください' });
  if (m.eyesClosed) issues.push({ k: 'eyes', t: '目が閉じているように見えます' });
  if (m.mouthOpen) issues.push({ k: 'mouth', t: '口が開いているように見えます。口を閉じてください' });
  const headPx = m.chinY - m.crownY;
  if (!(headPx > 0)) return { ok: false, issues: [{ k: 'face', t: '顔が見つかりませんでした' }] };
  const s = headPx / mid(spec.head);            // 元の写真で 1mm が何 px か
  const w = spec.w * s, h = spec.h * s;
  const x = m.cx - w / 2, y = m.crownY - mid(spec.top) * s;
  const crop = { x, y, w, h, pxPerMm: s };
  const tol = 0.01 * h; // 1% までは写真の端の丸めとして許す
  if (y < -tol) issues.push({ k: 'top', t: '頭の上が写真に入りきっていません。カメラから少し離れるか、カメラを少し上へ' });
  if (y + h > m.imgH + tol) issues.push({ k: 'bottom', t: '肩まで写っていません。カメラから少し離れて、胸から上が入るように' });
  if (x < -tol || x + w > m.imgW + tol) issues.push({ k: 'side', t: '左右が足りません。顔を真ん中にして、少し離れて撮ってください' });
  const need = mmToPx(spec.h);
  if (h < need * 0.7) issues.push({ k: 'small', t: '顔が小さく写っていて、粗くなります。もう少し近づいてください' });
  return { ok: issues.length === 0, crop, issues };
}

// 出来た写真を測り直した値が規格に入っているか。outM は出来上がりの写真(px)で測った値
export function checkResult(outM, spec, outW, outH) {
  const pxPerMm = outH / spec.h;
  const head = (outM.chinY - outM.crownY) / pxPerMm;
  const top = outM.crownY / pxPerMm;
  const center = (outM.cx - outW / 2) / pxPerMm;
  return {
    head: +head.toFixed(2), top: +top.toFixed(2), center: +center.toFixed(2),
    headOk: head >= spec.head.min - 0.3 && head <= spec.head.max + 0.3,
    topOk: top >= spec.top.min - 0.3 && top <= spec.top.max + 0.3,
    centerOk: Math.abs(center) <= 1.5,
  };
}

// L判(縦 127×横 89mm)に同じ写真を並べる配置。端は 4mm あける(フチなしで刷られた時に切れないように)
export function layoutL(spec, { margin = 4, gap = 2, footer = 12, scale = 1 } = {}) {
  const W = L_SIZE.w, H = L_SIZE.h;
  // 2列に足りない時だけ間を 1mm につめる(縦60×横40 など)
  if (Math.floor((W - 2 * margin + gap) / (spec.w + gap)) < 2 && Math.floor((W - 2 * margin + 1) / (spec.w + 1)) >= 2) gap = 1;
  const cols = Math.max(1, Math.floor((W - 2 * margin + gap) / (spec.w + gap)));
  const rows = Math.max(1, Math.floor((H - 2 * margin - footer + gap) / (spec.h + gap)));
  const gw = cols * spec.w + (cols - 1) * gap, gh = rows * spec.h + (rows - 1) * gap;
  const x0 = (W - gw) / 2, y0 = margin + (H - 2 * margin - footer - gh) / 2;
  const cells = [];
  // scale: 刷った目盛りが 10mm でなかった時の直し(10 / 測った長さ)。写真の中心を保って縮める・伸ばす
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + c * (spec.w + gap), y = y0 + r * (spec.h + gap), w = spec.w * scale, h = spec.h * scale;
    cells.push({ x: x + (spec.w - w) / 2, y: y + (spec.h - h) / 2, w, h });
  }
  return { W, H, cells, footerY: H - margin - footer, cols, rows, gap, scale };
}
