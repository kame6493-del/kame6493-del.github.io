// 顔の点だけだと、眉の毛の端(眉頭・眉尻・下の縁)より内側に点が来る(実写で確かめた)。
// そこで絵の暗い画素から「いまの眉の広がり」を測り、顔の点に付いた形(眉の長さを1とした単位)で覚える。
// 覚えた後は顔の点だけで動くので、ぶれは顔の点のぶれと同じに収まる。
import { browFrame, BROW, SHAPE_FIX } from './browshape.js';

const GX0 = -0.35, GX1 = 1.45, GDX = 0.02;   // 眉頭から眉尻の向きに見る範囲(長さ=1)
const GY0 = -0.35, GY1 = 0.55, GDY = 0.01;   // 上下に見る範囲
export const NX = Math.round((GX1 - GX0) / GDX) + 1;
const NY = Math.round((GY1 - GY0) / GDY) + 1;
export const colX = i => GX0 + i * GDX;

// 1こま分: 列ごとの眉の下の縁・上の縁(長さ=1 の単位、眉頭が原点)。無い列は NaN
export function measureProfile(src, P, side) {
  const f = browFrame(P, side); const Lc = f.Lc;
  const s = BROW[side];
  const W = src.canvas.width, H = src.canvas.height;
  // 見る範囲の外接の箱だけ読む
  const corners = [[GX0, GY0], [GX1, GY0], [GX0, GY1], [GX1, GY1]].map(([x, y]) => ({ x: f.head.x + (f.u.x * x + f.v.x * y) * Lc, y: f.head.y + (f.u.y * x + f.v.y * y) * Lc }));
  const x0 = Math.max(0, Math.floor(Math.min(...corners.map(c => c.x)))), x1 = Math.min(W - 1, Math.ceil(Math.max(...corners.map(c => c.x))));
  const y0 = Math.max(0, Math.floor(Math.min(...corners.map(c => c.y)))), y1 = Math.min(H - 1, Math.ceil(Math.max(...corners.map(c => c.y))));
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (bw < 8 || bh < 8) return null;
  const d = src.getImageData(x0, y0, bw, bh).data;
  const lumAt = (x, y) => {
    const ix = Math.round(x) - x0, iy = Math.round(y) - y0;
    if (ix < 0 || iy < 0 || ix >= bw || iy >= bh) return NaN;
    const j = (iy * bw + ix) * 4; return 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  };
  // 目の線(目頭・目尻の中点)の高さ。これより上、眉までの間の下 40% は見ない(まぶた・まつげ・眼鏡の縁)
  const em = { x: (P[s.eyeIn].x + P[s.eyeOut].x) / 2, y: (P[s.eyeIn].y + P[s.eyeOut].y) / 2 };
  const yEye = ((em.x - f.head.x) * f.v.x + (em.y - f.head.y) * f.v.y) / Lc;
  const yMin = yEye * 0.6;
  const g = new Float32Array(NX * NY);
  const all = [];
  for (let i = 0; i < NX; i++) for (let k = 0; k < NY; k++) {
    const x = colX(i), y = GY0 + k * GDY;
    const px = f.head.x + (f.u.x * x + f.v.x * y) * Lc, py = f.head.y + (f.u.y * x + f.v.y * y) * Lc;
    const l = lumAt(px, py); g[i * NY + k] = l; if (Number.isFinite(l) && y >= yMin) all.push(l);
  }
  if (all.length < 50) return null;
  all.sort((a, b) => a - b);
  const skin = all[Math.floor(all.length * 0.7)];
  if (skin < 28) return null; // 暗すぎて分からない
  // 顔の点の眉の中心線(列ごとの目安)
  const loc = p => ({ x: ((p.x - f.head.x) * f.u.x + (p.y - f.head.y) * f.u.y) / Lc, y: ((p.x - f.head.x) * f.v.x + (p.y - f.head.y) * f.v.y) / Lc });
  const mids = s.upper.map((iu, j) => { const a = loc(P[iu]), b = loc(P[s.lower[j]]); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }).sort((a, b) => a.x - b.x);
  const midY = x => { if (x <= mids[0].x) return mids[0].y; if (x >= mids[mids.length - 1].x) return mids[mids.length - 1].y; for (let j = 1; j < mids.length; j++) if (x <= mids[j].x) { const t = (x - mids[j - 1].x) / (mids[j].x - mids[j - 1].x); return mids[j - 1].y + (mids[j].y - mids[j - 1].y) * t; } return 0; };
  // 顔の点の上の線・下の線(列ごと)。測る範囲はこの帯の上下 0.08 まで(眼鏡の縁・前髪・影まで広げない)
  const lwP = s.lower.map(i => loc(P[i])).sort((a, b) => a.x - b.x), upP = s.upper.map(i => loc(P[i])).sort((a, b) => a.x - b.x);
  const interp = (pts, x) => { if (x <= pts[0].x) return pts[0].y; for (let j = 1; j < pts.length; j++) if (x <= pts[j].x) { const t = (x - pts[j - 1].x) / (pts[j].x - pts[j - 1].x); return pts[j - 1].y + (pts[j].y - pts[j - 1].y) * t; } return pts[pts.length - 1].y; };
  // 毛と肌の分け目: 眉の帯(中心線の上下 0.2)の明るさを2つに分ける(大津の方法)。肌の色・部屋の明るさに合わせて決まる
  const band = [];
  for (let i = 0; i < NX; i++) { const x = colX(i); if (x < -0.1 || x > 1.1) continue; const ym = midY(x);
    for (let k = 0; k < NY; k++) { const y = GY0 + k * GDY; if (y >= yMin && Math.abs(y - ym) < 0.2) { const l = g[i * NY + k]; if (Number.isFinite(l)) band.push(l); } } }
  const otsu = (() => { const h = new Float64Array(256); band.forEach(l => h[Math.min(255, l | 0)]++); const n = band.length; let sum = 0; for (let k = 0; k < 256; k++) sum += k * h[k];
    let sB = 0, wB = 0, best = 0, t = 0; for (let k = 0; k < 256; k++) { wB += h[k]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += k * h[k]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; t = k; } } return t; })();
  const th = Math.min(otsu, skin * 0.85);
  if (skin - th < 6) return null; // 毛と肌の差がほとんど無い(暗い・ぼけている)
  const lo = new Float32Array(NX).fill(NaN), hi = new Float32Array(NX).fill(NaN);
  const touchDn = new Uint8Array(NX), dn2L = new Float32Array(NX).fill(NaN), runL = new Float32Array(NX).fill(NaN), upL = new Float32Array(NX).fill(NaN), dnL = new Float32Array(NX).fill(NaN);
  let nCol = 0, nTouch = 0; // 測る範囲の下の端まで暗い列(眼鏡の縁・影に続いている)の数
  for (let i = 0; i < NX; i++) {
    const x = colX(i); const ym = midY(x);
    // 中心線に一番近い暗い画素から、上下へ続く暗い所(1つ分の切れ目は許す)
    let kc = -1, best = 1e9;
    for (let k = 0; k < NY; k++) {
      const y = GY0 + k * GDY; if (y < yMin || Math.abs(y - ym) > 0.14) continue;
      if (g[i * NY + k] < th && Math.abs(y - ym) < best) { best = Math.abs(y - ym); kc = k; }
    }
    if (kc < 0) continue;
    let a = kc, b = kc, gap = 0;
    const kLo = Math.max(0, Math.ceil((Math.max(yMin, interp(lwP, x) - 0.08) - GY0) / GDY)), kHi = Math.min(NY - 1, Math.floor((interp(upP, x) + 0.08 - GY0) / GDY));
    while (a > kLo + 1 && GY0 + (a - 1) * GDY >= yMin) { if (g[i * NY + a - 1] < th) { a--; gap = 0; } else if (gap < 1 && a > 1 && g[i * NY + a - 2] < th) { a -= 2; gap++; } else break; }
    gap = 0;
    while (b < kHi - 1) { if (g[i * NY + b + 1] < th) { b++; gap = 0; } else if (gap < 1 && b < NY - 2 && g[i * NY + b + 2] < th) { b += 2; gap++; } else break; }
    if (b - a + 1 < 3) continue; // 0.03 より細い列は毛1本程度なので眉の本体に数えない
    lo[i] = GY0 + a * GDY; hi[i] = GY0 + b * GDY;
    // 眉の端の見分け(12/7 夜)のために、暗い所・そのすぐ上(0.03〜0.10)・すぐ下(0.03〜0.10)の明るさを覚える
    { const mean = (k0, k1) => { let t = 0, n = 0; for (let k = Math.max(0, k0); k <= Math.min(NY - 1, k1); k++) { const l = g[i * NY + k]; if (Number.isFinite(l)) { t += l; n++; } } return n ? t / n : NaN; };
      runL[i] = mean(a, b); upL[i] = mean(b + 3, b + 10); dnL[i] = mean(a - 10, a - 3); touchDn[i] = a <= kLo + 1 ? 1 : 0; dn2L[i] = mean(a - 25, a - 15); }
    if (x >= 0.1 && x <= 0.9) { nCol++; if (a <= kLo + 1 && kLo > 0) nTouch++; }
  }
  // 眉の端の見分け(12/7 夜): 眉の毛なら、すぐ上に肌があって明るい。次の列は眉の本体に数えない(cut = 1)
  //  ・すぐ上も、上下の平均も、暗い所とほとんど同じ明るさ(眉尻の先の影・こめかみの影・眉間の影)
  //  ・暗い所が測る範囲の下の端までつながり、その下も暗い所より暗い(眉の下に肌が無い。こめかみの髪・目のくぼみの影)。
  //    さらに 0.15〜0.25 下も暗いこと(眼鏡の縁は細い線で、その下はレンズ越しの肌なので、ここには入らない)
  const cut = new Uint8Array(NX);
  for (let i = 0; i < NX; i++) { const r = runL[i]; if (!Number.isFinite(r)) continue; const u = upL[i], d = dnL[i];
    const m = Number.isFinite(u) && Number.isFinite(d) ? (u + d) / 2 : Number.isFinite(u) ? u : d;
    const flat = (!(u > 0) || r / u > EDGE_FIX.ratio) && (!(m > 0) || r / m > EDGE_FIX.ratio);
    const hair = touchDn[i] && Number.isFinite(d) && d < r * EDGE_FIX.below && !(dn2L[i] >= r * EDGE_FIX.below);
    if (flat || hair) cut[i] = 1; }
  // 前髪: 眉の上の帯(点の上の線の 0.10〜0.30 上)が暗い割合
  let nb = 0, db = 0;
  for (let i = 0; i < NX; i++) { const x = colX(i); if (x < 0.05 || x > 0.95) continue; const yu = interp(upP, x);
    for (let k = 0; k < NY; k++) { const y = GY0 + k * GDY; if (y < yu + 0.10 || y > yu + 0.30) continue; const l = g[i * NY + k]; if (!Number.isFinite(l)) continue; nb++; if (l < th) db++; } }
  return { lo, hi, cut, skin, ratio: th / skin, contrast: (skin - th) / skin, bangs: nb ? db / nb : 0, touch: nCol ? nTouch / nCol : 0 };
}

