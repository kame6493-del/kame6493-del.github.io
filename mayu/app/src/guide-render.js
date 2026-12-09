// 眉の型を絵に重ね、型の外にある眉の毛(暗い画素)に色を付ける。座標はカメラの絵の px(反転前)。
import { browOutline, browCurrentPoly, browFrame, SHAPE_FIX } from './browshape.js';

export const INK = {
  guideLine: 'rgba(255,255,255,0.95)',
  guideFill: 'rgba(64,224,208,0.16)',
  guideShadow: 'rgba(0,0,0,0.55)',
  outside: [255, 64, 150],   // はみ出た毛の色
  current: 'rgba(255,214,0,0.9)',
};

const mask = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(8, 8) : document.createElement('canvas');
const mctx = mask.getContext('2d', { willReadFrequently: true });

function bbox(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y; }
  return { x0, y0, x1, y1 };
}

// 片側の「はみ出し」を数えて塗る。src = カメラの絵を描いた 2D の文脈、dst = 重ねる文脈(同じ大きさ)
// 返り値 = はみ出した画素の数と、型の中の毛の画素の数(試験と表示の目安に使う)
export function paintOutside(src, dst, P, side, outline, strength = 1, ratio = 0.78, bangs = false, span = null) {
  const f = outline.frame, L = outline.L;
  const cur = browCurrentPoly(P, side);
  const all = [...outline.poly, ...cur];
  const b = bbox(all);
  // 目の方へ広げすぎない: 眉の下の線から、目頭と目尻を結ぶ線までの 35% まで
  const pad = L * 0.12;
  let x0 = Math.floor(b.x0 - pad), x1 = Math.ceil(b.x1 + pad), y0 = Math.floor(b.y0 - L * 0.22), y1 = Math.ceil(b.y1 + L * 0.05);
  const W = src.canvas.width, H = src.canvas.height;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < 8 || h < 8 || w * h > 400000) return { out: 0, inn: 0 };
  // 型の中 = 1、眉の探す範囲(型といまの眉を少し太らせた形)= 2、目の側(眉の下の縁と目の線の間の下 65%)= 外す
  mask.width = w; mask.height = h;
  mctx.clearRect(0, 0, w, h);
  const path = pts => { mctx.beginPath(); pts.forEach((p, i) => i ? mctx.lineTo(p.x - x0, p.y - y0) : mctx.moveTo(p.x - x0, p.y - y0)); mctx.closePath(); };
  // 探す範囲
  mctx.fillStyle = 'rgb(0,255,0)'; mctx.strokeStyle = 'rgb(0,255,0)'; mctx.lineJoin = 'round';
  mctx.lineWidth = L * 0.16; path(cur); mctx.fill(); mctx.stroke();
  mctx.lineWidth = L * 0.06; path(outline.poly); mctx.fill(); mctx.stroke();
  // 型の中
  // 型のすぐ外(型の長さの 2.5% まで)は、はみ出しに数えない(線の太さ・点のぶれの分の余白)
  mctx.fillStyle = 'rgb(255,0,0)'; mctx.lineWidth = Math.max(2, L * 0.05); mctx.strokeStyle = 'rgb(255,0,0)'; path(outline.poly); mctx.fill(); mctx.stroke();
  // 目の側を外す: 目頭・目尻を結ぶ線から上へ、眉の下の縁までの 45% を消す
  const s = side === 'R' ? { ein: 133, eout: 33 } : { ein: 362, eout: 263 };
  const ein = P[s.ein], eout = P[s.eout];
  const up = f.v;
  // 目の線から眉頭までの高さの 40% を消す(browfit.js の測りと同じ線)
  const em = { x: (ein.x + eout.x) / 2, y: (ein.y + eout.y) / 2 };
  const gapV = (f.head.x - em.x) * up.x + (f.head.y - em.y) * up.y;
  const lift = Math.max(L * 0.05, gapV * 0.4);
  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  const pts = [
    { x: ein.x - f.u.x * L * 0.3, y: ein.y - f.u.y * L * 0.3 },
    { x: eout.x + f.u.x * L * 0.5, y: eout.y + f.u.y * L * 0.5 },
  ];
  const q = [pts[0], pts[1], { x: pts[1].x + up.x * lift, y: pts[1].y + up.y * lift }, { x: pts[0].x + up.x * lift, y: pts[0].y + up.y * lift }];
  q.forEach((p, i) => i ? mctx.lineTo(p.x - x0, p.y - y0) : mctx.moveTo(p.x - x0, p.y - y0));
  // 目の線より下も全部消す
  const far = L * 3;
  mctx.lineTo(q[3].x - x0 - up.x * far, q[3].y - y0 - up.y * far);
  mctx.lineTo(q[2].x - x0 - up.x * far, q[2].y - y0 - up.y * far);
  mctx.closePath(); mctx.fill();
  // 前髪が眉にかかっている側は、型の上の線より上を見ない(前髪の毛に色を付けない)
  if (bangs) {
    const U = outline.upper; const far2 = L * 2;
    mctx.beginPath();
    U.forEach((p, i) => i ? mctx.lineTo(p.x - x0, p.y - y0) : mctx.moveTo(p.x - x0 - f.u.x * L * 0.3, p.y - y0 - f.u.y * L * 0.3));
    const last = U[U.length - 1], first = U[0];
    mctx.lineTo(last.x - x0 + f.u.x * L * 0.3, last.y - y0 + f.u.y * L * 0.3);
    mctx.lineTo(last.x - x0 + f.u.x * L * 0.3 + up.x * far2, last.y - y0 + f.u.y * L * 0.3 + up.y * far2);
    mctx.lineTo(first.x - x0 - f.u.x * L * 0.3 + up.x * far2, first.y - y0 - f.u.y * L * 0.3 + up.y * far2);
    mctx.closePath(); mctx.fill();
  }
  // 12/7 夜: 絵で測った眉の長さ(span = 眉頭〜眉尻、点の眉の長さ Lc の単位)の外は見ない。
  // 眉尻の先の影・こめかみの髪・眉間の影に色を付けないため(型を短くした時の、眉の端までの毛には色が付く)
  if (span) {
    const Lc = f.Lc, far3 = L * 3;
    const cutAt = (x, dir) => { const c = { x: f.head.x + f.u.x * x * Lc, y: f.head.y + f.u.y * x * Lc };
      const pA = { x: c.x + up.x * far3, y: c.y + up.y * far3 }, pB = { x: c.x - up.x * far3, y: c.y - up.y * far3 };
      const o = { x: f.u.x * far3 * dir, y: f.u.y * far3 * dir };
      mctx.beginPath(); [pA, pB, { x: pB.x + o.x, y: pB.y + o.y }, { x: pA.x + o.x, y: pA.y + o.y }].forEach((p, i) => i ? mctx.lineTo(p.x - x0, p.y - y0) : mctx.moveTo(p.x - x0, p.y - y0)); mctx.closePath(); mctx.fill(); };
    cutAt(span.tail + 0.04, 1); cutAt(span.head - 0.06, -1);
  }
  mctx.globalCompositeOperation = 'source-over';
  const m = mctx.getImageData(0, 0, w, h).data;
  const img = src.getImageData(x0, y0, w, h);
  const px = img.data;
  // 肌の明るさ: 探す範囲の外(額・まぶた)の明るさの中央
  const lum = new Float32Array(w * h);
  const hist = new Uint32Array(256); let nh = 0;
  for (let i = 0, j = 0; i < w * h; i++, j += 4) {
    const l = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]; lum[i] = l;
    if (m[j + 1] === 0 && m[j] === 0) { hist[l | 0]++; nh++; }
  }
  if (nh < 30) return { out: 0, inn: 0 };
  let acc = 0, skin = 128; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= nh / 2) { skin = k; break; } }
  // 眉の毛 = 肌より 22% 以上暗い(暗い部屋でも割合で見る)。肌が暗すぎる時は塗らない
  if (skin < 28) return { out: 0, inn: 0, skin };
  const th = skin * ratio;
  const out = dst.getImageData(x0, y0, w, h); const o = out.data;
  const [cr, cg, cb] = INK.outside;
  let nOut = 0, nIn = 0;
  for (let i = 0, j = 0; i < w * h; i++, j += 4) {
    const searched = m[j + 1] > 128 || m[j] > 128; if (!searched) continue;
    if (lum[i] >= th) continue;
    if (m[j] > 128) { nIn++; continue; }
    nOut++;
    const a = Math.min(1, (th - lum[i]) / (skin * 0.25)) * 0.75 * strength;
    o[j] = o[j] * (1 - a) + cr * a; o[j + 1] = o[j + 1] * (1 - a) + cg * a; o[j + 2] = o[j + 2] * (1 - a) + cb * a;
  }
  dst.putImageData(out, x0, y0);
  return { out: nOut, inn: nIn, skin };
}

