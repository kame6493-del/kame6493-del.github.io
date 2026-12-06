// 写真の回転・切り抜き・背景・L判の並べ。全部この端末の canvas の中で行う。
import { mmToPx, layoutL, DPI } from './geom.js';

export function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }

// 画像を長い辺 maxSide に収めて canvas にする(カメラの写真は大きすぎるので)
export function toCanvas(img, maxSide = 2000) {
  const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
  const k = Math.min(1, maxSide / Math.max(iw, ih));
  const c = canvasOf(iw * k, ih * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// 目の線が水平になるように回す。空いた角は背景の平均の色で埋める
export function rotate(src, deg, fill = [255, 255, 255]) {
  if (Math.abs(deg) < 0.3) return src;
  const r = -deg * Math.PI / 180, W = src.width, H = src.height;
  const c = canvasOf(W, H), g = c.getContext('2d');
  g.fillStyle = `rgb(${fill.map(Math.round).join(',')})`; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(r); g.drawImage(src, -W / 2, -H / 2);
  return c;
}

// 規格の寸法(300dpi)に切る。bgColor があれば人の外を無地にする(m.mask は src と同じ座標の人の形)
export function renderPhoto(src, crop, spec, { bgColor = null, m = null, dpi = DPI } = {}) {
  const ow = mmToPx(spec.w, dpi), oh = mmToPx(spec.h, dpi);
  const c = canvasOf(ow, oh), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff'; g.fillRect(0, 0, ow, oh);
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, ow, oh);
  if (bgColor && m && m.mask) {
    const img = g.getImageData(0, 0, ow, oh), d = img.data;
    const kx = crop.w / ow, ky = crop.h / oh, sx = m.mw / m.imgW, sy = m.mh / m.imgH;
    const at = (x, y) => { // 人の形をなめらかに読む(双線形)
      const fx = Math.min(m.mw - 1.001, Math.max(0, x * sx)), fy = Math.min(m.mh - 1.001, Math.max(0, y * sy));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, i = y0 * m.mw + x0;
      return (m.mask[i] * (1 - ax) + m.mask[i + 1] * ax) * (1 - ay) + (m.mask[i + m.mw] * (1 - ax) + m.mask[i + m.mw + 1] * ax) * ay;
    };
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      let a = at(crop.x + (x + 0.5) * kx, crop.y + (y + 0.5) * ky);
      a = Math.min(1, Math.max(0, (a - 0.25) / 0.5)); // 0.25〜0.75 をぼかしの幅に
      if (a >= 1) continue;
      const i = (y * ow + x) * 4;
      d[i] = d[i] * a + bgColor[0] * (1 - a); d[i + 1] = d[i + 1] * a + bgColor[1] * (1 - a); d[i + 2] = d[i + 2] * a + bgColor[2] * (1 - a);
    }
    g.putImageData(img, 0, 0);
  }
  return c;
}

// L判(縦)に並べる。10mm の目盛りと、用途・寸法の小さな字を下に入れる
export function renderSheet(photo, spec, { label = '', date = '', scale = 1 } = {}) {
  const lay = layoutL(spec, { scale });
  const k = DPI / 25.4;
  const c = canvasOf(mmToPx(lay.W), mmToPx(lay.H)), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  for (const cell of lay.cells) {
    g.drawImage(photo, Math.round(cell.x * k), Math.round(cell.y * k), Math.round(cell.w * k), Math.round(cell.h * k));
  }
  // 切る時の目印(写真の外側の角に短い線)
  g.strokeStyle = '#9aa3ad'; g.lineWidth = 2;
  for (const cell of lay.cells) {
    const x0 = cell.x * k, y0 = cell.y * k, x1 = (cell.x + cell.w) * k, y1 = (cell.y + cell.h) * k, t = 1.5 * k;
    g.beginPath();
    [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]].forEach(([x, y, dx, dy]) => {
      g.moveTo(x + dx * 0.3 * k, y); g.lineTo(x + dx * (0.3 * k + t), y);
      g.moveTo(x, y + dy * 0.3 * k); g.lineTo(x, y + dy * (0.3 * k + t));
    });
    g.stroke();
  }
  // 10mm の目盛り
  const fy = lay.footerY * k, bx = 6 * k, by = fy + 4 * k;
  g.strokeStyle = '#1b2733'; g.lineWidth = 3;
  const L10 = 10 * scale * k; // 目盛りも写真と同じ割合で直す(刷ると 10mm になる)
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + L10, by);
  g.moveTo(bx, by - 1.5 * k); g.lineTo(bx, by + 1.5 * k); g.moveTo(bx + L10, by - 1.5 * k); g.lineTo(bx + L10, by + 1.5 * k); g.stroke();
  g.fillStyle = '#1b2733'; g.font = `${Math.round(2.4 * k)}px sans-serif`; g.textBaseline = 'middle';
  g.fillText('この線が10mmなら等倍', bx + L10 + 2 * k, by);
  g.fillStyle = '#5b6672'; g.font = `${Math.round(2.2 * k)}px sans-serif`;
  g.fillText(`${label} 縦${spec.h}×横${spec.w}mm ${date}${scale !== 1 ? ` 補正${(scale * 100).toFixed(1)}%` : ''}`, bx, by + 4.5 * k);
  return c;
}

// JPEG にして、解像度 300dpi を書き込む(JFIF の密度)
export async function toJpeg(canvas, q = 0.95, dpi = DPI) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
  const buf = new Uint8Array(await blob.arrayBuffer());
  if (buf[2] === 0xFF && buf[3] === 0xE0 && buf[6] === 0x4A && buf[7] === 0x46) {
    buf[13] = 1; buf[14] = dpi >> 8; buf[15] = dpi & 255; buf[16] = dpi >> 8; buf[17] = dpi & 255;
  }
  return buf;
}
