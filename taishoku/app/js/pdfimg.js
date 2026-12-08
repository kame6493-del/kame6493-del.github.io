// JPEG の画像を1ページずつ貼った PDF を作る(フォント不要・端末の中だけ)。
// pages: [{ jpeg: Uint8Array, px: {w,h}, mm: {w,h} }]

const enc = new TextEncoder();

export function jpegPdf(pages) {
  const chunks = [];
  let len = 0;
  const offsets = [];
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(n + ' 0 obj\n'); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const N = pages.length;
  // 1 catalog, 2 pages, then per page: page, contents, image
  const kids = pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + N + ' >>');
  pages.forEach((p, i) => {
    const pn = 3 + i * 3, cn = pn + 1, im = pn + 2;
    const W = (p.mm.w / 25.4 * 72).toFixed(2), H = (p.mm.h / 25.4 * 72).toFixed(2);
    obj(pn, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + cn + ' 0 R >>');
    const cs = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
    obj(cn, ['<< /Length ' + cs.length + ' >>\nstream\n', cs, '\nendstream']);
    obj(im, ['<< /Type /XObject /Subtype /Image /Width ' + p.px.w + ' /Height ' + p.px.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n', p.jpeg, '\nendstream']);
  });
  const xref = len;
  const total = 3 + N * 3;
  let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (let n = 1; n < total; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

// canvas → JPEG の Uint8Array
export async function canvasJpeg(canvas, q = 0.92) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
  return new Uint8Array(await blob.arrayBuffer());
}
