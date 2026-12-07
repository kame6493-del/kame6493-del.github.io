// 計算と並べ替え(画面にも保存にも依存しない。tests/unit.test.js から読む)
// 医療費控除の対象かどうかは決めない。数字を足して並べるだけ。

export const CATS = [
  { key: 'shinryo', label: '診療・治療', col: 'D' },
  { key: 'iyakuhin', label: '医薬品購入', col: 'E' },
  { key: 'kaigo', label: '介護保険サービス', col: 'F' },
  { key: 'sonota', label: 'その他の医療費', col: 'G' },
];
export const FREE_LIMIT = 20;
export const BASE_THRESHOLD = 100000; // 国税庁 No.1120「10万円」
export const LOW_INCOME_LINE = 2000000; // 総所得金額等が200万円未満なら 5%

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

export function toInt(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : 0;
  const s = String(v == null ? '' : v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[,，、\s円¥￥]/g, '');
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : 0;
}

export function yen(n) { return toInt(n).toLocaleString('ja-JP'); }

// 10万円 か 総所得金額等の5%(200万円未満の人)。income は総所得金額等(円)。
export function threshold(mode, income) {
  if (mode === 'income') {
    const inc = toInt(income);
    if (inc > 0 && inc < LOW_INCOME_LINE) return Math.floor(inc * 0.05);
  }
  return BASE_THRESHOLD;
}

export function recordsOfYear(records, year) { return records.filter(r => String(r.date || '').slice(0, 4) === String(year)); }

// 合計。補填は「その給付の目的となった医療費を限度」に、記録ごとに引ききれない分は他へ回さない。
export function summarize(records, people, opt = {}) {
  const th = threshold(opt.mode, opt.income);
  let paid = 0, hoten = 0, net = 0;
  const byPerson = new Map(), byPayee = new Map();
  for (const r of records) {
    const a = toInt(r.amount), h = Math.min(toInt(r.hoten), a);
    paid += a; hoten += toInt(r.hoten); net += a - h;
    const p = byPerson.get(r.personId) || { personId: r.personId, name: (people.find(x => x.id === r.personId) || {}).name || '(不明)', total: 0, count: 0 };
    p.total += a - h; p.count++; byPerson.set(r.personId, p);
    const key = r.payee || '(名前なし)';
    const q = byPayee.get(key) || { payee: key, total: 0, count: 0, transport: 0 };
    q.total += a - h; q.count++; if (r.kind === 'transport') q.transport += a - h; byPayee.set(key, q);
  }
  const sortDesc = (x, y) => y.total - x.total;
  return {
    paid, hoten, net, threshold: th,
    remaining: Math.max(0, th - net),
    over: Math.max(0, net - th),
    byPerson: [...byPerson.values()].sort(sortDesc),
    byPayee: [...byPayee.values()].sort(sortDesc),
    count: records.length,
  };
}

// 集計フォームの1行ぶん。mode: 'each'(1件ずつ)/ 'group'(人と病院と区分ごとにまとめる)
export function formRows(records, people, mode = 'each') {
  const nameOf = id => (people.find(p => p.id === id) || {}).name || '';
  const order = id => { const i = people.findIndex(p => p.id === id); return i < 0 ? 999 : i; };
  const sorted = [...records].sort((a, b) => order(a.personId) - order(b.personId) || String(a.date).localeCompare(String(b.date)) || String(a.payee).localeCompare(String(b.payee)));
  if (mode === 'each') {
    return sorted.map(r => ({ person: nameOf(r.personId), payee: r.payee || '', cats: { ...r.cats }, amount: toInt(r.amount), hoten: toInt(r.hoten), date: r.date || '' }));
  }
  const map = new Map();
  for (const r of sorted) {
    const ck = CATS.map(c => (r.cats && r.cats[c.key]) ? 1 : 0).join('');
    const k = r.personId + '\u0000' + (r.payee || '') + '\u0000' + ck;
    const g = map.get(k) || { person: nameOf(r.personId), payee: r.payee || '', cats: { ...r.cats }, amount: 0, hoten: 0, date: '' };
    g.amount += toInt(r.amount); g.hoten += toInt(r.hoten);
    map.set(k, g);
  }
  return [...map.values()];
}

