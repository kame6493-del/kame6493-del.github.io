// RevenueCat の公開キー(scripts/rc_setup.py が書く)。Play の参加ページ
// get = ブラウザ版からアプリへの案内(www/js/getapp.js)。iOS は 'auto' なら App Store の検索 API で公開を確かめてからボタンを出す。
// Android が製品版に出たら android.mode を 'store' に替える。
window.SP_CONFIG = window.SP_CONFIG || { rcKeys: { android: 'goog_nmHFIAWwdfdlHWnNhvGvMTUeELB', ios: 'appl_cKQDFXiFRwRwcBvsFYDpQVNPNqd' }, freeExports: 1, playUrl: 'https://play.google.com/apps/testing/jp.shoumeishashin.app',
  get: { page: 'https://yurustudio.github.io/shoumei/get/',
    ios: { appId: '6843836303', mode: 'auto' },
    android: { mode: 'testing', group: 'https://groups.google.com/g/AndroidClosedJP', testing: 'https://play.google.com/apps/testing/jp.shoumeishashin.app', store: 'https://play.google.com/store/apps/details?id=jp.shoumeishashin.app' } } };
