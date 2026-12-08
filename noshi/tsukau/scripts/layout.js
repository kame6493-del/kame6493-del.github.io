// 見本を mm の座標の SVG で組む。見本の画面もなぞりモードも同じ SVG を使い、
// なぞりの時だけ 1mm = 物差し合わせの px で出す。
import { amountLine, addressForVertical } from './daiji.js';

export const FONT = "'Yuji Syuku', 'Yu Mincho', 'Hiragino Mincho ProN', serif";
const ROTATE = new Set(['ー', '〜', '…', '‥', '－', '—', '(', ')', '「', '」', '(', ')']);
const SMALL_KANA = new Set([...'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ']);

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// 縦1列を、上端 y0 から下端 y1 の間に、字の大きさ size で置く。
// 字が収まらない時は詰めるのでなく字を小さくする。spread=true なら列の長さいっぱいに散らす(表書き)。
export function column(text, { x, y0, y1, size, spread = false, color = 'currentColor' }) {
  // 空白は半字分のすきま(名字と名前の間)。続く空白は1つにまとめる
  const chars = [...String(text).replace(/[\s　]+/g, ' ').trim()];
  const n = chars.length;
  if (!n) return { svg: '', size };
  const units = chars.reduce((a, c) => a + (c === ' ' ? 0.5 : 1), 0);
  const len = y1 - y0;
  let s = Math.min(size, len / units);
  const pitch = spread && n > 1 ? (len - s) / (units - 1) : s;
  const used = spread ? len : s * units;
  let y = spread ? y0 : y0 + (len - used) / 2;
  let out = '';
  chars.forEach(c => {
    if (c === ' ') { y += pitch * 0.5; return; }
    const cy = y + s / 2;
    let tx = x, ty = cy;
    if (SMALL_KANA.has(c)) { tx += s * 0.12; ty -= s * 0.12; }
    const rot = ROTATE.has(c) ? ` transform="rotate(90 ${x.toFixed(2)} ${cy.toFixed(2)})"` : '';
    out += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" font-size="${s.toFixed(2)}" text-anchor="middle" dominant-baseline="central" fill="${color}"${rot}>${esc(c)}</text>`;
    y += pitch;
  });
  return { svg: out, size: s };
}

function frame(w, h, { guides = true } = {}) {
  if (!guides) return '';
  const k = Math.min(12, w / 6);
  const L = (x, y, dx, dy) => `<path d="M${x + dx * k} ${y} L${x} ${y} L${x} ${y + dy * k}" />`;
  return `<g class="guide" fill="none" stroke="#9aa3ad" stroke-width="0.4">`
    + `<rect x="0" y="0" width="${w}" height="${h}" stroke-dasharray="2 2" />`
    + L(0, 0, 1, 1) + L(w, 0, -1, 1) + L(0, h, 1, -1) + L(w, h, -1, -1) + `</g>`;
}

function wrap(w, h, body, opts = {}) {
  const ink = opts.ink === 'usuzumi' ? '#5d6066' : '#111';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm" font-family="${esc(FONT)}" style="color:${ink}">`
    + frame(w, h, opts) + body + `</svg>`;
}

// 名前の列を右から目上の順に並べる(3人まで)。4人以上は代表+外一同。
export function nameColumns(names) {
  const list = (names || []).map(s => String(s).trim()).filter(Boolean);
  if (list.length <= 3) return list;
  return [list[0], '外一同'];
}

