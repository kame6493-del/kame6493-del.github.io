// 保存は端末の中だけ(localStorage)。外へは送らない。
import { backupFile } from './core.js';
const KEY = 'kaikei.data.v1';
export function defaultData() {
  return { version: 1, orgs: [], currentOrgId: null, era: 'wa', fontScale: 1, seenIntro: false };
}
export function load(ls = localStorage) {
  try { const s = ls.getItem(KEY); if (s) return { ...defaultData(), ...JSON.parse(s) }; } catch (e) { /* 壊れていたら新しく */ }
  return defaultData();
}
export function save(data, ls = localStorage) { ls.setItem(KEY, JSON.stringify(data)); }
export function backupText(data) { return JSON.stringify(backupFile(data), null, 1); }
