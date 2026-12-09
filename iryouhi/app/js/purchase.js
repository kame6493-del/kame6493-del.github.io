// 「すべて使える版」。年額のサブスク(自動更新)と買い切りの2択。どちらを買っても開く機能は同じ(権利 unlimited)。
// アプリ版は RevenueCat(Capacitor のプラグイン)、ブラウザ版は購入できない。値段はストアの商品から読む(画面に数字を書き込まない)。
// 前に買い切りを買った人も同じ権利なので、そのまま全部使える。
const L = s => s;
export const ENTITLEMENT = 'unlimited';
const LS_KEY = 'iryouhi.owned';
const LS_EXP = 'iryouhi.ownedExp';   // 年額の時の期限(通信できない時に、期限を過ぎた古い記録で使い続けないため)
const OFFLINE_GRACE = 3 * 864e5;     // 期限から3日までは通信できなくても使える
export const PLANS = ['annual', 'lifetime'];
const PKG_TYPE = { annual: 'ANNUAL', lifetime: 'LIFETIME' };
const PKG_ID = { annual: '$rc_annual', lifetime: '$rc_lifetime' };

export function createPurchase({ cap = (typeof window !== 'undefined' ? window.Capacitor : null), config = (typeof window !== 'undefined' ? window.IR_CONFIG : null), ls = (typeof localStorage !== 'undefined' ? localStorage : null), now = () => Date.now() } = {}) {
  const P = {
    owned: false, busy: false, message: '', ready: false,
    plans: { annual: null, lifetime: null },   // { pkg, price }
    selected: 'annual',
    status: null,     // 持っている時: { kind: 'annual'|'lifetime', expires: ms|null, willRenew: bool }
    manageUrl: '',
    get price() { const p = P.plans[P.selected]; return (p && p.price) || ''; },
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
        for (const k of PLANS) {
          const pkg = list.find(p => p.packageType === PKG_TYPE[k]) || list.find(p => p.identifier === PKG_ID[k]) || null;
          P.plans[k] = pkg ? { pkg, price: (pkg.product && pkg.product.priceString) || '' } : null;
        }
        if (!P.plans[P.selected]) P.selected = PLANS.find(k => P.plans[k]) || 'annual';
        const info = await plugin().getCustomerInfo();
        apply(info);
      } catch (e) { /* 通信できない時は前回の記録のまま */ }
      P.ready = true; emit();
    },
    select(kind) { if (PLANS.includes(kind)) { P.selected = kind; P.message = ''; emit(); } },
    async buy(kind = P.selected) {
      if (!P.isApp() || P.busy) return;
      const plan = P.plans[kind];
      if (!plan || !plan.pkg) { P.message = L("ストアの商品を読み込めませんでした。少し待ってからもう一度お試しください"); emit(); return; }
      P.busy = true; P.message = ''; emit();
      try {
        const r = await plugin().purchasePackage({ aPackage: plan.pkg });
        if (apply(r)) P.message = L("すべて使える版になりました。ありがとうございます");
      } catch (e) {
        P.message = e && e.userCancelled ? L("購入をやめました") : L("購入できませんでした。時間をおいてもう一度お試しください");
      }
      P.busy = false; emit();
    },
    async restore() {
      if (!P.isApp() || P.busy) return;
      P.busy = true; P.message = ''; emit();
      try {
        const r = await plugin().restorePurchases();
        if (apply(r)) P.message = L("購入を復元しました"); else P.message = L("この端末のアカウントでは、有効な購入が見つかりませんでした");
      } catch (e) { P.message = L("購入を復元できませんでした。時間をおいてもう一度お試しください"); }
      P.busy = false; emit();
    },
  };
  function plugin() { return cap && cap.Plugins && cap.Plugins.Purchases; }
  // customerInfo から持っているかと、その形(年額か買い切りか)を読む
  function apply(r) {
    const ci = r && (r.customerInfo || r);
    if (!ci || !ci.entitlements) return false;
    if (ci.managementURL) P.manageUrl = ci.managementURL;
    const e = ci.entitlements.active && ci.entitlements.active[ENTITLEMENT];
    if (!e) { setOwned(false, null); return false; }
    const exp = e.expirationDateMillis || (e.expirationDate ? Date.parse(e.expirationDate) : null) || null;
    P.status = { kind: exp ? 'annual' : 'lifetime', expires: exp, willRenew: !!e.willRenew };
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
  return P;
}
