// マイナポータル(医療費通知情報)の分とアプリの領収書の分を合わせる計算と、セルフメディケーション税制との比べ。
// 画面にも保存にも依存しない(tests/unit.test.js から読む)。税の判断はしない。出すのは「目安」の数字だけ。
//
// 決まりの出どころ(2026-12-08 に確かめた。notes/spec_1208.md):
// - 医療費控除の明細書(国税庁 様式 NTA0K0B560010180):
//     1 医療費通知に記載された事項 … (2) その年中に実際に支払った医療費の額 = ア、(3) 補填 = イ
//     2 医療費(上記1以外)の明細   … 合計 = ウ、補填 = エ
//     A = ア+ウ、B = イ+エ、C = A−B(マイナスは0)、F = min(所得×5%, 10万円)、控除額 = C−F(最高200万円、赤字は0)
// - セルフメディケーション税制(国税庁 No.1129・厚生労働省):
//     対象の薬の購入額の合計(補填を除く)− 12,000円、最高 88,000円。通常の医療費控除とどちらか1つ。
import { toInt, zenkaku } from './core.js';

export const KOUJO_MAX = 2000000;
export const SM_BASE = 12000;
export const SM_MAX = 88000;

// ---- データの形 ----
// D.myna[year] = { mode: 'total'|'each', total: 円, entries: [{ id, personId, payee, month(1-12 か ''), amount }], hoten: 円 }
// D.selfMed[year] = { extra: 円(手で足す対象の薬の額), hoten: 円, torikumi: true/false }
export function emptyMyna() { return { mode: 'total', total: 0, entries: [], hoten: 0 }; }
export function emptySelfMed() { return { extra: 0, hoten: 0, torikumi: false }; }
export function mynaOf(D, year) { return { ...emptyMyna(), ...((D.myna || {})[year] || {}) }; }
export function selfMedOf(D, year) { return { ...emptySelfMed(), ...((D.selfMed || {})[year] || {}) }; }

// マイナポータルの分の合計(明細書の ア)。病院ごとに入れた時は足し上げ、合計だけの時はその数字
export function mynaPaid(m) {
  if (!m) return 0;
  if (m.mode === 'each') return (m.entries || []).reduce((a, e) => a + Math.max(0, toInt(e.amount)), 0);
  return Math.max(0, toInt(m.total));
}
export function mynaUsed(m) { return mynaPaid(m) > 0; }

// 2つを合わせた医療費控除の目安。appSum は core.summarize の結果(paid・net を使う)
export function combineTotals({ myna, appSum, threshold }) {
  const a = mynaPaid(myna);                                   // ア
  const i = Math.min(Math.max(0, toInt(myna && myna.hoten)), a); // イ(ア を限度)
  const u = appSum ? toInt(appSum.paid) : 0;                  // ウ
  const e = appSum ? Math.max(0, toInt(appSum.paid) - toInt(appSum.net)) : 0; // エ(記録ごとに限度を見た補填)
  const A = a + u, B = i + e, C = Math.max(0, A - B);
  const th = toInt(threshold);
  const koujo = Math.min(KOUJO_MAX, Math.max(0, C - th));
  return { myna: a, mynaHoten: i, mynaNet: a - i, app: u, appHoten: e, appNet: u - e, A, B, C, threshold: th, koujo, remaining: Math.max(0, th - C) };
}

// セルフメディケーション税制の目安。otc = 対象の薬の購入額の合計
export function selfMedDeduction(otc, hoten = 0) {
  const net = Math.max(0, toInt(otc) - Math.min(Math.max(0, toInt(hoten)), Math.max(0, toInt(otc))));
  return { net, koujo: Math.min(SM_MAX, Math.max(0, net - SM_BASE)), remaining: Math.max(0, SM_BASE + 1 - net) };
}

// アプリの記録のうち「セルフメディケーション税制の対象」の印を付けた物の合計。
// 1枚のレシートに対象外の品が混ざる時は smAmount(印の付いた品の額)を使う。無ければ記録の金額。
export function smAmountOf(r) {
  const a = Math.max(0, toInt(r.amount));
  const v = r.smAmount === '' || r.smAmount == null ? a : Math.max(0, toInt(r.smAmount));
  return Math.min(v, a);
}
export function selfMedFromRecords(records) {
  return records.filter(r => r.selfMed).reduce((a, r) => a + smAmountOf(r), 0);
}

// 2つを並べて、どちらが控除額が多いかの目安。torikumi(健診などの取り組み)が無ければセルフメディケーションは使えない
export function compareDeductions({ iryou, selfMed, torikumi }) {
  const smUsable = !!torikumi;
  const sm = smUsable ? selfMed : 0;
  let better = 'none';
  if (iryou > 0 || sm > 0) better = iryou > sm ? 'iryou' : sm > iryou ? 'selfmed' : 'same';
  return { iryou, selfMed, smUsable, better, diff: Math.abs(iryou - sm) };
}

// ---- 二重に数えていないかの印 ----
// 名前を比べやすい形にする(全角にそろえ、空白・法人の頭・よくある言い回しを外す)
export function normName(s) {
  return zenkaku(s).replace(/[\s　・．。、，()（）「」]/g, '')
    .replace(/^(医療法人社団|医療法人財団|社会医療法人|医療法人|一般財団法人|公益財団法人|社会福祉法人)[^病医ク薬歯]*?(会|団)/, '')
    .replace(/(調剤)$/, '');
}
function bigrams(s) { const a = []; for (let i = 0; i < s.length - 1; i++) a.push(s.slice(i, i + 2)); return a; }
export function similarName(x, y) {
  const a = normName(x), b = normName(y);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a))) return true;
  const A = bigrams(a), B = bigrams(b); if (!A.length || !B.length) return false;
  const pool = [...B]; let hit = 0;
  for (const g of A) { const k = pool.indexOf(g); if (k >= 0) { hit++; pool.splice(k, 1); } }
  return (2 * hit) / (A.length + B.length) >= 0.6;
}