// 眉の端の見分けの値(12/7 夜)。眉尻側の 0.98 より先の列だけを見る(点の眉尻(1.0)より手前では切らない。点は毛の端より内側に並ぶため)。
// 眉頭側は見分けを使わない(実写で眉頭が眉間へ伸びすぎる例は無く、鼻すじの影で切りすぎた)。
// 値は front_f1・front_m1・front_f2・dark_1・glasses_2・selfie_1 の列ごとの明るさから決めた(notes/shapefix_1207.md)
export const EDGE_FIX = { ratio: 0.85, below: 0.9, headFrom: -9, tailFrom: 0.98, tailMax: 1.12 };
// 何こまか分の測りを、列ごとの中央の値でまとめる。眉頭・眉尻 = 本体の列が続く所の両端
export function mergeProfiles(list) {
  const ok = list.filter(Boolean); if (ok.length < 3) return null;
  const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
  const lo = new Float32Array(NX), hi = new Float32Array(NX);
  for (let i = 0; i < NX; i++) {
    const n = ok.filter(p => Number.isFinite(p.lo[i])).length;
    if (n < ok.length * 0.5) { lo[i] = hi[i] = NaN; continue; } // 半分以上のこまで眉があった列だけ
    lo[i] = med(ok.map(p => p.lo[i])); hi[i] = med(ok.map(p => p.hi[i]));
    // 眉の両端のあたりで、半分より多いこまで「眉の毛ではない」(cut)とした列は眉の本体に数えない(12/7 夜の直し)。
    // 直す前は、眉尻の先の影やこめかみの髪までつながって、眉尻が上限の 1.15 まで伸びていた(front_f1・dark_1 の左右とも)
    const x = colX(i);
    if (SHAPE_FIX.on && (x < EDGE_FIX.headFrom || x > EDGE_FIX.tailFrom) && ok.filter(p => p.cut && p.cut[i]).length * 2 > n) { lo[i] = hi[i] = NaN; }
  }
  // 眉頭(原点)のまわりから外へ、本体の列のつながりを探す(2列までの切れ目は許す)
  let i0 = Math.round((0 - GX0) / GDX);
  if (!Number.isFinite(lo[i0])) { let k = 0; while (k < 10 && !Number.isFinite(lo[i0 + k])) k++; i0 += k; if (!Number.isFinite(lo[i0])) return null; }
  let a = i0, b = i0;
  const fin = i => i >= 0 && i < NX && Number.isFinite(lo[i]);
  while (true) { if (fin(a - 1)) a--; else if (fin(a - 2)) a -= 2; else if (fin(a - 3)) a -= 3; else break; }
  while (true) { if (fin(b + 1)) b++; else if (fin(b + 2)) b += 2; else if (fin(b + 3)) b += 3; else break; }
  // 眉間・こめかみの方へ伸ばしすぎない(眉頭は点の眉頭から 0.08 まで、眉尻は 1.15 まで。実写で両端が髪・眉間の影に続いてしまう場面があった)
  const head = Math.max(-0.08, colX(a)), tail = Math.min(SHAPE_FIX.on ? EDGE_FIX.tailMax : 1.15, colX(b));
  const rs = ok.map(p => p.ratio).sort((x, y) => x - y);
  const mid = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  if (tail - head < 0.5) return null;
  return { lo, hi, head, tail, x0: GX0, dx: GDX, frames: ok.length, ratio: rs[Math.floor(rs.length / 2)], contrast: mid(ok.map(p => p.contrast)), bangs: mid(ok.map(p => p.bangs)), touch: mid(ok.map(p => p.touch)) };
}

