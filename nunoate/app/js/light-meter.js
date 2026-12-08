// 明かりの注意だけを出す。肌の色の判定はしない。
// 顔の枠のあたりを 32x24 に縮めて平均を見る。映像は保存しない(小さな canvas を毎回上書き)。
const W = 32, H = 24;
// 値は notes/light_limits.md(Pexels の写真と、昼の光の顔に色温度をかけた写しで測った)。実機で見直す
export const LIMITS = { dark: 70, warm: 1.58, cool: 1.10, uneven: 0.20 };

export function createLightMeter(video) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  return function measure() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    // 真ん中の顔のあたり(横 50%・縦 60%)
    const sw = vw * 0.5, sh = vh * 0.6, sx = (vw - sw) / 2, sy = vh * 0.12;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    let r = 0, g = 0, b = 0, yl = 0, yr = 0, nl = 0, nr = 0, n = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const Y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
        // 左右のむらは両の頬のあたりだけで比べる(髪・背景を入れると、むらのない顔でも差が出た)
        if (y >= 6 && y < 20) {
          if (x >= 8 && x < 14) { yl += Y; nl++; }
          else if (x >= 18 && x < 24) { yr += Y; nr++; }
        }
      }
    }
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / n;
    const rb = r / Math.max(1, b);
    const L = yl / nl, R = yr / nr;
    const uneven = Math.abs(L - R) / Math.max(1, Math.max(L, R));
    return { luma, rb, uneven };
  };
}

export function judgeLight(m) {
  if (!m) return [];
  const out = [];
  out.push(m.luma < LIMITS.dark
    ? { key: 'bright', ok: false, text: '暗めです。窓に向いて座ってください' }
    : { key: 'bright', ok: true, text: '明るさ よし' });
  if (m.rb > LIMITS.warm) out.push({ key: 'tint', ok: false, text: '黄色い明かりのようです。電球色の照明を消すと見比べやすくなります' });
  else if (m.rb < LIMITS.cool) out.push({ key: 'tint', ok: false, text: '青白い明かりのようです。昼の窓の光がおすすめです' });
  else out.push({ key: 'tint', ok: true, text: '明かりの色 よし' });
  out.push(m.uneven > LIMITS.uneven
    ? { key: 'even', ok: false, text: '顔の片側だけ明るいようです。窓に正面を向けてください' }
    : { key: 'even', ok: true, text: '左右のむら よし' });
  return out;
}
