// 用途と宗派から、表書き・水引・墨・のしを決める。一般的な例。地域や家で違う時がある。
// 出典は notes/sources.md の 5(All About 吉川美津子 2022 ほか)。

export const OCCASIONS = [
  { id: 'funeral', label: 'お通夜・お葬式', needsFaith: true },
  { id: 'memorial', label: '法事(四十九日から)', needsFaith: false },
  { id: 'wedding', label: '結婚のお祝い', needsFaith: false },
  { id: 'birth', label: '出産のお祝い', needsFaith: false },
  { id: 'school', label: '入学・就職のお祝い', needsFaith: false },
  { id: 'visit', label: 'お見舞い', needsFaith: false },
  { id: 'otoshidama', label: 'お年玉', needsFaith: false },
  { id: 'envelope', label: '書類を送る封筒', needsFaith: false },
];

export const FAITHS = [
  { id: 'buddhist', label: '仏式' },
  { id: 'shin', label: '浄土真宗' },
  { id: 'shinto', label: '神式' },
  { id: 'christian', label: 'キリスト教' },
  { id: 'unknown', label: '分からない' },
];

const R = (omote, alts, mizuhiki, ink, noshi, bag, note = '') => ({ omote, alts, mizuhiki, ink, noshi, bag, note });

// ink: 'usuzumi' 薄墨 / 'koi' 濃い墨
export function decide(occasion, faith = 'unknown') {
  switch (occasion) {
    case 'funeral':
      switch (faith) {
        case 'buddhist': return R('御霊前', ['御香典', '御香料'], '黒白か双銀の結び切り', 'usuzumi', false, 'fushugi');
        case 'shin': return R('御仏前', ['御香典'], '黒白か双銀の結び切り', 'usuzumi', false, 'fushugi', '浄土真宗では亡くなってすぐ仏になると考えるため、お葬式でも御仏前と書きます');
        case 'shinto': return R('御玉串料', ['御榊料', '御神前', '御霊前'], '黒白か双銀の結び切り', 'usuzumi', false, 'fushugi');
        case 'christian': return R('御花料', ['お花料', '御ミサ料'], '水引なし(白無地か、十字・百合の柄の袋)', 'usuzumi', false, 'fushugi', '御ミサ料はカトリックだけです(プロテスタントでは使いません)');
        default: return R('御霊前', ['御香典'], '黒白の結び切り(蓮の柄の無い袋)', 'usuzumi', false, 'fushugi', '宗教が分からない時は御霊前が多く使われます。仏式と分かっていれば御香典(御香奠)は浄土真宗でも失礼になりません。蓮の柄の袋は仏式だけなので避けます');
      }
    case 'memorial':
      return R('御仏前', ['御供物料'], '黒白か双銀の結び切り(黄白の地域もあります)', 'koi', false, 'fushugi', '四十九日からは濃い墨で書くのが一般的です');
    case 'wedding':
      return R('寿', ['御結婚御祝', '御祝'], '紅白か金銀の結び切り(あわじ結び)', 'koi', true, 'shugi', '結び切りは「一度きり」の意味。蝶結びの袋は使いません');
    case 'birth':
      return R('御出産御祝', ['御祝', '祝 御出産'], '紅白の蝶結び', 'koi', true, 'shugi');
    case 'school':
      return R('御入学御祝', ['御就職御祝', '御祝'], '紅白の蝶結び', 'koi', true, 'shugi');
    case 'visit':
      return R('御見舞', ['お見舞'], '白い封筒(紅白の結び切りでも)', 'koi', false, 'envelope_white', '紅白の蝶結びは「くり返す」になるので使いません');
    case 'otoshidama':
      return R('お年玉', ['おとしだま'], 'ぽち袋', 'koi', false, 'pochi', '表に渡す子の名前、裏に自分の名前を書きます');
    case 'envelope':
      return R('', [], '', 'koi', false, 'naga3');
    default:
      return null;
  }
}

export const INK_LABEL = { usuzumi: '薄墨(うすずみ)', koi: '濃い墨' };

// 袋・封筒の寸法(mm)。のし袋は規格が無く品ごとに違うので、使う人が測った値に替えられる。
export const BAGS = {
  shugi: { label: '祝儀袋の外包み', w: 115, h: 185, fixed: false },
  fushugi: { label: '不祝儀袋の外包み', w: 115, h: 185, fixed: false },
  naka: { label: '中袋', w: 85, h: 165, fixed: false },
  pochi: { label: 'ぽち袋', w: 60, h: 95, fixed: false },
  envelope_white: { label: '白い封筒(長形4号)', w: 90, h: 205, fixed: true },
  naga3: { label: '長形3号', w: 120, h: 235, fixed: true },
  naga4: { label: '長形4号', w: 90, h: 205, fixed: true },
  kaku2: { label: '角形2号', w: 240, h: 332, fixed: true },
  kakuA4: { label: '角形A4号', w: 228, h: 312, fixed: true },
};