// のし袋・ぽち袋の外包み: 上に表書き、水引の下に名前
export function outerSvg({ w, h, omote, names, ink, guides = true, company = '' }) {
  const cx = w / 2;
  const top = column(omote, { x: cx, y0: h * 0.10, y1: h * 0.42, size: w * 0.30, spread: [...omote].length >= 2 && [...omote].length <= 3 });
  const cols = nameColumns(names);
  const nameSize = Math.min(top.size * 0.85, w * 0.24);
  const gap = nameSize * 1.25;
  let body = top.svg;
  // 列の中心を右から左へ。1人なら真ん中。
  const xs = cols.map((_, i) => cx + ((cols.length - 1) / 2 - i) * gap);
  cols.forEach((nm, i) => {
    const r = column(nm, { x: xs[i], y0: h * 0.56, y1: h * 0.93, size: i === 0 ? nameSize : nameSize * 0.95 });
    body += r.svg;
  });
  if (company && cols.length === 1) {
    body += column(company, { x: xs[0] + nameSize * 1.05, y0: h * 0.56, y1: h * 0.80, size: nameSize * 0.55 }).svg;
  }
  // 水引の位置の目安(なぞる字ではないので点線で薄く)
  if (guides) body += `<line x1="0" x2="${w}" y1="${h * 0.49}" y2="${h * 0.49}" stroke="#c9ced4" stroke-width="0.4" stroke-dasharray="1 2" />`;
  return wrap(w, h, body, { ink, guides });
}

// 中袋の表: 真ん中に「金 参萬圓」
export function nakaFrontSvg({ w, h, amount, ink, guides = true, nari = false }) {
  const line = amountLine(amount, { nari });
  if (!line) return wrap(w, h, '', { ink, guides });
  const [kin, ...rest] = [...line];
  const size = w * 0.26;
  const a = column(kin, { x: w / 2, y0: h * 0.16, y1: h * 0.16 + size, size });
  const b = column(rest.join(''), { x: w / 2, y0: h * 0.16 + size * 1.5, y1: h * 0.86, size });
  return wrap(w, h, a.svg + b.svg, { ink, guides });
}

// 中袋の裏: 左下に郵便番号・住所・名前
export function nakaBackSvg({ w, h, postal = '', address = '', name = '', ink, guides = true, addrStyle = 'bar' }) {
  const size = Math.min(w * 0.11, 9);
  const addr = addressForVertical(address, addrStyle);
  const xAddr = w * 0.38, xName = w * 0.22;
  let body = '';
  if (postal) body += `<text x="${w * 0.06}" y="${h * 0.50}" font-size="${size * 0.7}" fill="currentColor">〒${esc(postal.slice(0, 3))}-${esc(postal.slice(3))}</text>`;
  body += column(addr, { x: xAddr, y0: h * 0.54, y1: h * 0.95, size }).svg;
  body += column(name, { x: xName, y0: h * 0.62, y1: h * 0.95, size: size * 1.1 }).svg;
  return wrap(w, h, body, { ink, guides });
}

// 長形の封筒の表: 右に住所、真ん中に宛名、左下に朱書き(郵便番号の枠は封筒に刷ってある前提で書かない)
export function envelopeFrontSvg({ w, h, address = '', to = '', honorific = '様', note = '', guides = true, addrStyle = 'bar' }) {
  const addr = addressForVertical(address, addrStyle);
  const big = Math.min(w * 0.14, 16);
  let body = column(addr, { x: w * 0.80, y0: h * 0.16, y1: h * 0.70, size: big * 0.62 }).svg;
  body += column(to + (honorific ? ' ' + honorific : ''), { x: w / 2, y0: h * 0.20, y1: h * 0.88, size: big }).svg;
  if (note) {
    const r = column(note, { x: w * 0.18, y0: h * 0.66, y1: h * 0.94, size: big * 0.55, color: '#c0392b' });
    const n = [...note].length;
    const bw = r.size * 1.5, bh = r.size * n + r.size * 0.6;
    const y0 = h * 0.66 + ((h * 0.28) - r.size * n) / 2 - r.size * 0.3;
    body += r.svg + `<rect x="${(w * 0.18 - bw / 2).toFixed(2)}" y="${y0.toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" fill="none" stroke="#c0392b" stroke-width="0.5" />`;
  }
  return wrap(w, h, body, { ink: 'koi', guides });
}
