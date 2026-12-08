// 布の色と組。一般に知られた4シーズンの考え(黄み/青み・明るさ・鮮やかさ)をもとに、こちらで決めた値。
// 特定の団体の診断法・16タイプの呼び方は使わない。
// 組は「色み以外の差を小さく」が目標。第1段は L*差8・C*差12 以内(金と銀・アイボリーと白は性質上 C* が違う)。表は notes/pair_table.md(tools/pair_table.py)。

// 第1段: 黄み(warm) と 青み(cool)
export const STAGE1 = [
  { a: { name: 'コーラルピンク', hex: '#F2836B', side: 'warm' }, b: { name: 'ローズピンク', hex: '#E0709A', side: 'cool' }, look: '頬の赤み' },
  { a: { name: 'オレンジレッド', hex: '#DD4A2C', side: 'warm' }, b: { name: 'ローズレッド', hex: '#E13072', side: 'cool' }, look: '唇の色' },
  { a: { name: 'ゴールド', hex: '#C9A24A', side: 'warm' }, b: { name: 'シルバー', hex: '#A9AEB7', side: 'cool' }, look: '肌のつや' },
  { a: { name: 'アイボリー', hex: '#F3EAD2', side: 'warm' }, b: { name: '真っ白', hex: '#F7F8FB', side: 'cool' }, look: '黄ぐすみ' },
  { a: { name: 'ピスタチオ', hex: '#A9BF6A', side: 'warm' }, b: { name: 'ミントグリーン', hex: '#49CAAE', side: 'cool' }, look: 'くまの濃さ' },
  { a: { name: 'キャメル', hex: '#B98A57', side: 'warm' }, b: { name: 'ローズブラウン', hex: '#C47B96', side: 'cool' }, look: 'ほうれい線の影' },
];

// 第2段: 同じ側の中で、明るく澄む(bright) と 深い・くすむ(deep)
export const STAGE2 = {
  warm: [
    { a: { name: '明るいコーラル', hex: '#FF8C70', side: 'bright' }, b: { name: 'テラコッタ', hex: '#B4573B', side: 'deep' }, look: '頬の赤み' },
    { a: { name: 'ライトターコイズ', hex: '#3FC7BE', side: 'bright' }, b: { name: 'ティール', hex: '#2F6E69', side: 'deep' }, look: 'くまの濃さ' },
    { a: { name: 'レモンイエロー', hex: '#F5D447', side: 'bright' }, b: { name: 'マスタード', hex: '#C29A2E', side: 'deep' }, look: '黄ぐすみ' },
    { a: { name: 'アップルグリーン', hex: '#7DCB50', side: 'bright' }, b: { name: 'オリーブ', hex: '#6E7A3B', side: 'deep' }, look: '肌のつや' },
    { a: { name: 'ピーチ', hex: '#F8AA8D', side: 'bright' }, b: { name: 'シナモン', hex: '#A8654A', side: 'deep' }, look: 'あごの影' },
  ],
  cool: [
    { a: { name: 'パウダーピンク', hex: '#E8AAC0', side: 'bright' }, b: { name: 'マゼンタ', hex: '#C2185B', side: 'deep' }, look: '頬の赤み' },
    { a: { name: 'ラベンダー', hex: '#B7A8D7', side: 'bright' }, b: { name: 'ロイヤルパープル', hex: '#5C2B87', side: 'deep' }, look: '肌のつや' },
    { a: { name: 'スカイブルー', hex: '#9CC2E4', side: 'bright' }, b: { name: 'ロイヤルブルー', hex: '#1F45A8', side: 'deep' }, look: 'くまの濃さ' },
    { a: { name: 'ソフトグレー', hex: '#A0A4AE', side: 'bright' }, b: { name: '真っ黒', hex: '#121317', side: 'deep' }, look: 'ほうれい線の影' },
    { a: { name: 'ミスティミント', hex: '#A8D8CA', side: 'bright' }, b: { name: 'エメラルド', hex: '#00876B', side: 'deep' }, look: '黄ぐすみ' },
  ],
};
// 決め手の組: 段の終わりで数が同じに割れた時だけ、続けて見比べる(前の組と色を重ねない)。
// 値は L*C*h で作った(tools/pair_table.py の表に載る)。
export const TIEBREAK1 = [
  { a: { name: 'アプリコット', hex: '#F2AB8B', side: 'warm' }, b: { name: 'ベビーピンク', hex: '#F6A3C2', side: 'cool' }, look: '頬の赤み' },
  { a: { name: '山吹', hex: '#FFBA3F', side: 'warm' }, b: { name: 'レモン', hex: '#EDE051', side: 'cool' }, look: '黄ぐすみ' },
  { a: { name: 'モスグリーン', hex: '#758C46', side: 'warm' }, b: { name: 'ピーコックグリーン', hex: '#00957C', side: 'cool' }, look: 'くまの濃さ' },
  { a: { name: 'ココア', hex: '#845A3C', side: 'warm' }, b: { name: 'モーヴブラウン', hex: '#885270', side: 'cool' }, look: 'ほうれい線の影' },
  { a: { name: 'ベージュゴールド', hex: '#D9B36C', side: 'warm' }, b: { name: 'プラチナ', hex: '#C9CDD4', side: 'cool' }, look: '肌のつや' },
];
export const TIEBREAK2 = {
  warm: [
    { a: { name: 'サーモン', hex: '#FF9378', side: 'bright' }, b: { name: 'レンガ', hex: '#AA503E', side: 'deep' }, look: '唇の色' },
    { a: { name: 'ライムイエロー', hex: '#DCE561', side: 'bright' }, b: { name: 'カーキ', hex: '#8D853D', side: 'deep' }, look: '黄ぐすみ' },
    { a: { name: 'アクアブルー', hex: '#3FC0D8', side: 'bright' }, b: { name: 'ペトロール', hex: '#006978', side: 'deep' }, look: 'くまの濃さ' },
  ],
  cool: [
    { a: { name: 'ローズ', hex: '#E991B2', side: 'bright' }, b: { name: 'ワイン', hex: '#892547', side: 'deep' }, look: '唇の色' },
    { a: { name: 'ベビーブルー', hex: '#A3CCE9', side: 'bright' }, b: { name: 'ネイビー', hex: '#0C3B70', side: 'deep' }, look: 'くまの濃さ' },
    { a: { name: 'ラベンダーグレー', hex: '#ABA9BB', side: 'bright' }, b: { name: 'チャコール', hex: '#3A3B40', side: 'deep' }, look: 'ほうれい線の影' },
  ],
};

