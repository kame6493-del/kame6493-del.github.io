// 完全版(買い切り・非消耗型)の購入。はじめての会計係の purchase.js を元に、年額のサブスクを買い切り1つに替えた。
// 商品 takken_full / 権利 takken_full / 売り場 default。アプリ版は RevenueCat(Capacitor のプラグイン)、ブラウザ版は購入できない。
// 値段はストアの商品から読む(画面に数字を書き込まない)。
export const ENTITLEMENT = 'takken_full';
export const PRODUCT = 'takken_full';
const LS_KEY = 'takken.owned';

export function createPurchase({ cap = (typeof window !== 'undefined' ? window.Capacitor : null), config = (typeof window !== 'undefined' ? window.TK_CONFIG : null), ls = (typeof localStorage !== 'undefined' ? localStorage : null) } = {}) {
  const P = {
    owned: false, busy: false, message: '', ready: false, pkg: null,
    get price() { return (P.pkg && P.pkg.product && P.pkg.product.priceString) || ''; },
    onChange: () => {},
    isApp() { return !!(cap && cap.isNativePlatform && cap.isNativePlatform() && plugin()); },
    async init() {
      try { P.owned = !!(ls && ls.getItem(LS_KEY) === '1'); } catch (e) { /* なし */ }
      if (!P.isApp()) { P.owned = P.owned && devMock(); P.ready = true; emit(); return; }
      const key = config && config.rcKeys && config.rcKeys[cap.getPlatform()];
      if (!key) { P.ready = true; emit(); return; }
      try {
        await plugin().configure({ apiKey: key });
        const off = await plugin().getOfferings();
        const list = (off && off.current && off.current.availablePackages) || [];
        P.pkg = list.find(p => p.product && p.product.identifier === PRODUCT) || list.find(p => p.packageType === 'LIFETIME') || null;
        apply(await plugin().getCustomerInfo());
      } catch (e) { /* 通信できない時は前回の記録のまま */ }
      P.ready = true; emit();
    },
    async buy() {
      if (P.busy) return;
      if (!P.isApp()) { if (devMock()) { setOwned(true); P.message = '(開発用)完全版にしました'; emit(); } return; }
      if (!P.pkg) { P.message = 'ストアの商品を読み込めませんでした。少し待ってからもう一度お試しください'; emit(); return; }
      P.busy = true; P.message = ''; emit();
      try {
        const r = await plugin().purchasePackage({ aPackage: P.pkg });
        if (apply(r)) P.message = '完全版になりました。ありがとうございます';
      } catch (e) {
        P.message = e && e.userCancelled ? '購入をやめました' : '購入できませんでした。時間をおいてもう一度お試しください';
      }
      P.busy = false; emit();
    },
    async restore() {
      if (!P.isApp() || P.busy) return;
      P.busy = true; P.message = ''; emit();
      try {
        const r = await plugin().restorePurchases();
        P.message = apply(r) ? '購入を復元しました' : 'この端末のアカウントでは、購入が見つかりませんでした';
      } catch (e) { P.message = '購入を復元できませんでした。時間をおいてもう一度お試しください'; }
      P.busy = false; emit();
    },
  };
  function plugin() { return cap && cap.Plugins && cap.Plugins.Purchases; }
  // 開発中のブラウザ(localhost)だけ、画面の確かめ用に疑似購入を使う
  function devMock() { try { return typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('dev'); } catch (e) { return false; } }
  function apply(r) {
    const ci = r && (r.customerInfo || r);
    if (!ci || !ci.entitlements) return false;
    const on = !!(ci.entitlements.active && ci.entitlements.active[ENTITLEMENT]);
    setOwned(on);
    return on;
  }
  function setOwned(v) {
    P.owned = !!v;
    try { if (!ls) return; if (v) ls.setItem(LS_KEY, '1'); else ls.removeItem(LS_KEY); } catch (e) { /* なし */ }
  }
  function emit() { try { P.onChange(P); } catch (e) { /* 画面側の失敗は無視 */ } }
  P._apply = apply;
  return P;
}
