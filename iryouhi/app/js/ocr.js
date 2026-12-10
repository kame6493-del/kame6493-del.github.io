// 領収書の文字を端末の中で読む(tesseract.js)。部品と日本語の学習データはアプリに同梱し、外から読まない。
let workerP = null;

function base() { return new URL('../vendor/tesseract/', import.meta.url).href; }

async function loadScript(src) {
  if (window.Tesseract) return;
  await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
}

export async function getWorker(onProgress) {
  if (!workerP) {
    workerP = (async () => {
      await loadScript(base() + 'tesseract.min.js');
      const w = await window.Tesseract.createWorker('jpn', 1, {
        workerPath: base() + 'worker.min.js',
        corePath: base(),
        langPath: base().replace(/\/$/, ''),
        gzip:false,
        cacheMethod: 'none',
        workerBlobURL: false,
        logger: m => { try { onProgress && onProgress(m); } catch (e) { /* なし */ } },
      });
      await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '0' });
      return w;
    })().catch(e => { workerP = null; throw e; });
  }
  return workerP;
}

// 画像(Blob か canvas)を、読みやすいように灰色にして大きさをそろえてから読む
export async function prepare(blob, maxSide = 1600) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; const v = Math.max(0, Math.min(255, (y - 128) * 1.4 + 140)); d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(im, 0, 0);
  return c;
}

export async function readText(blob, onProgress) {
  const w = await getWorker(onProgress);
  const c = await prepare(blob);
  const r = await w.recognize(c);
  return (r && r.data && r.data.text) || '';
}

// 縦に長い画像(スクロールして撮った画面)を、文字の無い行で区切って上から順に読む。
// 1.1.1 までは長い辺を1600pxに縮めていたので、画面3枚分の画像では字が潰れて1件も読めなかった(12/10 に確かめた)。
// 区切りの行は、狙った高さの前後で「明るさのばらつきが一番小さい行」(=字の無い行)を選ぶ。字を切らないため重ねは作らない。
export function cutRows(gray, width, height, maxH) {
  const cuts = [0];
  let y0 = 0;
  while (height - y0 > maxH) {
    const want = y0 + maxH, lo = Math.max(y0 + Math.round(maxH * 0.6), 1);
    let best = want, bestV = Infinity;
    for (let y = want; y >= lo; y--) {
      let s = 0, s2 = 0;
      for (let x = 0; x < width; x += 2) { const v = gray[y * width + x]; s += v; s2 += v * v; }
      const n = Math.ceil(width / 2), v = s2 / n - (s / n) * (s / n);
      if (v < bestV - 0.5) { bestV = v; best = y; }
      if (v < 4) break; // ほぼ無地の行が見つかった
    }
    cuts.push(best); y0 = best;
  }
  cuts.push(height);
  return cuts;
}

export async function readTextLong(blob, onProgress) {
  const bmp = await createImageBitmap(blob);
  const W = Math.min(bmp.width, 1200), k = W / bmp.width, H = Math.round(bmp.height * k);
  const maxH = Math.max(900, Math.round(W * 1.5));
  if (H <= maxH * 1.15) return readText(blob, onProgress);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, gray = new Uint8Array(W * H);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0;
  const cuts = cutRows(gray, W, H, maxH), out = [];
  for (let t = 0; t + 1 < cuts.length; t++) {
    const h = cuts[t + 1] - cuts[t]; if (h < 8) continue;
    const p = document.createElement('canvas'); p.width = W; p.height = h;
    p.getContext('2d').drawImage(c, 0, cuts[t], W, h, 0, 0, W, h);
    const piece = await new Promise(ok => p.toBlob(ok, 'image/png'));
    out.push(await readText(piece, onProgress));
    try { onProgress && onProgress({ status: 'piece', done: t + 1, total: cuts.length - 1 }); } catch (e) { /* なし */ }
  }
  return out.join('\n');
}
