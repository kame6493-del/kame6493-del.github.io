// 退職届・退職願の縦書きの並べ方と描き方。端末の中だけ。
// 文面は一般的な書き方の見本。会社に決まった書式があればそちらを使う(画面で毎回出す)。
// 並べ方(layoutLetter)は純粋な関数でテストあり。描くのは canvas(端末の字)なのでフォントを同梱しない。

const KNUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

// 1〜99 を漢数字(十・二十一 など)
export function kanjiNum(n) {
  if (n < 10) return KNUM[n];
  const t = Math.floor(n / 10), o = n % 10;
  return (t === 1 ? '' : KNUM[t]) + '十' + (o ? KNUM[o] : '');
}

// 'YYYY-MM-DD' → 令和◯年◯月◯日(令和元年は「元年」)
export function wareki(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const r = y - 2018;
  return '令和' + (r === 1 ? '元' : kanjiNum(r)) + '年' + kanjiNum(m) + '月' + kanjiNum(d) + '日';
}

export function letterLines(kind, f) {
  const retire = wareki(f.retireDate);
  const title = kind === 'negai' ? '退職願' : '退職届';
  const body = kind === 'negai'
    ? 'このたび、一身上の都合により、勝手ながら、' + retire + 'をもって退職いたしたく、ここにお願い申し上げます。'
    : 'このたび、一身上の都合により、' + retire + 'をもって退職いたします。';
  return [
    { text: title, align: 'center', size: 1.4, spacing: 1.6 },
    { gap: 1 },
    { text: '私儀', align: 'bottom' },
    { text: body, indent: 1, wrap: true },
    { gap: 0.6 },
    { text: wareki(f.submitDate), indent: 2 },
    { text: f.dept || '', align: 'bottom', bottomPad: 0 },
    { text: f.name || '', align: 'bottom', seal: true },
    { gap: 1 },
    { text: f.company || '', indent: 1 },
    { text: (f.ceoTitle || '代表取締役社長') + '　' + (f.ceo || '') + '　' + (f.honorific || '殿'), indent: 2 },
  ];
}

// 縦書きで横に倒す字
const ROTATE = new Set(['ー', '―', '〜', '～', '…', '（', '）', '「', '」', '『', '』', '(', ')', '-', '−']);
// 行頭に来てはいけない字(前の行の下にぶら下げる)
const NO_HEAD = new Set(['、', '。', '）', '」', '』']);
// 字の右上に寄せる小さな字・句読点
const SHIFT = new Set(['、', '。']);
const SMALL = new Set(['っ', 'ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ッ', 'ャ', 'ュ', 'ョ']);

// 用紙(mm)
export const PAPER = { A4: { w: 210, h: 297 }, B5: { w: 182, h: 257 } };

/**
 * @returns {{w:number,h:number,glyphs:Array<{ch,x,y,size,rotate,shift,small}>, columns:Array<{x,top,bottom}>, seal?:{x,y,r}, overflow:boolean}}
 * x,y は字の中心(mm)。右から左へ並べる。
 */
export function layoutLetter(lines, opts = {}) {
  // 列の間を用紙の幅に合わせる: 一度並べて何列ぶんか数え、入る間に直す(広すぎず 18mm まで)
  const o = { paper: 'A4', char: 11, margin: { top: 28, bottom: 28, right: 26, left: 22 }, ...opts };
  const avail = PAPER[o.paper].w - o.margin.right - o.margin.left;
  // 字が大きくて列の間が詰まる(字の 1.4 倍未満)なら、字を 0.5mm ずつ小さくする
  for (let ch = o.char; ; ch -= 0.5) {
    const units = layoutAt(lines, { ...o, char: ch, pitch: 10 }).units;
    const pitch = opts.pitch || Math.min(18, avail / units);
    if (pitch >= ch * 1.4 || ch <= 7) return layoutAt(lines, { ...o, char: ch, pitch });
  }
}

function layoutAt(lines, { paper, char, pitch, margin }) {
  const P = PAPER[paper];
  const top = margin.top, bottom = P.h - margin.bottom;
  const perCol = Math.floor((bottom - top) / char);
  const glyphs = [], columns = [];
  let x = P.w - margin.right - pitch / 2;
  let seal;
  const newCol = () => { columns.push({ x, top, bottom }); const cx = x; x -= pitch; return cx; };

  for (const L of lines) {
    if (L.gap) { x -= pitch * L.gap; continue; }
    const size = char * (L.size || 1);
    const chars = [...L.text];
    if (L.align === 'center') {
      const step = size * (L.spacing || 1);
      const len = step * chars.length;
      const cx = newCol();
      let y = (top + bottom) / 2 - len / 2 + step / 2;
      for (const ch of chars) { glyphs.push(g(ch, cx, y, size)); y += step; }
      continue;
    }
    if (L.align === 'bottom') {
      const cx = newCol();
      const extra = L.seal ? 1.4 : 0; // 印の分あける
      let y = bottom - size * (chars.length + extra) + size / 2;
      for (const ch of chars) { glyphs.push(g(ch, cx, y, size)); y += size; }
      if (L.seal && chars.length) seal = { x: cx, y: bottom - size * 0.7, r: size * 0.55 };
      continue;
    }
    // 上から。長ければ折り返す(2行目からは字下げなし)
    let i = 0, first = true;
    while (i < chars.length || first) {
      const cx = newCol();
      const ind = first ? (L.indent || 0) : 0;
      let y = top + size * ind + size / 2;
      let n = perCol - ind;
      let k = 0;
      while (i < chars.length && (k < n || NO_HEAD.has(chars[i]))) {
        glyphs.push(g(chars[i], cx, y, size)); y += size; i++; k++;
      }
      first = false;
    }
  }
  const overflow = columns.some((c) => c.x - pitch / 2 < margin.left - 0.01);
  const units = (P.w - margin.right - x) / pitch - 0; // 使った列の数(あけた分も含む)
  return { w: P.w, h: P.h, glyphs, columns, seal, overflow, pitch, units };
}

