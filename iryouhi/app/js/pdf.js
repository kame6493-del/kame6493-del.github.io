// 写真つきの PDF。ページは canvas に描いて JPEG にし、それを A4 の PDF に並べる(字は端末のフォントで描くので、PDF に字の部品は要らない)。
import { CATS, yen } from './core.js';

const A4 = { w: 595.28, h: 841.89 }; // pt
const PX = { w: 1240, h: 1754 };     // 150dpi 相当

// JPEG の Uint8Array の配列から PDF を作る
export function buildPdf(jpegs) {
  const enc = new TextEncoder();
  const parts = []; let len = 0; const offs = [];
  const add = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = jpegs.length;
  // 1: catalog, 2: pages, then per page: page, content, image
  const kids = []; for (let i = 0; i < n; i++) kids.push(`${3 + i * 3} 0 R`);
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add(`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`));
  jpegs.forEach((j, i) => {
    const p = 3 + i * 3, c = p + 1, im = p + 2;
    const { w, h } = jpegSize(j);
    const content = `q ${A4.w.toFixed(2)} 0 0 ${A4.h.toFixed(2)} 0 0 cm /Im0 Do Q`;
    obj(p, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${c} 0 R >>`));
    obj(c, () => { add(`<< /Length ${content.length} >>\nstream\n`); add(content); add('\nendstream'); });
    obj(im, () => { add(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`); add(j); add('\nendstream'); });
  });
  const total = 3 + n * 3;
  const xref = len;
  add(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) add(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; }
  return out;
}

export function jpegSize(u) {
  let i = 2;
  while (i < u.length) {
    if (u[i] !== 0xFF) { i++; continue; }
    const m = u[i + 1];
    if (m >= 0xC0 && m <= 0xC3) return { h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8] };
    i += 2 + ((u[i + 2] << 8) | u[i + 3]);
  }
  throw new Error('jpeg');
}

const FONT = '"Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Meiryo",sans-serif';

function page() {
  const c = document.createElement('canvas'); c.width = PX.w; c.height = PX.h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#111';
  return { c, g };
}
async function toJpeg(c) { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85)); return new Uint8Array(await b.arrayBuffer()); }

// data: アプリのデータ。records: 書き出す年の記録。sum: core.summarize の結果。getPhoto: id → Blob
export async function makePdf({ year, people, records, sum, getPhoto }) {
  const pages = [];
  const nameOf = id => (people.find(p => p.id === id) || {}).name || '';
  // 1ページ目からは一覧
  const rows = [...records].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const perPage = 34;
  for (let start = 0; start === 0 || start < rows.length; start += perPage) {
    const { c, g } = page();
    let y = 90;
    g.font = `bold 40px ${FONT}`; g.fillText(`${year}年 医療費の一覧`, 80, y); y += 50;
    if (start === 0) {
      g.font = `26px ${FONT}`;
      g.fillText(`支払った医療費 ${yen(sum.paid)}円 / 補填される金額 ${yen(sum.hoten)}円 / 差し引き ${yen(sum.net)}円 / ${sum.count}件`, 80, y); y += 40;
      g.fillStyle = '#555'; g.font = `20px ${FONT}`;
      g.fillText('医療費控除の対象かどうかは、国税庁のページ(タックスアンサー No.1122 など)で確かめてください。', 80, y); y += 40; g.fillStyle = '#111';
    }
    const cols = [80, 230, 420, 820, 1000, 1160];
    g.font = `bold 22px ${FONT}`;
    ['日付', '受けた人', '病院・薬局など', '区分', '金額'].forEach((t, i) => g.fillText(t, cols[i], y));
    y += 12; g.fillRect(80, y, 1080, 2); y += 36;
    g.font = `22px ${FONT}`;
    for (const r of rows.slice(start, start + perPage)) {
      const cats = CATS.filter(x => r.cats && r.cats[x.key]).map(x => x.label.replace('・治療', '').replace('サービス', '')).join('・');
      g.fillText(r.date || '', cols[0], y);
      g.fillText(clip(g, nameOf(r.personId), 180), cols[1], y);
      g.fillText(clip(g, r.payee || '', 390), cols[2], y);
      g.fillText(clip(g, cats, 170), cols[3], y);
      g.textAlign = 'right'; g.fillText(yen(r.amount) + '円', cols[5], y); g.textAlign = 'left';
      y += 44;
    }
    g.fillStyle = '#777'; g.font = `18px ${FONT}`; g.fillText('医療費控除 領収書まとめ で作成', 80, PX.h - 50);
    pages.push(await toJpeg(c));
    if (rows.length === 0) break;
  }
  // 写真のページ(1ページに2枚)
  const withPhoto = rows.filter(r => r.photoId);
  for (let i = 0; i < withPhoto.length; i += 2) {
    const { c, g } = page();
    for (let k = 0; k < 2 && i + k < withPhoto.length; k++) {
      const r = withPhoto[i + k];
      const top = 60 + k * 845;
      g.fillStyle = '#111'; g.font = `bold 26px ${FONT}`;
      g.fillText(`${r.date || ''}  ${nameOf(r.personId)}  ${r.payee || ''}  ${yen(r.amount)}円`, 80, top + 30);
      const b = await getPhoto(r.photoId);
      if (b) {
        const bmp = await createImageBitmap(b);
        const bw = 1080, bh = 760, s = Math.min(bw / bmp.width, bh / bmp.height);
        const w = bmp.width * s, h = bmp.height * s;
        g.drawImage(bmp, 80 + (bw - w) / 2, top + 50 + (bh - h) / 2, w, h);
        g.strokeStyle = '#ccc'; g.strokeRect(80, top + 50, bw, bh);
      }
    }
    pages.push(await toJpeg(c));
  }
  return buildPdf(pages);
}
function clip(g, s, w) { if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
