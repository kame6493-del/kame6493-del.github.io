// 読み取った文字から、金額・日付・病院名の「候補」を出す。決めるのは使う人(押して直す)。
// 端末の中だけで動く。外へは送らない。

const Z2H = s => s.replace(/[０-９Ａ-Ｚａ-ｚ／．，：－]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[￥]/g, '¥').replace(/[ー―‐−]/g, m => m);

export function normalize(text) {
  return Z2H(String(text || ''))
    .replace(/\r/g, '')
    .replace(/(\d)[ \t]+(?=\d)/g, '$1') // 数字の間のすき間(OCR でよく出る)
    .replace(/(\d)[ \t]*[,.][ \t]*(\d{3})(?!\d)/g, '$1$2') // 3けたの区切り(「12, 450」「1.907」も)
    .replace(/(\d)[,.](\d{3})(?!\d)/g, '$1$2');
}

const AMOUNT_KEYS = [
  { re: /(領収|今回|お?支払|お?預り?)?\s*(合計|金額|請求額|負担額|領収額|お支払額|支払額)/, w: 3 },
  { re: /(領収金額|ご?請求金額|今回請求|今回お支払|お支払い?金額|患者負担|窓口負担|一部負担)/, w: 5 },
];
const NOT_AMOUNT = /(保険点数|点数|点$|合計点|電話|TEL|tel|〒|番号|No\.?|ID|登録|医療機関コード|お預り|お釣|釣銭|おつり|税率|対象)/;

// 金額の候補。大きい順でなく、確からしい順に最大5つ
export function findAmounts(text) {
  const lines = normalize(text).split('\n');
  const cand = new Map();
  lines.forEach((line, i) => {
    const t = line.replace(/\s+/g, '');
    if (!t) return;
    const nums = [...t.matchAll(/(?:¥|\\)?(\d{2,7})(円|-|ー)?/g)];
    for (const m of nums) {
      const v = parseInt(m[1], 10);
      if (!(v >= 10 && v <= 9999999)) continue;
      let score = 0;
      if (m[2] === '円' || /^[¥\\]/.test(m[0])) score += 2;
      for (const k of AMOUNT_KEYS) if (k.re.test(t)) score += k.w;
      if (NOT_AMOUNT.test(t)) score -= 4;
      if (/点/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 1))) score -= 4;
      // 年月日の一部は外す
      if (/^(19|20)\d{2}$/.test(m[1]) && /[年\/.]/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 1))) continue;
      // 直前の行が「合計」などの見出しで、この行が数字だけ
      if (i > 0 && /^[¥\\]?\d[\d円]*$/.test(t)) { for (const k of AMOUNT_KEYS) if (k.re.test(lines[i - 1].replace(/\s+/g, ''))) score += k.w - 1; }
      const prev = cand.get(v);
      if (!prev || prev < score) cand.set(v, score);
    }
  });
  return [...cand.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 5).map(([v, s]) => ({ value: v, score: s }));
}

const ERA = { '令和': 2018, 'R': 2018, '平成': 1988, 'H': 1988 };
function valid(y, m, d) { const dt = new Date(y, m - 1, d); return y >= 2000 && y <= 2100 && dt.getMonth() === m - 1 && dt.getDate() === d; }
const p2 = n => String(n).padStart(2, '0');

// 日付の候補(YYYY-MM-DD)。year を渡すと、その年の物を先に
export function findDates(text, year) {
  const t = normalize(text).replace(/[ \t]/g, '');
  const out = [];
  const push = (y, m, d) => { y = +y; m = +m; d = +d; if (valid(y, m, d)) { const s = `${y}-${p2(m)}-${p2(d)}`; if (!out.includes(s)) out.push(s); } };
  for (const m of t.matchAll(/(20\d{2})[年\/.\-](\d{1,2})[月\/.\-](\d{1,2})日?/g)) push(m[1], m[2], m[3]);
  for (const m of t.matchAll(/(令和|平成|R|H)(\d{1,2}|元)[年.\/\-](\d{1,2})[月.\/\-](\d{1,2})日?/g)) push(ERA[m[1]] + (m[2] === '元' ? 1 : +m[2]), m[3], m[4]);
  for (const m of Z2H(String(text || '')).replace(/[ 	]*([\/.])[ 	]*/g, '$1').matchAll(/(?<![\d年\/.])(\d{2})[\/.](\d{1,2})[\/.](\d{1,2})(?!\d)/g)) push(2000 + +m[1], m[2], m[3]);
  if (year) out.sort((a, b) => (b.startsWith(String(year)) ? 1 : 0) - (a.startsWith(String(year)) ? 1 : 0));
  return out.slice(0, 4);
}

