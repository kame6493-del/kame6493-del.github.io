// 用途ごとの規格。数字は notes/spec.md の公式の出どころ(2026-12-06 に見た)で確かめた物。
// head = 頭の上(髪を含む)からあごの先までの縦の長さ(mm)。top = 写真の上の端から頭の上までの余白(mm)。
// 公式に数字が無い所は guide:true(目安)にして、画面にも「目安」と出す。
// bgEdit: 'ok' 背景を整えてよい / 'caution' 加工と見られるおそれ(初めは切る)
export const USAGES = [
  {
    id: 'passport', name: 'パスポート', sub: '旅券の申請書に貼る写真', group: 'main',
    h: 45, w: 35, head: { min: 32, max: 36 }, top: { min: 2, max: 6 },
    expire: '申請日前6か月以内', bgEdit: 'caution',
    rules: ['無帽で正面を向く', '背景は無地で影がない(白がすすめられている。薄い青も可、グラデーションは不可)', '眼鏡は外すのがすすめられている', '美白・目を大きくする・ほくろを消すなどの加工は不可'],
    note: 'マイナポータルのオンライン申請は、申請の画面の中で撮る形です。このアプリの写真は紙の申請書に貼る用です。',
    src: [['外務省「パスポート申請用写真の規格」', 'https://www.mofa.go.jp/mofaj/toko/passport/ic_photo.html']],
  },
  {
    id: 'license', name: '運転免許', sub: '更新・新しく取る時に持ち込む写真', group: 'main',
    h: 30, w: 24, head: { min: 20, max: 23, guide: true }, top: { min: 2.5, max: 3.5 },
    expire: '申請前6か月以内', bgEdit: 'caution',
    rules: ['無帽・正面・上三分身(胸から上)', '背景がない(壁紙やカーテンの模様、木目は不可)', '眼鏡の反射で目が見えない物、フレームが目にかかる物は不可'],
    note: '持ち込みの写真を使える場所・曜日は都道府県で違います(東京は試験場だけ、大阪は平日の警察署など)。行く所の案内を先に確かめてください。顔の大きさは公式の数字がないため目安です。',
    src: [['警視庁「更新手続に必要なもの」', 'https://www.keishicho.metro.tokyo.lg.jp/menkyo/koshin/koshin/koshin02_2.html'], ['大阪府警察「持参写真について」', 'https://www.police.pref.osaka.lg.jp/tetsuduki/untenmenkyo/photo/menkyo_photo_jisan.html'], ['北海道警察「運転免許証用写真の基準」', 'https://www.police.pref.hokkaido.lg.jp/guide/menkyo/images/menkyo-syashin/menkyo-kijun.pdf']],
  },
  {
    id: 'mynumber', name: 'マイナンバーカード', sub: '交付申請書に貼る写真', group: 'main',
    h: 45, w: 35, head: { min: 32, max: 36 }, top: { min: 2, max: 6 },
    expire: '撮影から6か月以内', bgEdit: 'caution',
    rules: ['無帽で正面を向く', '背景に椅子などが写らず、影や柄がない(色の指定はない)', '白黒の写真も可'],
    note: 'スマホやパソコンで申請する時は、JPEG・幅と高さ480〜6000px・20KB〜7MBの画像を使います。「1枚だけ保存」の画像(縦1063×横827px)はこの範囲に入ります。',
    src: [['マイナンバーカード総合サイト「顔写真のチェックポイント」', 'https://www.kojinbango-card.go.jp/apprec/apply/facephoto/']],
  },
  {
    id: 'zairyu', name: '在留カード', sub: '出入国在留管理庁への申請', group: 'main',
    h: 40, w: 30, head: { min: 22, max: 28 }, top: { min: 2, max: 8 },
    expire: '提出の日前6か月以内', bgEdit: 'caution',
    rules: ['本人だけが写り、無帽で正面を向く', '背景(影を含む)がない', '鮮明な写真'],
    note: '',
    src: [['出入国在留管理庁「提出写真の規格」', 'https://www.moj.go.jp/isa/applications/status/photo_info_00002.html']],
  },
  {
    id: 'resume', name: '履歴書', sub: '就活・転職・アルバイト', group: 'main',
    h: 40, w: 30, head: { min: 25, max: 29, guide: true }, top: { min: 3, max: 6, guide: true },
    expire: '決まりなし(3か月以内の物が多く使われる)', bgEdit: 'ok',
    rules: ['厚生労働省の履歴書様式例の写真欄は 縦36〜40mm・横24〜30mm', '胸から上、正面', '顔の大きさや背景に公的な決まりはない'],
    note: '顔の大きさと余白は公的な決まりがないため、目安で合わせます。',
    src: [['厚生労働省 履歴書様式例', 'https://www.mhlw.go.jp/content/11600000/04.pdf']],
  },
  {
    id: 'takken', name: '宅建試験', sub: '宅地建物取引士資格試験の申込み', group: 'exam',
    h: 45, w: 35, head: { min: 32, max: 36 }, top: { min: 2, max: 6, guide: true },
    expire: 'その年の1月1日以降に撮った物', bgEdit: 'caution',
    rules: ['無帽で正面、背景(影を含む)なし', 'アプリで加工しているおそれのある写真は受け付けない', 'ネット申込みは縦900×横720px以上'],
    note: 'ネット申込みに使う時は「1枚だけ保存」の画像(縦1063×横827px)を使えます。',
    src: [['不動産適正取引推進機構 宅建試験 よくある質問', 'https://www.retio.or.jp/exam/faq/']],
  },
  {
    id: 'gyosei', name: '行政書士試験', sub: '受験願書の写真', group: 'exam',
    h: 40, w: 30, head: { min: 28, max: 32, guide: true }, top: { min: 2, max: 5, guide: true },
    expire: '願書提出前3か月以内', bgEdit: 'caution',
    rules: ['無帽・正面・上半身', '無地の背景(白・水色・グレーなど)', '顔の大きさは縦3cm程度'],
    note: '',
    src: [['行政書士試験研究センター「試験のご案内」', 'https://gyosei-shiken.or.jp/doc/guide/guide.html']],
  },
  {
    id: 'kango', name: '看護師国家試験', sub: '受験写真用台紙に貼る写真', group: 'exam',
    h: 60, w: 40, head: { min: 36, max: 42, guide: true }, top: { min: 4, max: 8, guide: true },
    expire: '出願前6か月以内', bgEdit: 'caution',
    rules: ['縦60×横40mm', '裏に撮影年月日と氏名を書いて、台紙に貼る', '顔の大きさ・背景に数字の決まりはない'],
    note: '顔の大きさは公式の数字がないため目安です。',
    src: [['厚生労働省「看護師国家試験の施行」', 'https://www.mhlw.go.jp/kouseiroudoushou/shikaku_shiken/kangoshi/']],
  },
];
export const byId = id => USAGES.find(u => u.id === id) || null;