function g(ch, x, y, size) {
  return { ch, x, y, size, rotate: ROTATE.has(ch), shift: SHIFT.has(ch), small: SMALL.has(ch) };
}

/**
 * canvas に描く
 * @param {'trace'|'clean'} mode trace = 薄い字となぞり用の枠 / clean = 黒い字(そのまま印刷)
 */
export function drawLetter(ctx, lay, { scale = 150 / 25.4, mode = 'trace', font = '"Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP",serif' } = {}) {
  const s = scale;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, lay.w * s, lay.h * s);
  if (mode === 'trace') {
    ctx.strokeStyle = '#c9dbf3';
    ctx.lineWidth = Math.max(1, 0.25 * s);
    for (const c of lay.columns) {
      ctx.strokeRect((c.x - lay.pitch * 0.42) * s, c.top * s, lay.pitch * 0.84 * s, (c.bottom - c.top) * s);
    }
  }
  ctx.fillStyle = mode === 'trace' ? '#aab8c9' : '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const gl of lay.glyphs) {
    const fs = gl.size * (gl.small ? 0.78 : 0.92) * s;
    ctx.font = fs + 'px ' + font;
    let x = gl.x * s, y = gl.y * s;
    if (gl.shift) { x += gl.size * 0.32 * s; y -= gl.size * 0.32 * s; }
    if (gl.small) { x += gl.size * 0.1 * s; y -= gl.size * 0.08 * s; }
    if (gl.rotate) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2); ctx.fillText(gl.ch, 0, 0); ctx.restore();
    } else ctx.fillText(gl.ch, x, y);
  }
  if (lay.seal) {
    ctx.strokeStyle = mode === 'trace' ? '#d9a3a3' : '#c0392b';
    ctx.lineWidth = Math.max(1, 0.35 * s);
    ctx.beginPath(); ctx.arc(lay.seal.x * s, lay.seal.y * s, lay.seal.r * s, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle; ctx.font = lay.seal.r * 0.9 * s + 'px ' + font;
    ctx.fillText('印', lay.seal.x * s, lay.seal.y * s);
  }
  ctx.restore();
}

// 封筒(長形4号 90×205mm を用紙の上に原寸で。表と裏を並べる)
export function layoutEnvelope(kind, f, { paper = 'A4' } = {}) {
  const P = PAPER[paper];
  const ew = 90, eh = 205, gapX = (P.w - ew * 2) / 3, y0 = (P.h - eh) / 2;
  const front = { x: gapX, y: y0, w: ew, h: eh, label: '表' };
  const back = { x: gapX * 2 + ew, y: y0, w: ew, h: eh, label: '裏' };
  const glyphs = [];
  const title = kind === 'negai' ? '退職願' : '退職届';
  const big = 16;
  [...title].forEach((ch, i) => glyphs.push(g(ch, front.x + ew / 2, y0 + 50 + i * big * 1.5, big)));
  const sm = 7;
  // 裏: 左下に所属と氏名(縦書き)
  const cols = [f.dept || '', f.name || ''];
  cols.forEach((t, ci) => {
    const cx = back.x + ew * 0.38 - ci * 10; // 裏は左寄りの下に所属・氏名
    const chars = [...t];
    let y = y0 + eh - 18 - sm * chars.length + sm / 2;
    for (const ch of chars) { glyphs.push(g(ch, cx, y, sm)); y += sm; }
  });
  return { w: P.w, h: P.h, envelopes: [front, back], glyphs, columns: [], pitch: 0 };
}

export function drawEnvelope(ctx, lay, opts = {}) {
  const s = opts.scale || 150 / 25.4;
  drawLetter(ctx, { ...lay, seal: null }, { ...opts, scale: s });
  ctx.save();
  ctx.strokeStyle = '#8fa6c2';
  ctx.setLineDash([3 * s, 2 * s]);
  ctx.lineWidth = Math.max(1, 0.3 * s);
  ctx.fillStyle = '#5b6f88';
  ctx.font = 4 * s + 'px sans-serif';
  ctx.textAlign = 'center';
  for (const e of lay.envelopes) {
    ctx.strokeRect(e.x * s, e.y * s, e.w * s, e.h * s);
    ctx.fillText(e.label + '(長形4号 原寸)', (e.x + e.w / 2) * s, (e.y - 5) * s);
  }
  ctx.restore();
}
