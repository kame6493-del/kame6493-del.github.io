// 「すべて使える版」= 年額のサブスク(自動更新)。権利は unlimited、売り場 default の $rc_annual。
// アプリ版は RevenueCat(Capacitor のプラグイン)、ブラウザ版は購入できない。値段はストアの商品から読む(画面に数字を書き込まない)。
// 医療費控除の purchase.js を元に、年額だけにして書き直した(買い切りは無い)。
export const ENTITLEMENT = 'unlimited';
const LS_KEY = 'kaikei.owned';
const LS_EXP = 'kaikei.ownedExp';   // 期限(通信できない時に、期限を過ぎた古い記録で使い続けないため)
const OFFLINE_GRACE = 3 * 864e5;    // 期限から3日までは通信できなくても使える

export function createPurchase({ cap = (typeof window !== 'undefined' ? window.Capacitor : null), config = (typeof window !== 'undefined' ? window.KK_CONFIG : null), ls = (typeof localStorage !== 'undefined' ? localStorage : null), now = () => Date.now() } = {}) {
  const P = {
    owned: false, busy: false, message: '', ready: false,
    annual: null,     // { pkg, price }
    status: null,     // { expires: ms|null, willRenew: bool }
    manageUrl: '',
    get price() { return (P.annual && P.annual.price) || ''; },
    onChange: () => {},
    isApp() { return !!(cap && cap.isNativePlatform && cap.isNativePlatform() && plugin()); },
    async init() {
      try {
        P.owned = !!(ls && ls.getItem(LS_KEY) === '1');
        const exp = ls && Number(ls.getItem(LS_EXP));
        if (P.owned && exp && now() > exp + OFFLINE_GRACE) P.owned = false;
      } catch (e) { /* なし */ }
      if (!P.isApp()) { P.ready = true; emit(); return; }
      const key = config && config.rcKeys && config.rcKeys[cap.getPlatform()];
      if (!key) { P.ready = true; emit(); return; }
      try {
        await plugin().configure({ apiKey: key });
        const off = await plugin().getOfferings();
        const list = (off && off.current && off.current.availablePackages) || [];
        const pkg = list.find(p => p.packageType === 'ANNUAL') || list.find(p => p.identifier === '$rc_annual') || null;
        P.annual = pkg ? { pkg, price: (pkg.product && pkg.product.priceString) || '' } : null;
        apply(await plugin().getCustomerInfo());
      } catch (e) { /* 通信できない時は前回の記録のまま */ }
      P.ready = true; emit();
    },
    async buy() {
      if (!P.isApp() || P.busy) return;
      if (!P.annual || !P.annual.pkg) { P.message = 'ストアの商品を読み込めませんでした。少し待ってからもう一度お試しください'; emit(); return; }
      P.busy = true; P.message = ''; emit();
      try {
        const r = await plugin().purchasePackage({ aPackage: P.annual.pkg });
        if (apply(r)) P.message = 'すべて使える版になりました。ありがとうございます';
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
        P.message = apply(r) ? '購入を復元しました' : 'この端末のアカウントでは、有効な購入が見つかりませんでした';
      } catch (e) { P.message = '購入を復元できませんでした。時間をおいてもう一度お試しください'; }
      P.busy = false; emit();
    },
  };
  function plugin() { return cap && cap.Plugins && cap.Plugins.Purchases; }
  function apply(r) {
    const ci = r && (r.customerInfo || r);
    if (!ci || !ci.entitlements) return false;
    if (ci.managementURL) P.manageUrl = ci.managementURL;
    const e = ci.entitlements.active && ci.entitlements.active[ENTITLEMENT];
    if (!e) { setOwned(false, null); return false; }
    const exp = e.expirationDateMillis || (e.expirationDate ? Date.parse(e.expirationDate) : null) || null;
    P.status = { expires: exp, willRenew: !!e.willRenew };
    setOwned(true, exp);
    return true;
  }
  function setOwned(v, exp) {
    P.owned = !!v; if (!v) P.status = null;
    try {
      if (!ls) return;
      if (v) ls.setItem(LS_KEY, '1'); else ls.removeItem(LS_KEY);
      if (v && exp) ls.setItem(LS_EXP, String(exp)); else ls.removeItem(LS_EXP);
    } catch (e) { /* なし */ }
  }
  function emit() { try { P.onChange(P); } catch (e) { /* 画面側の失敗は無視 */ } }
  P._apply = apply; // 試験用
  return P;
}
