// 健康保険(国保・任意継続・家族の扶養)の比べ表。数字は本人が調べて入れる。
// アプリは足し算だけ。保険料の額を決めつけない(市区町村・健保で違う)。

export const HEALTH_GUIDE = [
  {
    id: 'kokuho', name: '国民健康保険', where: '住んでいる市区町村', due: '退職日の翌日から14日以内',
    how: [
      '市区町村のサイトで「国民健康保険料(税) 計算」を探す。多くの市区町村に計算の表や試算のページがあります。',
      '前の年の所得で決まります。源泉徴収票(前の年の分)を手元に置いて調べます。',
      '分からなければ窓口や電話で「前の年の給与がいくらなら、年いくらか」を聞けます。',
      '会社の都合(倒産・解雇・雇い止めなど)で辞めた人は、保険料が軽くなる制度があります。雇用保険受給資格者証を持って窓口へ。',
    ],
    src: 'https://www.mhlw.go.jp/content/000627660.pdf',
  },
  {
    id: 'ninkei', name: '任意継続', where: '協会けんぽの支部か、入っていた健保組合', due: '退職日の翌日から20日以内(20日目が土日・祝日なら翌営業日。郵送は届いた日で数えます。過ぎると入れません)',
    how: [
      '会社で入っていた健康保険に、最長2年まで続けて入れます。退職日までに続けて2か月以上入っていたことが条件です。',
      '保険料は会社が半分出していた分も自分で払うので、在職中のおよそ2倍が目安です。上限があります。',
      '協会けんぽなら、支部のページに都道府県ごとの保険料の表があります。健保組合は組合に聞きます。',
      '扶養していた家族も、そのまま入れます(国保は家族の人数で保険料が上がることがあります)。',
    ],
    src: 'https://www.kyoukaikenpo.or.jp/faq/voluntary_continuation/002/',
  },
  {
    id: 'fuyou', name: '家族の扶養', where: '家族の勤め先', due: '家族の勤め先に早めに(会社の手続きは5日以内が一般的)',
    how: [
      '家族が会社の健康保険に入っていれば、その扶養に入れることがあります。保険料はかかりません。',
      'これからの年収の見込みが一定より少ないことなどが条件です。失業保険の日額によっては入れないことがあります。',
      '条件は家族の勤め先の健康保険によって細かく違うので、家族の会社の担当に聞きます。',
    ],
    src: 'https://www.nenkin.go.jp/',
  },
];

/**
 * 1年目の合計を並べる。入っていない欄は null のまま返す
 * @param {{ninkeiMonthly?:number, kokuhoYearly?:number, fuyouOk?:boolean, months?:number}} v
 */
export function compareHealth(v) {
  const months = v.months ?? 12;
  const rows = [];
  if (v.ninkeiMonthly > 0) rows.push({ id: 'ninkei', label: '任意継続', total: Math.round(v.ninkeiMonthly * months), note: '月 ' + v.ninkeiMonthly.toLocaleString() + '円 × ' + months + 'か月' });
  if (v.kokuhoYearly > 0) rows.push({ id: 'kokuho', label: '国民健康保険', total: Math.round(v.kokuhoYearly * months / 12), note: '年 ' + v.kokuhoYearly.toLocaleString() + '円' + (months !== 12 ? ' を ' + months + 'か月分' : '') });
  if (v.fuyouOk) rows.push({ id: 'fuyou', label: '家族の扶養', total: 0, note: '扶養に入れる場合' });
  rows.sort((a, b) => a.total - b.total);
  return {
    months,
    rows,
    notes: [
      'ここに入れた数字の足し算です。保険料は市区町村・健康保険ごとに違い、年の途中で変わることもあります。',
      '2年目の国保は、辞めた年の所得で計算し直されます。任意継続は2年目も同じ額が一般的です。',
      '病院にかかったときの負担(3割など)は、どれでも同じです。',
    ],
  };
}