// 型の線を描く(dst は反転前の座標のまま)
export function strokeGuide(dst, outline, scale = 1) {
  const p = outline.poly; const L = outline.L;
  dst.save();
  dst.beginPath(); p.forEach((q, i) => i ? dst.lineTo(q.x, q.y) : dst.moveTo(q.x, q.y)); dst.closePath();
  dst.fillStyle = INK.guideFill; dst.fill();
  dst.lineJoin = 'round';
  dst.lineWidth = Math.max(2, L * 0.03) * scale; dst.strokeStyle = INK.guideShadow; dst.stroke();
  dst.lineWidth = Math.max(1, L * 0.014) * scale; dst.strokeStyle = INK.guideLine; dst.setLineDash([L * 0.05, L * 0.035]); dst.stroke();
  // 眉尻の目安(小鼻と目尻を結ぶ線の先)を小さな輪で
  const g = outline.guideTail;
  if (g) { dst.setLineDash([]); dst.beginPath(); dst.arc(g.x, g.y, Math.max(2, L * 0.025), 0, Math.PI * 2); dst.lineWidth = Math.max(1, L * 0.012); dst.strokeStyle = INK.guideLine; dst.stroke(); }
  dst.restore();
}

export function strokeCurrent(dst, P, side) {
  const c = browCurrentPoly(P, side);
  dst.save(); dst.fillStyle = INK.current;
  const r = Math.max(1.5, browFrame(P, side).L * 0.012);
  for (const q of c) { dst.beginPath(); dst.arc(q.x, q.y, r, 0, Math.PI * 2); dst.fill(); }
  dst.restore();
}

// 両眉をまとめて描く。src と dst が同じでもよい(はみ出しの色は絵の上に直接混ぜる)
export function drawGuides(src, dst, P, shape, adj, opt = {}) {
  const stats = {};
  for (const side of ['R', 'L']) {
    const ol = browOutline(P, side, shape, adj, 28, opt.prof ? opt.prof[side] : null);
    const pr = opt.prof && opt.prof[side];
    const span = SHAPE_FIX.on && pr && !pr.fromPoints ? { head: pr.head, tail: pr.tail } : null;
    if (opt.outside !== false) stats[side] = paintOutside(src, dst, P, side, ol, 1, pr && !pr.fromPoints ? pr.ratio : 0.78, !!(pr && pr.bangs), span);
    strokeGuide(dst, ol);
    if (opt.current) strokeCurrent(dst, P, side);
  }
  return stats;
}
