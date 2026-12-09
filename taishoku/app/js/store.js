// 端末の中だけに保存(localStorage)。送信なし。
const KEY = 'taishoku.v1';
const DEF = {
  retireDate: null, nextJob: 'gap', noticeDays: 30, paidLeft: 0, handover: 0, yearEnd: false,
  done: [], notifyOn: true,
  money: { age: 35, kind: 'general', years: 5, monthly: [0, 0, 0, 0, 0, 0], selfCount5y: 0 },
  health: { ninkeiMonthly: 0, kokuhoYearly: 0, fuyouOk: false, months: 12 },
  letter: { kind: 'todoke', paper: 'A4', mode: 'trace', submitDate: null, dept: '', name: '', company: '', ceoTitle: '代表取締役社長', ceo: '', honorific: '殿' },
  memo: '',
  lang: 'auto',
  en: { plan: 'stay_search', departDate: null, visa: 'work', epiMonths: 0, epiAvg: 0, npMonths: 0, npLast: '', track: {} },
};

export function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v) return structuredClone(DEF);
    return { ...structuredClone(DEF), ...v, money: { ...DEF.money, ...v.money }, health: { ...DEF.health, ...v.health }, letter: { ...DEF.letter, ...v.letter }, en: { ...DEF.en, ...v.en } };
  } catch (e) { return structuredClone(DEF); }
}
export function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
export function clearAll() { localStorage.removeItem(KEY); }
