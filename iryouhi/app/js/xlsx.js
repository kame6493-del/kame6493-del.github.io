// 国税庁の「医療費集計フォーム」(Ver.3.1)の雛形に、9行目から下へ値を入れて xlsx を作る。
// 並び・シート名・入力規則・式は雛形のまま。新しい表は作らない。
// 出典: 国税庁ホームページ 医療費集計フォーム(https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm)を加工して作成
import { unzipSync, zipSync } from '../vendor/fflate.mjs';
import { CATS, zenkaku, toInt, FORM_MAX_ROWS } from './core.js';

export const FORM_VERSION = 'Ver.3.1';
export const FORM_SHEET = 'xl/worksheets/sheet1.xml';
export const FIRST_ROW = 9;
const MARK = '該当する';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dec = new TextDecoder(), enc = new TextEncoder();

export function dateText(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  return m ? `${m[1]}/${m[2]}/${m[3]}` : '';
}

// rows: core.formRows の結果。template: 雛形の xlsx の Uint8Array
export function fillForm(template, rows) {
  if (rows.length > FORM_MAX_ROWS) throw new Error('rows');
  const files = unzipSync(template);
  let sst = dec.decode(files['xl/sharedStrings.xml']);
  let sheet = dec.decode(files[FORM_SHEET]);
  let wb = dec.decode(files['xl/workbook.xml']);

  // 共有文字列の表に足す(Excel が書くのと同じ形)
  const siList = sst.match(/<si>[\s\S]*?<\/si>/g) || [];
  const index = new Map();
  siList.forEach((si, i) => { const m = /^<si><t(?: [^>]*)?>([\s\S]*?)<\/t><\/si>$/.exec(si); if (m && !index.has(m[1])) index.set(m[1], i); });
  let next = siList.length, added = [], refs = 0;
  const sid = s => { const e = esc(s); refs++; if (index.has(e)) return index.get(e); index.set(e, next); added.push(`<si><t xml:space="preserve">${e}</t></si>`); return next++; };

  let sumH = 0, sumI = 0;
  rows.forEach((r, i) => {
    const n = FIRST_ROW + i;
    const vals = {
      B: { s: zenkaku(r.person) },
      C: { s: zenkaku(r.payee) },
      H: { n: toInt(r.amount) },
      I: { n: toInt(r.hoten) || null },
      J: { s: dateText(r.date) },
    };
    for (const c of CATS) vals[c.col] = { s: r.cats && r.cats[c.key] ? MARK : '' };
    sumH += toInt(r.amount); sumI += toInt(r.hoten);
    for (const [col, v] of Object.entries(vals)) {
      const ref = col + n;
      const re = new RegExp(`<c r="${ref}"( s="\\d+")?\\s*/>`);
      const m = re.exec(sheet);
      if (!m) throw new Error('cell ' + ref);
      const style = m[1] || '';
      let cell;
      if (v.s !== undefined) cell = v.s ? `<c r="${ref}"${style} t="s"><v>${sid(v.s)}</v></c>` : m[0];
      else cell = v.n != null ? `<c r="${ref}"${style}><v>${v.n}</v></c>` : m[0];
      sheet = sheet.slice(0, m.index) + cell + sheet.slice(m.index + m[0].length);
    }
  });

  // 合計のセル(C3・C4)の前の値を入れておく。開いた時にも計算し直させる
  sheet = sheet.replace(/(<c r="C3"[^>]*>)(<f>[^<]*<\/f>)(<v>[^<]*<\/v>)?/, (all, a, f) => sumH ? `${a.replace(' t="str"', '')}${f}<v>${sumH}</v>` : all);
  sheet = sheet.replace(/(<c r="C4"[^>]*>)(<f>[^<]*<\/f>)(<v>[^<]*<\/v>)?/, (all, a, f) => sumI ? `${a.replace(' t="str"', '')}${f}<v>${sumI}</v>` : all);
  if (!/fullCalcOnLoad/.test(wb)) wb = wb.replace(/<calcPr([^>]*)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');

  const total = siList.length + added.length;
  sst = sst.replace(/<sst([^>]*?) count="\d+"/, (a, b) => `<sst${b} count="${countOf(sst) + refs}"`)
           .replace(/uniqueCount="\d+"/, `uniqueCount="${total}"`)
           .replace('</sst>', added.join('') + '</sst>');

  files['xl/sharedStrings.xml'] = enc.encode(sst);
  files[FORM_SHEET] = enc.encode(sheet);
  files['xl/workbook.xml'] = enc.encode(wb);
  const out = {};
  for (const [k, v] of Object.entries(files)) out[k] = [v, { level: k.endsWith('.png') ? 0 : 6 }];
  return zipSync(out);
}
function countOf(sst) { const m = / count="(\d+)"/.exec(sst); return m ? +m[1] : 0; }

// 書き出した xlsx を読み戻す(試験と、書き出し後の照合に使う)
export function readForm(bytes) {
  const files = unzipSync(bytes);
  const sst = (dec.decode(files['xl/sharedStrings.xml']).match(/<si>[\s\S]*?<\/si>/g) || []).map(si => (si.replace(/<rPh[\s\S]*?<\/rPh>/g, '').match(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join('').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  const sheet = dec.decode(files[FORM_SHEET]);
  const cell = ref => {
    const m = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`).exec(sheet);
    if (!m || !m[2]) return '';
    const v = /<v>([^<]*)<\/v>/.exec(m[2]);
    if (!v) return '';
    return / t="s"/.test(m[1]) ? sst[+v[1]] : v[1];
  };
  const header = { title: cell('A1'), B6: cell('B6'), C6: cell('C6'), D6: cell('D6'), D7: cell('D7'), E7: cell('E7'), F7: cell('F7'), G7: cell('G7'), H6: cell('H6'), I6: cell('I6'), J6: cell('J6') };
  const rows = [];
  for (let n = FIRST_ROW; n < FIRST_ROW + FORM_MAX_ROWS; n++) {
    const B = cell('B' + n);
    if (!B) break;
    rows.push({ B, C: cell('C' + n), D: cell('D' + n), E: cell('E' + n), F: cell('F' + n), G: cell('G' + n), H: cell('H' + n), I: cell('I' + n), J: cell('J' + n) });
  }
  return { header, rows, sheetNames: (dec.decode(files['xl/workbook.xml']).match(/<sheet name="[^"]+"/g) || []).map(s => s.slice(13, -1)) };
}
