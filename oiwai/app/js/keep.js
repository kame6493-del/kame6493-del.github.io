// 入れた内容は端末の中(localStorage)にだけ置く。写真は置かない(カードを作る時に読むだけ)。
const NAME = 'oiwai:data:1';
const BLANK = { kids: [], current: null, dayOne: true, remind: true, seenIntro: false };

export function readAll() {
  try {
    const v = JSON.parse(localStorage.getItem(NAME) || 'null');
    return v ? { ...structuredClone(BLANK), ...v } : structuredClone(BLANK);
  } catch { return structuredClone(BLANK); }
}
export function writeAll(v) { try { localStorage.setItem(NAME, JSON.stringify(v)); } catch { /* 容量がない時など */ } }
export function wipe() { localStorage.removeItem(NAME); }
export const newId = () => 'k' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