const PLACE = /(病院|医院|クリニック|診療所|歯科|薬局|調剤|整骨院|接骨院|鍼灸|治療院|眼科|内科|外科|皮膚科|耳鼻|小児科|産婦人科|婦人科|整形|医療センター|メディカル|ドラッグ|薬店|訪問看護|介護|デイサービス|ケアセンター)/;
const NOT_PLACE = /(領収|収書|明細|請求|患者|様$|殿|保険|点数|負担|合計|電話|TEL|〒|住所|日付|発行|技術料|薬剤料|料・|割合|金額|^\d)/;

// 病院・薬局の名前の候補
export function findPayees(text, known = []) {
  const lines = normalize(text).split('\n').map(s => s.replace(/[ \t　]+/g, '').replace(/[|｜_]/g, '')).filter(Boolean);
  const out = [];
  // 前に入れた名前と同じ物が文中にあれば最優先
  for (const k of known) if (k && lines.some(l => l.includes(k.replace(/\s+/g, '')))) out.push(k);
  const isAddr = l => /^(〒|T\d{3}|TEL|tel|電話|住所)/.test(l) || /\d{2,4}-\d{2,4}-\d{3,4}/.test(l);
  const picks = [];
  lines.forEach((l, i) => { if (PLACE.test(l) && !NOT_PLACE.test(l)) picks.push(l); });
  // 住所・電話の行のすぐ上の行は、店の名前のことが多い(字が読み違っていても候補に出す)
  lines.forEach((l, i) => { if (i > 0 && isAddr(l) && !isAddr(lines[i - 1]) && !NOT_PLACE.test(lines[i - 1]) && lines[i - 1].length >= 2) picks.push(lines[i - 1]); });
  for (const l of picks) {
    let s = l.replace(/^(医療法人|社会医療法人|医療法人社団|医療法人財団|一般財団法人|公益財団法人)[^\s]*?(会|団)/, '').replace(/(様|御中)$/, '');
    s = s.slice(0, 30);
    if (s.length >= 2 && !out.includes(s)) out.push(s);
  }
  return out.slice(0, 4);
}

// 区分の候補: 薬局・ドラッグは医薬品購入、介護は介護保険サービス、ほかは診療・治療
export function guessCats(payee) {
  const s = payee || '';
  if (/(薬局|調剤|ドラッグ|薬店)/.test(s)) return { iyakuhin: true };
  if (/(介護|デイサービス|ケアセンター|訪問看護|ショートステイ)/.test(s)) return { kaigo: true };
  if (/(交通|バス|JR|電鉄|鉄道|タクシー|地下鉄)/i.test(s)) return { sonota: true };
  return { shinryo: true };
}

// セルフメディケーション税制の対象の印の説明がレシートにあるか(例「★印はセルフメディケーション税制対象商品」)。
// 国税庁 No.1129: 対象の商品は購入の際の領収書等に対象である旨が表示される。どの品が対象かはレシートの印で人が確かめる。
export function hasSelfMedMark(text) {
  const t = String(text || '').replace(/[\s　]+/g, '');
  return /セルフメディ|ｾﾙﾌﾒﾃﾞｨ|セルフメデイ|控除対象/.test(t);
}

export function parseReceipt(text, { year, knownPayees = [] } = {}) {
  const amounts = findAmounts(text), dates = findDates(text, year), payees = findPayees(text, knownPayees);
  return { amounts, dates, payees, amount: amounts[0] ? amounts[0].value : null, date: dates[0] || null, payee: payees[0] || '', cats: guessCats(payees[0] || ''), selfMedMark: hasSelfMedMark(text) };
}
