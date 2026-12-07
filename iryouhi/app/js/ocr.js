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