// 集計フォームの入力の決まり(全角10文字・20文字・9桁・995件)に合うかを見る。合わない所は直してもらう(勝手に切らない)
export const FORM_MAX_ROWS = 995;
export function checkRows(rows) {
  const problems = [];
  if (rows.length > FORM_MAX_ROWS) problems.push({ type: 'rows', message: `集計フォームに入るのは ${FORM_MAX_ROWS} 行までです(今 ${rows.length} 行)。「人と病院ごとにまとめる」で書き出してください。` });
  const seenP = new Set(), seenH = new Set();
  rows.forEach((r, i) => {
    const p = zenkaku(r.person), h = zenkaku(r.payee);
    if (!p) problems.push({ type: 'person', row: i, message: `${i + 1}行目: 医療を受けた人の名前がありません。` });
    else if ([...p].length > 10 && !seenP.has(p)) { seenP.add(p); problems.push({ type: 'person', value: r.person, message: `「${r.person}」は10文字をこえています。集計フォームは名前が10文字までです。` }); }
    if (!h) problems.push({ type: 'payee', row: i, message: `${i + 1}行目: 病院・薬局の名前がありません。` });
    else if ([...h].length > 20 && !seenH.has(h)) { seenH.add(h); problems.push({ type: 'payee', value: r.payee, message: `「${r.payee}」は20文字をこえています。集計フォームは病院・薬局の名前が20文字までです。` }); }
    if (!CATS.some(c => r.cats && r.cats[c.key])) problems.push({ type: 'cats', row: i, message: `${i + 1}行目: 医療費の区分が選ばれていません。` });
    if (r.amount < 0 || r.amount > 999999999) problems.push({ type: 'amount', row: i, message: `${i + 1}行目: 金額は 0〜999,999,999 円で入れてください。` });
    if (r.hoten > r.amount) problems.push({ type: 'hoten', row: i, message: `${i + 1}行目: 補填される金額が払った金額をこえています。` });
  });
  return problems;
}

// 半角の英数字・記号・カタカナ・空白を全角にそろえる(集計フォームの名前の欄は「全角」)
const HANKANA = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝﾞﾟ｡｢｣､･';
const ZENKANA = 'ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン゛゜。「」、・';
const DAKU = { 'カ': 'ガ', 'キ': 'ギ', 'ク': 'グ', 'ケ': 'ゲ', 'コ': 'ゴ', 'サ': 'ザ', 'シ': 'ジ', 'ス': 'ズ', 'セ': 'ゼ', 'ソ': 'ゾ', 'タ': 'ダ', 'チ': 'ヂ', 'ツ': 'ヅ', 'テ': 'デ', 'ト': 'ド', 'ハ': 'バ', 'ヒ': 'ビ', 'フ': 'ブ', 'ヘ': 'ベ', 'ホ': 'ボ', 'ウ': 'ヴ' };
const HANDAKU = { 'ハ': 'パ', 'ヒ': 'ピ', 'フ': 'プ', 'ヘ': 'ペ', 'ホ': 'ポ' };
export function zenkaku(s) {
  let out = '';
  for (const ch of String(s == null ? '' : s).trim()) {
    const c = ch.charCodeAt(0);
    if (c === 0x20) out += '　';
    else if (c > 0x20 && c < 0x7f) out += String.fromCharCode(c + 0xFEE0);
    else {
      const i = HANKANA.indexOf(ch);
      if (i >= 0) {
        const z = ZENKANA[i];
        if (z === '゛' && DAKU[out.slice(-1)]) out = out.slice(0, -1) + DAKU[out.slice(-1)];
        else if (z === '゜' && HANDAKU[out.slice(-1)]) out = out.slice(0, -1) + HANDAKU[out.slice(-1)];
        else out += z;
      } else out += ch;
    }
  }
  return out;
}

// 無料の範囲: 記録は20件まで、人は1人(本人)まで、Excel は買ってから
export function canAddRecord(owned, count) { return !!owned || count < FREE_LIMIT; }
export function canAddPerson(owned, peopleCount) { return !!owned || peopleCount < 1; }
export function canExportXlsx(owned) { return !!owned; }

// 交通費: 病院に覚えた往復の運賃で1件作る
export function transportRecord({ hospital, personId, date }) {
  return { id: uid(), kind: 'transport', personId, date, payee: hospital.transportName || '交通費(' + hospital.name + ')', cats: { sonota: true }, amount: toInt(hospital.fare), hoten: 0, note: hospital.name + ' への通院', createdAt: Date.now() };
}

export function todayStr(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