// アプリの記録のうち、マイナポータルの分と同じ支払いかもしれない物。
// マイナポータルの分を「病院ごと」に入れた時だけ見られる(合計だけの時は病院が分からない)。
// 病院名が似ている・(月を入れた時は)月が同じか前後1か月・金額がその月(その病院)の額をこえない、で印を付ける。
// 交通費、マイナポータルに無いと確かめた記録(notInMyna)は外す。
export function findOverlaps(records, myna) {
  const out = new Map();
  if (!myna || myna.mode !== 'each') return out;
  const entries = (myna.entries || []).filter(e => e.payee && toInt(e.amount) > 0);
  for (const r of records) {
    if (r.kind === 'transport' || r.notInMyna) continue;
    const rm = +String(r.date || '').slice(5, 7) || 0;
    for (const e of entries) {
      if (e.personId && r.personId && e.personId !== r.personId) continue;
      if (!similarName(r.payee, e.payee)) continue;
      const em = toInt(e.month);
      if (em && rm && Math.abs(em - rm) > 1) continue;
      // マイナポータルは1円単位、窓口は10円単位のことがある(マイナポータル よくある質問 4917)→ 10円の幅を持たせる
      if (toInt(r.amount) > toInt(e.amount) + 10) continue;
      out.set(r.id, { entryId: e.id, payee: e.payee, month: em || null, amount: toInt(e.amount) });
      break;
    }
  }
  return out;
}

// ---- マイナポータルの画面のスクリーンショットを読んだ文字から、候補を出す ----
// 画面は「医療費の合計」「年間の合計」の枠に「窓口負担相当額 19,900円」、明細に「○○病院(医科外来)/ 医療費窓口負担相当額 1,000円」。
// 候補を出すだけで、決めるのは使う人。読めない時は空を返す。
const N = s => String(s || '')
  .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/(\d)[ \t]*[,，.][ \t]*(\d{3})(?!\d)/g, '$1$2')
  .replace(/(\d)[ \t]*[,，.][ \t]*(\d{3})(?!\d)/g, '$1$2');
const MADO = /窓\s*口\s*負\s*担|負\s*担\s*相\s*当/;
const NOT_PAYEE = /(合計|対象期間|窓口|負担|総額|保険者|公費|明細|表示|閉じる|日数|医療費通知|年\s*\d+\s*月|^\d|円$|ログイン|メニュー|トップ|わたしの情報)/;
const PLACE = /(病院|医院|クリニック|診療所|歯科|薬局|調剤|眼科|内科|外科|皮膚科|耳鼻|小児科|婦人科|整形|医療センター|メディカル|訪問看護|医科)/;

function amountIn(line) {
  const m = N(line).replace(/\s+/g, '').match(/(\d{1,8})円/);
  return m ? parseInt(m[1], 10) : null;
}

export function parseMynaScreen(text) {
  const lines = String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  const res = { annual: null, period: '', sums: [], entries: [] };
  let inAnnual = false, ym = null;
  lines.forEach((l, i) => {
    const t = l.replace(/\s+/g, '');
    // 明細の画面は月ごとに「2026年6月」の見出しがある。スクロールして撮った長い画像では月が何回も変わる(12/10)
    const hm = N(t).match(/^(20\d{2})年(\d{1,2})月(?:診療分|分)?$/);
    if (hm && +hm[2] >= 1 && +hm[2] <= 12) { ym = { year: +hm[1], month: +hm[2] }; return; }
    if (/年間の合計/.test(t)) inAnnual = true;
    else if (/医療費の合計/.test(t)) inAnnual = false;
    const pm = N(t).match(/(20\d{2})年(\d{1,2})月から(20\d{2})年(\d{1,2})月/);
    if (pm && !res.period) res.period = `${pm[1]}年${pm[2]}月〜${pm[3]}年${pm[4]}月`;
    if (!MADO.test(l)) return;
    // 金額は同じ行か、次の行
    let v = amountIn(l.replace(MADO, ''));
    if (v == null && lines[i + 1]) v = amountIn(lines[i + 1]);
    if (v == null) return;
    if (/医療費窓口負担/.test(t) || /^医療費/.test(t)) {
      // 明細(病院ごと)。名前は上の数行から探す
      for (let k = i - 1; k >= Math.max(0, i - 3); k--) {
        const name = lines[k].replace(/[\s|｜_]+/g, '').replace(/[(（][^)）]*[)）]?$/, '');
        if (name.length >= 2 && !NOT_PAYEE.test(name) && (PLACE.test(lines[k]) || k === i - 1)) { res.entries.push(ym ? { payee: name.slice(0, 20), amount: v, year: ym.year, month: ym.month } : { payee: name.slice(0, 20), amount: v }); break; }
      }
    } else {
      res.sums.push({ amount: v, annual: inAnnual });
      if (inAnnual && res.annual == null) res.annual = v;
    }
  });
  if (res.annual == null && res.sums.length) res.annual = Math.max(...res.sums.map(s => s.amount));
  return res;
}
