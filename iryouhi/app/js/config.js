// RevenueCat の公開キー(scripts/rc_setup.py が書く)。まだ無い時はアプリ版でも購入ボタンが「準備中」になる
// get = ブラウザ版からアプリへの案内(www/js/getapp.js)。Play のクローズドテストが通ったら android.mode を 'testing' に、
// 製品版に出たら 'store' に替える。iOS は 12/11 に 1.0 が公開されたので 'on'(App Store の検索 API に頼らずボタンを出す)。
window.IR_CONFIG = window.IR_CONFIG || { rcKeys: { ios: 'appl_ryWlPpjoEHCKVGHHvfillHudHhC', android: 'goog_OxVpXAWrluExNfEQBcOFUfzDmcP' }, playUrl: 'https://play.google.com/store/apps/details?id=jp.iryouhi.matome&referrer=utm_source%3Diryouhi%26utm_medium%3Dweb%26utm_campaign%3Dapp', ntaForm: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm',
  get: { page: 'https://yurustudio.github.io/iryouhi/get/',
    ios: { appId: '6843886393', mode: 'on' },
    android: { mode: 'testing', group: 'https://groups.google.com/g/AndroidClosedJP', testing: 'https://play.google.com/apps/testing/jp.iryouhi.matome', store: 'https://play.google.com/store/apps/details?id=jp.iryouhi.matome' } } };
