// RevenueCat の公開キー(持ち主の OK の後に scripts/rc_setup.py で作って書く)。空の間は、アプリ版でも購入ボタンが「準備中」になる。
// get = ブラウザ版からアプリへの案内(getapp.js)。Play のクローズドテストが通ったら android.mode を 'testing' に、製品版で 'store' に。
window.KK_CONFIG = window.KK_CONFIG || { rcKeys: { ios: '', android: 'goog_YjJXbQIjwvJgEduMaGNVvNSNRpe' },
  termsUrl: 'https://yurustudio.github.io/kaikei/terms.html', privacyUrl: 'https://yurustudio.github.io/kaikei/privacy.html',
  get: { page: 'https://yurustudio.github.io/kaikei/get/',
    ios: { appId: '', mode: 'off' },
    android: { mode: 'soon', group: 'https://groups.google.com/g/AndroidClosedJP', testing: 'https://play.google.com/apps/testing/jp.kaikeigakari.app', store: 'https://play.google.com/store/apps/details?id=jp.kaikeigakari.app' } } };
