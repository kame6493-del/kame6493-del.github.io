// 決算報告書・出納帳・支払証明書の PDF。ページは canvas に描いて JPEG にし、A4 の PDF に並べる(字は端末のフォントで描く)。
// 様式は任意団体の一般的な例(収入の部・支出の部・予算額・決算額・差額・備考、会計の報告と監査の署名欄)。
import { reportRows, ledger, period, fyLabel, dateLabel, yen, yenSigned, toInt } from './core.js';

const A4 = { w: 595.28, h: 841.89 }; // pt
const PX = { w: 1654, h: 2339 };     // 200dpi 相当
const M = 130;                       // 左右の余白
const FONT = '"Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Meiryo",sans-serif';
const INK = '#111', LINE = '#333', HEAD = '#E9EDF4', SUB = '#555';

export function buildPdf(jpegs) {
  const enc = new TextEncoder();
  const parts = []; let len = 0; const offs = [];
  const add = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = jpegs.length;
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

function page() {
  const c = document.createElement('canvas'); c.width = PX.w; c.height = PX.h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = INK; g.textBaseline = 'middle';
  return { c, g };
}
async function toJpeg(c) { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92)); return new Uint8Array(await b.arrayBuffer()); }
const font = (g, px, bold = false) => { g.font = `${bold ? 'bold ' : ''}${px}px ${FONT}`; };
function clip(g, s, w) { s = String(s || ''); if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
// 枠の中に収まるように字を小さくし、それでも長ければ2行にする
function fitText(g, s, x, y, w, h, px = 26, align = 'left') {
  s = String(s || ''); if (!s) return;
  for (let p = px; p >= 20; p -= 2) { font(g, p); if (g.measureText(s).width <= w) { g.textAlign = align; g.fillText(s, align === 'right' ? x + w : align === 'center' ? x + w / 2 : x, y + h / 2); g.textAlign = 'left'; return; } }
  font(g, 20);
  let a = ''; let i = 0; while (i < s.length && g.measureText(a + s[i]).width <= w) a += s[i++];
  const b = clip(g, s.slice(i), w);
  g.textAlign = align; const X = align === 'right' ? x + w : align === 'center' ? x + w / 2 : x;
  g.fillText(a, X, y + h / 2 - 13); g.fillText(b, X, y + h / 2 + 13); g.textAlign = 'left';
}
function hline(g, x1, x2, y, w = 1.5) { g.fillStyle = LINE; g.fillRect(x1, y - w / 2, x2 - x1, w); g.fillStyle = INK; }
function vline(g, x, y1, y2, w = 1.5) { g.fillStyle = LINE; g.fillRect(x - w / 2, y1, w, y2 - y1); g.fillStyle = INK; }
function center(g, s, y, px, bold = false) { font(g, px, bold); g.textAlign = 'center'; g.fillText(s, PX.w / 2, y); g.textAlign = 'left'; }
function hanko(g, x, y) { g.strokeStyle = '#777'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.stroke(); font(g, 22); g.fillStyle = '#777'; g.textAlign = 'center'; g.fillText('印', x, y); g.textAlign = 'left'; g.fillStyle = INK; }
function footer(g, text, pageNo, pages) {
  font(g, 20); g.fillStyle = '#888';
  if (text) g.fillText(text, M, PX.h - 70);
  if (pages > 1) { g.textAlign = 'right'; g.fillText(`${pageNo} / ${pages}`, PX.w - M, PX.h - 70); g.textAlign = 'left'; }
  g.fillStyle = INK;
}

// 収入の部・支出の部の表
const COLS = [['科目', 330], ['予算額', 230], ['決算額', 230], ['差額', 210], ['備考', 394]];
function table(g, top, title, rows, tot, rowH) {
  font(g, 34, true); g.fillText(title, M, top + 24);
  font(g, 22); g.textAlign = 'right'; g.fillText('(単位:円)', PX.w - M, top + 30); g.textAlign = 'left';
  let y = top + 52;
  const W = PX.w - 2 * M;
  const xs = [M]; for (const [, w] of COLS) xs.push(xs[xs.length - 1] + w);
  // 見出し
  g.fillStyle = HEAD; g.fillRect(M, y, W, rowH); g.fillStyle = INK;
  font(g, 26, true); COLS.forEach(([t], i) => { g.textAlign = 'center'; g.fillText(t, xs[i] + COLS[i][1] / 2, y + rowH / 2); });
  g.textAlign = 'left';
  const y0 = y; y += rowH; hline(g, M, M + W, y);
  const cell = (r, bold) => {
    font(g, 26, bold);
    fitText(g, r.name, xs[0] + 16, y, COLS[0][1] - 28, rowH, 26);
    font(g, 26, bold);
    g.textAlign = 'right';
    g.fillText(yen(r.budget), xs[2] - 16, y + rowH / 2);
    g.fillText(yen(r.actual), xs[3] - 16, y + rowH / 2);
    g.fillText(yenSigned(r.diff), xs[4] - 16, y + rowH / 2);
    g.textAlign = 'left';
    fitText(g, r.note, xs[4] + 14, y, COLS[4][1] - 26, rowH, 24);
  };
  for (const r of rows) { cell(r, false); y += rowH; hline(g, M, M + W, y, 1); }
  // 合計
  g.fillStyle = '#F4F6FA'; g.fillRect(M, y, W, rowH); g.fillStyle = INK;
  hline(g, M, M + W, y, 3);
  cell({ name: '合計', budget: tot.budget, actual: tot.actual, diff: tot.diff, note: '' }, true);
  font(g, 26, true); g.textAlign = 'center'; g.textAlign = 'left';
  y += rowH;
  // 外枠と縦線
  g.strokeStyle = LINE; g.lineWidth = 2.5; g.strokeRect(M, y0, W, y - y0);
  for (let i = 1; i < xs.length - 1; i++) vline(g, xs[i], y0, y);
  return y;
}

function reportPage(g, { org, year, era, appNote }) {
  const R = reportRows(year), P = period(year);
  const n = R.incomes.length + R.expenses.length + 4;
  // 行の高さ: 項目が多い時は詰める
  const avail = 1150; const rowH = Math.max(34, Math.min(66, Math.floor(avail / n)));
  center(g, `${fyLabel(year, era)} ${org.name} 決算報告書`, 150, 52, true);
  center(g, `(${dateLabel(P.start, era)} 〜 ${dateLabel(P.end, era)})`, 215, 28);
  let y = table(g, 265, '収入の部', R.incomes, R.inT, rowH);
  y = table(g, y + 40, '支出の部', R.expenses, R.outT, rowH);
  // 収支
  y += 40;
  g.strokeStyle = LINE; g.lineWidth = 2.5; g.strokeRect(M, y, PX.w - 2 * M, 84);
  font(g, 30, true);
  g.textAlign = 'center';
  g.fillText(`収入合計 ${yen(R.inT.actual)}円 − 支出合計 ${yen(R.outT.actual)}円 = 次年度繰越金 ${yenSigned(R.nextCarry)}円`, PX.w / 2, y + 42);
  g.textAlign = 'left';
  y += 84 + 30;
  font(g, 20); g.fillStyle = SUB;
  g.fillText('差額は、収入は決算額 − 予算額、支出は予算額 − 決算額です。△は、収入では予算に届かなかった分、支出では予算を超えた分です。', M, y);
  g.fillStyle = INK;
  y += 60;
  // 会計の報告
  const s = year.sign || {};
  const dl = d => d ? dateLabel(d, era) : (era === 'wa' ? '令和　　年　　月　　日' : '　　　　年　　月　　日');
  font(g, 28); g.fillText('上記のとおり報告いたします。', M, y);
  y += 58;
  g.fillText(dl(s.reportDate), M + 40, y);
  const signLine = (label, name, yy) => {
    font(g, 28); g.textAlign = 'right'; g.fillText(label, PX.w - M - 500, yy); g.textAlign = 'left';
    font(g, 30); g.fillText(name || '', PX.w - M - 470, yy);
    hline(g, PX.w - M - 480, PX.w - M - 80, yy + 26, 1.5); hanko(g, PX.w - M - 40, yy);
  };
  signLine('会計', s.treasurer, y);
  y += 90;
  // 監査報告
  const boxTop = y;
  const bh = 300;
  g.strokeStyle = LINE; g.lineWidth = 2.5; g.strokeRect(M, boxTop, PX.w - 2 * M, bh);
  font(g, 32, true); g.fillText('監査報告', M + 30, boxTop + 46);
  font(g, 26);
  g.fillText(`${fyLabel(year, era)}の会計について、帳簿・通帳・領収書などを監査した結果、`, M + 30, boxTop + 100);
  g.fillText('適正に処理されていることを認めます。', M + 30, boxTop + 140);
  font(g, 28); g.fillText(dl(s.auditDate), M + 30, boxTop + 200);
  const au = Array.isArray(s.auditors) ? s.auditors : ['', ''];
  signLine('会計監査', au[0], boxTop + 200);
  signLine('会計監査', au[1], boxTop + 262);
  return appNote;
}

function ledgerPages(year, org, era) {
  const rows = ledger(year);
  const all = [{ date: period(year).start, itemName: '前年度繰越金', memo: '', receiptNo: '', side: 'carry', amount: toInt(year.carryIn), balance: toInt(year.carryIn) }, ...rows];
  const per = 36; const out = [];
  for (let i = 0; i < all.length; i += per) out.push(all.slice(i, i + per));
  return out.length ? out : [[]];
}
const LCOLS = [['日付', 160], ['項目', 220], ['摘要', 404], ['領収書', 120], ['収入', 170], ['支出', 170], ['残高', 150]];
function ledgerPage(g, { org, year, era, rows, pageNo, pages, totalsRow }) {
  center(g, `${fyLabel(year, era)} ${org.name} 現金出納帳`, 130, 44, true);
  font(g, 22); g.textAlign = 'right'; g.fillText('(単位:円)', PX.w - M, 200); g.textAlign = 'left';
  const rowH = 52; let y = 220; const W = PX.w - 2 * M;
  const xs = [M]; for (const [, w] of LCOLS) xs.push(xs[xs.length - 1] + w);
  g.fillStyle = HEAD; g.fillRect(M, y, W, rowH); g.fillStyle = INK;
  font(g, 24, true); LCOLS.forEach(([t], i) => { g.textAlign = 'center'; g.fillText(t, xs[i] + LCOLS[i][1] / 2, y + rowH / 2); }); g.textAlign = 'left';
  const y0 = y; y += rowH; hline(g, M, M + W, y);
  const md = d => { const [, m, dd] = String(d || '').split('-').map(Number); return m ? `${m}/${dd}` : ''; };
  for (const r of rows) {
    font(g, 23);
    g.textAlign = 'center'; g.fillText(md(r.date), xs[0] + LCOLS[0][1] / 2, y + rowH / 2); g.textAlign = 'left';
    fitText(g, r.itemName, xs[1] + 10, y, LCOLS[1][1] - 18, rowH, 23);
    fitText(g, r.memo + (r.noReceipt ? '(支払証明)' : ''), xs[2] + 10, y, LCOLS[2][1] - 18, rowH, 23);
    font(g, 23); g.textAlign = 'center'; g.fillText(r.side === 'out' ? String(r.receiptNo || '') : '', xs[3] + LCOLS[3][1] / 2, y + rowH / 2);
    g.textAlign = 'right';
    if (r.side === 'in' || r.side === 'carry') g.fillText(yen(r.amount), xs[5] - 10, y + rowH / 2);
    if (r.side === 'out') g.fillText(yen(r.amount), xs[6] - 10, y + rowH / 2);
    g.fillText(yenSigned(r.balance), xs[7] - 10, y + rowH / 2);
    g.textAlign = 'left';
    y += rowH; hline(g, M, M + W, y, 1);
  }
  if (totalsRow) {
    g.fillStyle = '#F4F6FA'; g.fillRect(M, y, W, rowH); g.fillStyle = INK; hline(g, M, M + W, y, 3);
    font(g, 24, true); g.fillText('合計', xs[1] + 10, y + rowH / 2);
    g.textAlign = 'right';
    g.fillText(yen(totalsRow.in), xs[5] - 10, y + rowH / 2); g.fillText(yen(totalsRow.out), xs[6] - 10, y + rowH / 2); g.fillText(yenSigned(totalsRow.balance), xs[7] - 10, y + rowH / 2);
    g.textAlign = 'left'; y += rowH;
  }
  g.strokeStyle = LINE; g.lineWidth = 2.5; g.strokeRect(M, y0, W, y - y0);
  for (let i = 1; i < xs.length - 1; i++) vline(g, xs[i], y0, y);
}

// 決算報告書(1ページ目)+ 現金出納帳(2ページ目から)
export async function makeReportPdf({ org, year, era = 'wa', withLedger = true, appNote = 'はじめての会計係 で作成' }) {
  const pages = [];
  const lp = withLedger ? ledgerPages(year, org, era) : [];
  const count = 1 + lp.length;
  { const { c, g } = page(); reportPage(g, { org, year, era }); footer(g, appNote, 1, count); pages.push(await toJpeg(c)); }
  if (withLedger) {
    const all = ledger(year);
    const tin = toInt(year.carryIn) + all.filter(e => e.side === 'in').reduce((a, e) => a + toInt(e.amount), 0);
    const tout = all.filter(e => e.side === 'out').reduce((a, e) => a + toInt(e.amount), 0);
    for (let i = 0; i < lp.length; i++) {
      const { c, g } = page();
      ledgerPage(g, { org, year, era, rows: lp[i], pageNo: i + 2, pages: count, totalsRow: i === lp.length - 1 ? { in: tin, out: tout, balance: tin - tout } : null });
      footer(g, appNote, i + 2, count); pages.push(await toJpeg(c));
    }
  }
  return buildPdf(pages);
}

// 支払証明書(1ページに2枚)。領収書が無い支払いの分だけ
export async function makeProofPdf({ org, year, era = 'wa', appNote = 'はじめての会計係 で作成' }) {
  const names = Object.fromEntries(year.budget.map(b => [b.id, b.name]));
  const list = ledger(year).filter(e => e.side === 'out' && e.noReceipt);
  const pages = [];
  for (let i = 0; i < list.length; i += 2) {
    const { c, g } = page();
    for (let k = 0; k < 2 && i + k < list.length; k++) {
      const e = list[i + k], pr = e.proof || {};
      const top = 110 + k * 1110, H = 1000, L = M, W = PX.w - 2 * M;
      g.strokeStyle = LINE; g.lineWidth = 2.5; g.strokeRect(L, top, W, H);
      center(g, '支 払 証 明 書', top + 90, 48, true);
      font(g, 26); g.textAlign = 'right'; g.fillText(`${org.name}`, L + W - 40, top + 160); g.textAlign = 'left';
      const rows = [['支払日', dateLabel(e.date, era)], ['金額', `${yen(e.amount)} 円`], ['支払先', pr.payee || ''], ['内容', e.memo || ''], ['項目', names[e.itemId] || ''], ['領収書が無い理由', [pr.reason, pr.reasonNote].filter(Boolean).join(' ')], ['番号', String(e.receiptNo || '')]];
      let y = top + 210; const lh = 78, lw = 300;
      for (const [a, b] of rows) {
        font(g, 28, true); g.fillText(a, L + 50, y + lh / 2);
        fitText(g, b, L + 50 + lw, y, W - lw - 100, lh, a === '金額' ? 34 : 28);
        hline(g, L + 50 + lw - 10, L + W - 50, y + lh, 1);
        y += lh;
      }
      y += 50;
      font(g, 26); g.fillText('上記のとおり支払ったことを証明します。', L + 50, y);
      y += 70;
      font(g, 26); g.fillText(era === 'wa' ? '令和　　年　　月　　日' : '　　　　年　　月　　日', L + 50, y);
      const sl = (label, yy) => { font(g, 26); g.textAlign = 'right'; g.fillText(label, L + W - 470, yy); g.textAlign = 'left'; hline(g, L + W - 450, L + W - 110, yy + 24, 1.5); hanko(g, L + W - 70, yy); };
      sl('支払った人', y); y += 80; sl('確かめた人(会長など)', y);
    }
    footer(g, appNote, 0, 0);
    pages.push(await toJpeg(c));
  }
  return list.length ? buildPdf(pages) : null;
}