// 絵で測れない時の代わり: 顔の点の眉の上下の線から作る広がり(1こま分で決めて覚える)
export function profileFromLandmarks(P, side) {
  const f = browFrame(P, side); const s = BROW[side]; const Lc = f.Lc;
  const loc = p => ({ x: ((p.x - f.head.x) * f.u.x + (p.y - f.head.y) * f.u.y) / Lc, y: ((p.x - f.head.x) * f.v.x + (p.y - f.head.y) * f.v.y) / Lc });
  const lw = s.lower.map(i => loc(P[i])).sort((a, b) => a.x - b.x), up = s.upper.map(i => loc(P[i])).sort((a, b) => a.x - b.x);
  const interp = (pts, x) => { if (x <= pts[0].x) return pts[0].y; for (let j = 1; j < pts.length; j++) if (x <= pts[j].x) { const t = (x - pts[j - 1].x) / (pts[j].x - pts[j - 1].x); return pts[j - 1].y + (pts[j].y - pts[j - 1].y) * t; } return pts[pts.length - 1].y; };
  const lo = new Float32Array(NX).fill(NaN), hi = new Float32Array(NX).fill(NaN);
  for (let i = 0; i < NX; i++) { const x = colX(i); if (x < 0 || x > 1) continue; lo[i] = interp(lw, x); hi[i] = interp(up, x); }
  return { lo, hi, head: 0, tail: 1.03, x0: GX0, dx: GDX, frames: 1, ratio: 0.78, fromPoints: true };
}

