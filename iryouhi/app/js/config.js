// RevenueCat の公開キー(scripts/rc_setup.py が書く)。まだ無い時はアプリ版でも購入ボタンが「準備中」になる
// get = ブラウザ版からアプリへの案内(www/js/getapp.js)。Play のクローズドテストが通ったら android.mode を 'testing' に、
// 製品版に出たら 'store' に替える。iOS はまだ無いので 'off'(出したら appId を入れて 'auto')。
window.IR_CONFIG = window.IR_CONFIG || { rcKeys: { android: 'goog_OxVpXAWrluExNfEQBcOFUfzDmcP' }, playUrl: 'https://play.google.com/store/apps/details?id=jp.iryouhi.matome', ntaForm: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm',
  get: { page: 'https://yurustudio.github.io/iryouhi/get/',
    ios: { appId: '', mode: 'off' },
    android: { mode: 'soon', group: 'https://groups.google.com/g/AndroidClosedJP', testing: 'https://play.google.com/apps/testing/jp.iryouhi.matome', store: 'https://play.google.com/store/apps/details?id=jp.iryouhi.matome' } } };
