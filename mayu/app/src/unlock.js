// 買い切りで「ほかの型と細かい調整」をひらく。ストアの購入は RevenueCat の Capacitor 部品(Purchases)を通す。
// 品: mayu_unlimited(買い切り)/ 権利: unlimited。値段はストアから読んだ文字(priceString)だけを出す。
// サブスク・無料体験・広告は無い。購入の記録は端末にも控え、通信できない時はその控えで判断する。
import { STORE_KEYS } from './storekeys.js';

const RIGHT = 'unlimited';
const MEMO = 'mayu-guide.unlocked';

const nativeCap = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ? window.Capacitor : null;
const rc = () => { const c = nativeCap(); return c && c.Plugins ? c.Plugins.Purchases : null; };
const hasRight = res => {
  const info = res && (res.customerInfo || res);
  return Boolean(info && info.entitlements && info.entitlements.active && info.entitlements.active[RIGHT]);
};

export class Unlock {
  constructor() {
    this.open = localStorage.getItem(MEMO) === '1';
    this.priceText = '';
    this.pack = null;
    this.working = false;
    this.note = '';
    this.listeners = new Set();
  }
  get canBuy() { return Boolean(rc() && this.keyFor()); }
  keyFor() { const c = nativeCap(); return c ? STORE_KEYS[c.getPlatform()] || '' : ''; }
  watch(fn) { this.listeners.add(fn); fn(this); }
  tell() { for (const fn of this.listeners) { try { fn(this); } catch (e) { /* 画面の側の失敗は無視 */ } } }
  remember(v) {
    this.open = Boolean(v);
    if (v) localStorage.setItem(MEMO, '1'); else localStorage.removeItem(MEMO);
  }

  async start() {
    if (!this.canBuy) { this.tell(); return; }
    const p = rc();
    try {
      await p.configure({ apiKey: this.keyFor() });
      const offers = await p.getOfferings();
      const packs = (offers && offers.current && offers.current.availablePackages) || [];
      this.pack = packs.find(x => x.packageType === 'LIFETIME') || packs[0] || null;
      this.priceText = this.pack && this.pack.product ? this.pack.product.priceString || '' : '';
      this.remember(hasRight(await p.getCustomerInfo()));
    } catch (e) { /* 通信できない時は控えのまま */ }
    this.tell();
  }

  async buy() {
    if (!this.canBuy || this.working) return;
    if (!this.pack) { this.note = 'ストアの品を読み込めませんでした。少し待ってからもう一度お試しください。'; this.tell(); return; }
    this.working = true; this.note = ''; this.tell();
    try {
      const res = await rc().purchasePackage({ aPackage: this.pack });
      if (hasRight(res)) { this.remember(true); this.note = 'ほかの型と調整がひらきました。'; }
    } catch (e) {
      this.note = e && e.userCancelled ? '購入をやめました。' : '購入できませんでした。時間をおいてもう一度お試しください。';
    }
    this.working = false; this.tell();
  }

  async restore() {
    if (!this.canBuy || this.working) return;
    this.working = true; this.note = ''; this.tell();
    try {
      const res = await rc().restorePurchases();
      if (hasRight(res)) { this.remember(true); this.note = '購入を戻しました。'; }
      else this.note = 'このストアのアカウントでは、購入が見つかりませんでした。';
    } catch (e) { this.note = '購入を戻せませんでした。時間をおいてもう一度お試しください。'; }
    this.working = false; this.tell();
  }
}
