// 保存は端末の中だけ。記録と設定は localStorage、領収書の写真は IndexedDB。外へは送らない。
import { uid, todayStr } from './core.js';
import { zipSync, unzipSync, strToU8, strFromU8 } from '../vendor/fflate.mjs';

const KEY = 'iryouhi.data.v1';

export function defaultData() {
  return {
    version: 1,
    year: new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0), // 1〜3月は申告する前の年
    people: [{ id: 'me', name: '本人' }],
    currentPerson: 'me',
    hospitals: [], // { id, name, fare, transportName, personIds }
    records: [],   // { id, kind:'receipt'|'transport'|'manual', personId, date, payee, cats, amount, hoten, photoId, createdAt }
    threshold: { mode: 'fixed', income: 0 },
    myna: {},      // { [年]: { mode:'total'|'each', total, entries:[{ id, personId, payee, month, amount }], hoten } } マイナポータル(医療費通知情報)の分
    selfMed: {},   // { [年]: { extra, hoten, torikumi } } セルフメディケーション税制の目安
    fontScale: 1,
    seenIntro: false,
  };
}

export function load(ls = localStorage) {
  try { const s = ls.getItem(KEY); if (s) return { ...defaultData(), ...JSON.parse(s) }; } catch (e) { /* 壊れていたら新しく */ }
  return defaultData();
}
export function save(data, ls = localStorage) { ls.setItem(KEY, JSON.stringify(data)); }

// ---- 写真(IndexedDB) ----
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((ok, ng) => {
    const r = indexedDB.open('iryouhi-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
  });
  return dbP;
}
async function tx(mode, fn) { const d = await db(); return new Promise((ok, ng) => { const t = d.transaction('photos', mode); const st = t.objectStore('photos'); const r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => ng(t.error); }); }
export async function putPhoto(blob, id = uid()) { await tx('readwrite', st => st.put(blob, id)); return id; }
export async function getPhoto(id) { if (!id) return null; return tx('readonly', st => st.get(id)); }
export async function delPhoto(id) { if (id) await tx('readwrite', st => st.delete(id)); }
export async function allPhotoIds() { return tx('readonly', st => st.getAllKeys()); }

// 撮った写真を長い辺 1600px の JPEG にして容量を抑える
export async function shrink(blob, maxSide = 1600, q = 0.82) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
}

// ---- バックアップ(1つの .zip。data.json と photos/<id>.jpg) ----
export async function makeBackup(data) {
  const files = { 'data.json': strToU8(JSON.stringify({ app: 'iryouhi-matome', savedAt: new Date().toISOString(), data })) };
  for (const r of data.records) {
    if (!r.photoId) continue;
    const b = await getPhoto(r.photoId);
    if (b) files['photos/' + r.photoId + '.jpg'] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }];
  }
  return zipSync(files);
}

export function readBackup(bytes) {
  const files = unzipSync(bytes);
  if (!files['data.json']) throw new Error('バックアップのファイルではありません');
  const j = JSON.parse(strFromU8(files['data.json']));
  if (!j || j.app !== 'iryouhi-matome' || !j.data || !Array.isArray(j.data.records)) throw new Error('バックアップのファイルではありません');
  const photos = {};
  for (const [k, v] of Object.entries(files)) { const m = /^photos\/(.+)\.jpg$/.exec(k); if (m) photos[m[1]] = v; }
  return { data: { ...defaultData(), ...j.data }, photos, savedAt: j.savedAt };
}

export async function restoreBackup(bytes) {
  const { data, photos } = readBackup(bytes);
  for (const [id, u8] of Object.entries(photos)) await putPhoto(new Blob([u8], { type: 'image/jpeg' }), id);
  return data;
}

export function backupName() { return `医療費控除_バックアップ_${todayStr().replace(/-/g, '')}.zip`; }
