// 顔の点を、端末の中だけで求める。MediaPipe Face Landmarker(Apache-2.0)。部品とモデルはアプリに同梱し、外から読まない。
import { FilesetResolver, FaceLandmarker } from '../lib/mediapipe/vision_bundle.js';
import { USED } from './browshape.js';

let landmarker = null;
export async function openTracker() {
  if (landmarker) return landmarker;
  const files = await FilesetResolver.forVisionTasks(new URL('../lib/mediapipe/wasm', import.meta.url).href);
  const make = delegate => FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('../model/face_landmarker.task', import.meta.url).href, delegate },
    runningMode: 'VIDEO', numFaces: 1,
  });
  // GPU が使えない端末(WebGL が無い等)では CPU で動かす
  try { landmarker = await make('GPU'); } catch (e) { landmarker = await make('CPU'); }
  return landmarker;
}

// 返り値: 使う点だけを px にした { 番号: {x,y} }。顔が無ければ null
let lastTs = 0;
export function track(source, w, h, nowMs) {
  const ts = Math.max(nowMs, lastTs + 1); lastTs = ts;
  const r = landmarker.detectForVideo(source, ts);
  const f = r.faceLandmarks && r.faceLandmarks[0];
  if (!f) return null;
  const P = {};
  for (const k of USED) P[k] = { x: f[k].x * w, y: f[k].y * h };
  return P;
}