// 測った広がりと、点から作った広がりの差の目安(列 0.1〜0.9 の中央の値)
export function profileStats(pr) {
  const lo = [], th = [];
  for (let i = 0; i < pr.lo.length; i++) { const x = pr.x0 + i * pr.dx; if (x < 0.1 || x > 0.9 || !Number.isFinite(pr.lo[i])) continue; lo.push(pr.lo[i]); th.push(pr.hi[i] - pr.lo[i]); }
  const m = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
  return { lo: m(lo), th: m(th), cover: lo.length / Math.round(0.8 / pr.dx + 1), head: pr.head, tail: pr.tail };
}

// 点からの決まった補正(絵で測れない時に使う)。点の帯は毛より内側に並ぶので、下へ寄せて幅を広げ、少し長くする。
// 値は 12/7 の実写(測りがうまくいった場面)で、測った広がりと点の帯の差の中央の値から決めた(notes/measure.md)。
export const POINT_FIX = { lo: -0.05, hi: 0.0, head: -0.05, tail: 1.08 };
// 12/7 夜: 1.08 は、眉尻が影・髪まで伸びて上限 1.15 に張り付いていた測りから出た値だった。
// 目で読んだ実写の眉尻(tests/truth_1207.json、24 か所)の中央は 1.00〜1.03 なので、直した後は 1.02 にする
const POINT_TAIL_FIXED = 1.02;
export function correctedLandmarkProfile(P, side, why) {
  const pr = profileFromLandmarks(P, side);
  for (let i = 0; i < pr.lo.length; i++) if (Number.isFinite(pr.lo[i])) { pr.lo[i] += POINT_FIX.lo; pr.hi[i] += POINT_FIX.hi; }
  // 眉頭の先・眉尻の先は端の値をのばす
  const fin = [...pr.lo.keys()].filter(i => Number.isFinite(pr.lo[i]));
  const a = fin[0], b = fin[fin.length - 1];
  const pTail = SHAPE_FIX.on ? POINT_TAIL_FIXED : POINT_FIX.tail;
  for (let i = 0; i < pr.lo.length; i++) { const x = pr.x0 + i * pr.dx;
    if (x >= POINT_FIX.head && i < a) { pr.lo[i] = pr.lo[a]; pr.hi[i] = pr.hi[a]; }
    if (x <= pTail && i > b) { pr.lo[i] = pr.lo[b]; pr.hi[i] = pr.hi[b]; } }
  pr.head = POINT_FIX.head; pr.tail = pTail; pr.fromPoints = true; pr.why = why;
  return pr;
}

