// 眉の点と、眉の型の置き方。座標はすべて「カメラの絵」の px(左右反転する前)。
// MediaPipe Face Landmarker(478点)の番号。R = 本人の右眉(反転前の絵では左側)、L = 本人の左眉。
export const BROW = {
  R: { upper: [70, 63, 105, 66, 107], lower: [46, 53, 52, 65, 55], eyeIn: 133, eyeOut: 33, nose: 129 },
  L: { upper: [300, 293, 334, 296, 336], lower: [276, 283, 282, 295, 285], eyeIn: 362, eyeOut: 263, nose: 358 },
};
// 揺れ止めと試験で使う点(眉20点+目尻・目頭・小鼻・鼻すじ・顔の外周)
export const USED = [...new Set([
  ...BROW.R.upper, ...BROW.R.lower, ...BROW.L.upper, ...BROW.L.lower,
  33, 133, 362, 263, 129, 358, 1, 4, 6, 168, 10, 152, 234, 454,
])];

// 12/7 夜の型の置き方の直し(眉尻・眉頭を、眉の先の影・こめかみの髪・眉間の影まで伸ばさない/正面に近い時に測る/
// はみ出しの色は測った眉の長さの中だけ)。URL に ?noshapefix=1 を付けると直す前の作りに戻る(notes/shapefix_1207.md)
export const SHAPE_FIX = { on: !(typeof location !== 'undefined' && /[?&]noshapefix=1(&|$)/.test(location.search || '')) };
export const setShapeFix = v => { SHAPE_FIX.on = !!v; };

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = a => Math.hypot(a.x, a.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// 眉の幅(眉頭の上下の中点〜眉尻の上下の中点)
export function browWidth(P, side) {
  const s = BROW[side];
  return len(sub(mid(P[s.upper[0]], P[s.lower[0]]), mid(P[s.upper[4]], P[s.lower[4]])));
}
// 顔の大きさの目安(両目尻の間)。揺れ止めの速さの単位に使う
export const faceScale = P => len(sub(P[33], P[263]));

// 眉の型。x = 眉頭0 → 眉尻1、y = 上向き(眉の長さを1とした単位)。
// lift = 眉山での下の線の上がり、tail = 眉尻での下の線の高さ、th = 太さ(眉頭・眉山・眉尻)、round = 1 なら丸い山・0 なら角のある山
export const SHAPES = [
  { id: 'natural', name: 'ナチュラル', lift: 0.075, tail: 0.0, th: [0.19, 0.15, 0.05], round: 1 },
  { id: 'straight', name: 'ストレート', lift: 0.03, tail: 0.0, th: [0.18, 0.15, 0.06], round: 1 },
  { id: 'parallel', name: '平行', lift: 0.01, tail: -0.03, th: [0.20, 0.17, 0.07], round: 1 },
  { id: 'arch', name: 'アーチ', lift: 0.11, tail: -0.02, th: [0.17, 0.13, 0.045], round: 1 },
  { id: 'mens', name: 'メンズ太め', lift: 0.06, tail: 0.0, th: [0.25, 0.21, 0.09], round: 0 },
  { id: 'kaku', name: '角山', lift: 0.10, tail: -0.01, th: [0.18, 0.14, 0.05], round: 0 },
];
export const DEFAULT_ADJ = { thick: 1.0, peak: 0.66, length: 1.0, height: 0 };

const ease = (u, round) => round ? 0.5 - 0.5 * Math.cos(Math.PI * u) : u;
const round = s => s.round === 1;
// 型そのものの下の線の高さと太さ(型の長さ=1 の単位、x = 0 眉頭 → 1 眉尻)
export function shapeEdge(shape, peak, x) {
  let lo, th;
  if (x <= peak) { const u = Math.max(0, x) / peak; lo = shape.lift * (round(shape) ? Math.sin(u * Math.PI / 2) : u); th = shape.th[0] + (shape.th[1] - shape.th[0]) * u; }
  else { const u = Math.min(1, (x - peak) / (1 - peak)); lo = shape.lift + (shape.tail - shape.lift) * ease(u, shape.round); th = shape.th[1] + (shape.th[2] - shape.th[1]) * Math.pow(u, 0.8); }
  return { lo, th };
}
const medianOf = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };

// 片側の眉の向き・眉頭・長さ。
// 向き = 目頭→目尻、眉頭 = いまの眉頭(下寄り)、長さ = いまの眉頭〜眉尻(Lc)。
// 小鼻と目尻を結ぶ線の先(よく言われる眉尻の目安)も Lg として返す(画面に小さな印で出す)。
export function browFrame(P, side) {
  const s = BROW[side];
  const ein = P[s.eyeIn], eout = P[s.eyeOut];
  let u = sub(eout, ein); u = mul(u, 1 / len(u));
  let v = { x: u.y, y: -u.x };
  if (dot(v, sub(P[s.upper[2]], P[s.eyeIn])) < 0) v = mul(v, -1);
  const head = add(mul(P[s.lower[4]], 0.8), mul(P[s.upper[4]], 0.2));
  const tail = mid(P[s.upper[0]], P[s.lower[0]]);
  const Lc = Math.max(1, dot(sub(tail, head), u));
  const n = P[s.nose], d = sub(eout, n);
  const det = u.x * (-d.y) - u.y * (-d.x);
  let Lg = NaN;
  if (Math.abs(det) > 1e-6) { const r = sub(n, head); Lg = (r.x * (-d.y) - r.y * (-d.x)) / det; }
  if (!(Lg > Lc * 0.6 && Lg < Lc * 1.6)) Lg = NaN; // 横を向きすぎ等で外れたら出さない
  return { head, u, v, L: Lc * 1.03, Lc, Lg };
}