// 夏(cool の bright 側)は本来「明るい・やわらか」、冬は「鮮やか・深い」。第2段の cool の組はその向きに合わせた。

export const LOOK_HINT = {
  '頬の赤み': '頬の赤みが、自然な血色に見えるのはどちら',
  '唇の色': '口紅なしでも唇の色がきれいに見えるのはどちら',
  '肌のつや': '肌にツヤが出て見えるのはどちら',
  '黄ぐすみ': '肌の黄ぐすみが目立たないのはどちら',
  'くまの濃さ': '目の下のくまが薄く見えるのはどちら',
  'ほうれい線の影': '口のまわりの影が浅く見えるのはどちら',
  'あごの影': 'フェイスラインがすっきり見えるのはどちら',
};

export const SEASONS = {
  spring: {
    label: '春', sub: '黄み・明るく澄んだ色',
    good: ['#FF8C70', '#F8AA8D', '#FFB347', '#F5D447', '#7DCB50', '#3FC7BE', '#5AA9E6', '#F7E6C4',
           '#E8594A', '#FFA07A', '#C6E07A', '#40B5A8', '#8BC6EC', '#D9A15E', '#F3EAD2', '#7A5230'],
    avoid: ['#121317', '#5C2B87', '#A0A4AE', '#C2185B', '#2F3A4A', '#6E7A3B'],
    memo: ['口紅はコーラル・サーモン・明るいオレンジ', 'チークはピーチ', 'アクセは明るい金', '白はアイボリー、黒より焦げ茶・紺'],
  },
  autumn: {
    label: '秋', sub: '黄み・深くくすんだ色',
    good: ['#B4573B', '#A8654A', '#C29A2E', '#6E7A3B', '#2F6E69', '#8C4A2F', '#D98B3A', '#5B4632',
           '#A3763D', '#7F8C3A', '#3D5A4F', '#C46A4A', '#E0B05A', '#8A3B2C', '#F0E2C4', '#4A3B2E'],
    avoid: ['#E8AAC0', '#9CC2E4', '#F7F8FB', '#C2185B', '#B7A8D7', '#121317'],
    memo: ['口紅はテラコッタ・ブリック・ベージュ系', 'チークはオレンジブラウン', 'アクセはつや消しの金', '白は生成り、黒より焦げ茶・カーキ'],
  },
  summer: {
    label: '夏', sub: '青み・明るくやわらかな色',
    good: ['#E8AAC0', '#B7A8D7', '#9CC2E4', '#A8D8CA', '#A0A4AE', '#D9839B', '#7F9CC9', '#C9C3E6',
           '#6E8FB5', '#E7C6D2', '#8FB8B0', '#B67A9A', '#F7F8FB', '#5E6B86', '#C7D6E8', '#9C6F7C'],
    avoid: ['#DD4A2C', '#C29A2E', '#B4573B', '#FFB347', '#6E7A3B', '#121317'],
    memo: ['口紅はローズ・ピンクベージュ', 'チークはローズピンク', 'アクセは銀・白金', '白はやわらかい白、黒よりチャコール・ネイビー'],
  },
  winter: {
    label: '冬', sub: '青み・鮮やかで深い色',
    good: ['#C2185B', '#5C2B87', '#1F45A8', '#00876B', '#121317', '#F7F8FB', '#C42A4E', '#E6007E',
           '#2B2E83', '#0F5E4F', '#7A0F35', '#A9AEB7', '#00A3C4', '#3B1F5C', '#E8EEF8', '#4A4F5C'],
    avoid: ['#F3EAD2', '#C29A2E', '#A8654A', '#F8AA8D', '#6E7A3B', '#B98A57'],
    memo: ['口紅は青みの赤・フューシャ', 'チークはローズレッド', 'アクセは銀・プラチナ', '白は真っ白、黒は真っ黒でも負けない'],
  },
};

export function seasonOf(base, tone) {
  if (base === 'warm') return tone === 'deep' ? 'autumn' : 'spring';
  return tone === 'deep' ? 'winter' : 'summer';
}