// 左右それぞれ測った物を見て、使えるか決める。使えない側は点からの補正に戻す。
// 外れの目安: 毛と肌の明るさの差が小さい(色の薄い眉)・眉の上が暗い(前髪)・眉の列が6割も取れない・左右で太さや高さが大きく違う
export const LIMITS = { contrast: 0.20, bangs: 0.45, cover: 0.6, thRatio: 1.7, loDiff: 0.08 };
export function decideProfiles(P, lists) {
  const out = {}; const st = {};
  for (const s of ['R', 'L']) {
    const m = mergeProfiles(lists[s]);
    let why = null;
    if (!m) why = 'none';
    else {
      st[s] = profileStats(m);
      if (m.contrast < LIMITS.contrast) why = 'light';
      else if (m.bangs > LIMITS.bangs) why = 'bangs';
      else if (st[s].cover < LIMITS.cover) why = 'cover';
      // 「下の端まで暗い」(touch)は眼鏡の縁を見分けるつもりで測ったが、うまくいった場面(front_m1 0.97 など)でも高く、見分けに使えなかった。記録だけ残す
    }
    out[s] = why ? null : m; out[s + 'why'] = why;
    // 前髪かどうかは、測りを使わない時も覚えておく(前髪の上に色を付けないため)
    out[s + 'bangs'] = m ? m.bangs > LIMITS.bangs : false;
  }
  // 左右の食い違い: 両方測れたのに太さが 1.7 倍以上・高さが 0.08 以上違う → 点の帯に近い方を残す
  if (out.R && out.L) {
    const r = st.R, l = st.L; const tr = Math.max(r.th, l.th) / Math.min(r.th, l.th);
    if (tr > LIMITS.thRatio || Math.abs(r.lo - l.lo) > LIMITS.loDiff) {
      const lm = { R: profileStats(profileFromLandmarks(P, 'R')), L: profileStats(profileFromLandmarks(P, 'L')) };
      const dev = s => Math.abs(st[s].th - lm[s].th) + Math.abs(st[s].lo - lm[s].lo);
      const bad = dev('R') > dev('L') ? 'R' : 'L';
      out[bad] = null; out[bad + 'why'] = 'pair';
    }
  }
  const res = {};
  for (const s of ['R', 'L']) {
    res[s] = out[s] || correctedLandmarkProfile(P, s, out[s + 'why']);
    res[s].bangs = out[s + 'bangs'];
  }
  return res;
}
