// RevenueCat の公開キー(秘密ではない)。空の間は、アプリ版でも購入ボタンが「準備中」になる。
// get = ブラウザ版からアプリへの案内(getapp.js)。Play のクローズドテストが通ったら android.mode を 'testing' に、製品版で 'store' に。
// withdrawn = 誤りの報告で確かめて、出題から外した問題の ID の一覧(版の提出を待たずに外すため、サイトから読む)
window.TK_CONFIG = window.TK_CONFIG || {
  rcKeys: { ios: '', android: 'goog_mKTVLtizfKOSxJcmMOMMgFhGrLG' },
  site: 'https://yurustudio.github.io/takken/',
  privacyUrl: 'https://yurustudio.github.io/takken/privacy.html',
  withdrawnUrl: 'https://yurustudio.github.io/takken/data/withdrawn.json',
  examDate: '2027-10-17',
  get: { page: 'https://yurustudio.github.io/takken/get/',
    ios: { appId: '', mode: 'off' },
    android: { mode: 'soon', group: 'https://groups.google.com/g/AndroidClosedJP', testing: 'https://play.google.com/apps/testing/jp.joubun.takken', store: 'https://play.google.com/store/apps/details?id=jp.joubun.takken' } },
};