// 型の置き方を決める。単位はすべて Lc(顔の点で測った眉頭〜眉尻の長さ)。
// prof(browfit.js で絵から測った眉の広がり)があればそれに、無ければ顔の点に合わせる。
// 返り値: head = 型の眉頭の位置、Lt = 型の長さ、off = 下の線の高さのずれ、thk = 太さの倍率
export function placeTemplate(P, side, shape, adj, f, prof) {
  const s = BROW[side];
  let head, Lt, cols;
  if (prof) {
    head = prof.head; Lt = prof.tail - prof.head;
    cols = [];
    for (let i = 0; i < prof.lo.length; i++) {
      const x = prof.x0 + i * prof.dx; const xn = (x - head) / Lt;
      if (xn < 0.08 || xn > 0.9 || !Number.isFinite(prof.lo[i])) continue;
      cols.push({ xn, lo: prof.lo[i], th: prof.hi[i] - prof.lo[i] });
    }
  } else {
    head = 0; Lt = f.L / f.Lc;
    const loc = p => { const r = sub(p, f.head); return { x: dot(r, f.u) / f.Lc, y: dot(r, f.v) / f.Lc }; };
    cols = s.lower.map((i, j) => { const a = loc(P[i]), b = loc(P[s.upper[j]]); return { xn: (a.x - head) / Lt, lo: a.y, th: b.y - a.y }; });
  }
  if (cols.length < 3) return null;
  // 高さと太さは、基準の型(ナチュラル)に対して合わせる。選んだ型との違い(太め・山の高さ)は、そのまま形に出す
  const ref = SHAPES[0];
  let off = medianOf(cols.map(c => c.lo - shapeEdge(ref, adj.peak, c.xn).lo * Lt)), slope = 0;
  // 12/7 夜: 眉の向き(眉頭→眉尻の下がり方)は人によって目の線と違う。絵で測った時は、下の線のずれを
  // 「ずれ + 傾き × 位置」で合わせ、型の眉尻が本人の眉尻の高さに来るようにする(型の山の形はそのまま)
  if (SHAPE_FIX.on && prof && !prof.fromPoints && cols.length >= 8) {
    const d = cols.map(c => ({ x: c.xn, y: c.lo - shapeEdge(ref, adj.peak, c.xn).lo * Lt }));
    const sl = []; for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) if (d[j].x - d[i].x > 0.2) sl.push((d[j].y - d[i].y) / (d[j].x - d[i].x));
    slope = Math.max(-0.15, Math.min(0.15, medianOf(sl) || 0));
    off = medianOf(d.map(c => c.y - slope * c.x));
  }
  const thk = Math.min(1.8, Math.max(0.5, medianOf(cols.map(c => c.th / (shapeEdge(ref, adj.peak, c.xn).th * Lt)))));
  return { head, Lt, off, thk, slope };
}

export function browOutline(P, side, shape, adj = DEFAULT_ADJ, steps = 24, prof = null) {
  const f = browFrame(P, side);
  const pl = placeTemplate(P, side, shape, adj, f, prof) || placeTemplate(P, side, shape, adj, f, null);
  const Lt = pl.Lt * adj.length;
  const toImg = (x, y) => add(f.head, add(mul(f.u, x * f.Lc), mul(f.v, y * f.Lc))); // x, y は Lc の単位
  const at = xn => { const e = shapeEdge(shape, adj.peak, xn); const lo = e.lo * Lt + pl.off + (pl.slope || 0) * xn + adj.height * pl.Lt; return { x: pl.head + xn * Lt, lo, hi: lo + e.th * Lt * pl.thk * adj.thick }; };
  const upper = [], lower = [];
  for (let i = 0; i <= steps; i++) { const e = at(i / steps); upper.push(toImg(e.x, e.hi)); lower.push(toImg(e.x, e.lo)); }
  // 眉頭は少し丸める
  const e0 = at(0); const r = (e0.hi - e0.lo) / 2;
  const headCap = [];
  for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6; headCap.push(toImg(e0.x - Math.sin(a) * r * 0.35, e0.lo + r + Math.cos(a) * r)); }
  // 眉尻の目安の印(小鼻と目尻を結ぶ線の先)
  const eT = at(1);
  const guideTail = Number.isFinite(f.Lg) ? toImg(f.Lg / f.Lc, (eT.lo + eT.hi) / 2) : null;
  return { poly: [...upper, ...lower.slice().reverse(), ...headCap.slice().reverse()], frame: f, L: Lt * f.Lc, upper, lower, place: pl, guideTail };
}

// いまの眉(点で囲った形)
export function browCurrentPoly(P, side) {
  const s = BROW[side];
  return [...s.upper.map(i => P[i]), ...s.lower.slice().reverse().map(i => P[i])];
}

export function pointInPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
