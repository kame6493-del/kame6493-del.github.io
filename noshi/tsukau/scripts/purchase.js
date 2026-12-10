// 「すべて使える版」の買い切り。このアプリのために書いた物(ほかのアプリの部品は使っていない)。
// - アプリ版: RevenueCat の Capacitor プラグイン(window.Capacitor.Plugins.Purchases)で、Google Play / App Store の
//   非消耗型の品を1つ買う。権利(entitlement)の名前は config.js の unlock.entitlement。
// - ブラウザ版: 買えない。アプリの案内だけ出す。
// - 値段は画面に書き込まず、ストアから返ってきた文字(priceString)をそのまま出す。
// - キー(config.js の unlock.keys)が空の間は、アプリでも「準備中」になり、何も送らない。

const STORE_KEY = 'noshi:unlock';     // 端末に覚える値: { at: 時刻, via: 'store' }
const READY = 'ready', NO_KEY = 'no-key', WEB = 'web', LOADING = 'loading';

function nativePlatform(cap) {
  try { return cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.getPlatform() : null; } catch (e) { return null; }
}

function readSaved(storage) {
  try { const v = JSON.parse(storage.getItem(STORE_KEY) || 'null'); return !!(v && v.via === 'store'); } catch (e) { return false; }
}
function writeSaved(storage, on) {
  try { on ? storage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), via: 'store' })) : storage.removeItem(STORE_KEY); } catch (e) { /* 書けない時は覚えない */ }
}

// 返ってきた顧客情報に、この権利が有効で入っているか
export function hasEntitlement(result, name) {
  const info = result && (result.customerInfo || result);
  const active = info && info.entitlements && info.entitlements.active;
  return !!(active && Object.prototype.hasOwnProperty.call(active, name));
}

// 売り場(offering)から買い切りの品を選ぶ。LIFETIME を先に、無ければ最初の1つ
export function pickLifetime(offerings) {
  const pkgs = (offerings && offerings.current && offerings.current.availablePackages) || [];
  return pkgs.find(p => p.packageType === 'LIFETIME') || pkgs[0] || null;
}

export class Unlock {
  constructor({ cap = globalThis.Capacitor, config = globalThis.NOSHI_CONFIG, storage = globalThis.localStorage } = {}) {
    this.cap = cap; this.config = (config && config.unlock) || {}; this.storage = storage;
    this.owned = storage ? readSaved(storage) : false;
    this.state = LOADING; this.price = ''; this.busy = false; this.message = '';
    this.pkg = null; this.failed = false; this.configured = false; this.listeners = new Set();
  }
  get platform() { return nativePlatform(this.cap); }
  get plugin() { return this.cap && this.cap.Plugins && this.cap.Plugins.Purchases; }
  get canBuy() { return this.state === READY && !!this.pkg && !this.busy; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  notify() { for (const fn of this.listeners) { try { fn(this); } catch (e) { /* 画面の失敗で止めない */ } } }
  setOwned(v) { this.owned = !!v; if (this.storage) writeSaved(this.storage, this.owned); }

  async start() {
    const platform = this.platform;
    const key = platform && this.config.keys && this.config.keys[platform];
    if (!platform || !this.plugin) { this.state = WEB; this.notify(); return; }
    if (!key) { this.state = NO_KEY; this.notify(); return; }
    try { await this.plugin.configure({ apiKey: key }); this.configured = true; } catch (e) { this.configured = false; }
    await this.loadProduct();
    try { this.setOwned(hasEntitlement(await this.plugin.getCustomerInfo(), this.config.entitlement)); } catch (e) { /* 通信できない時は、前に覚えた値のまま */ }
    this.state = READY; this.notify();
  }

  // ストアの品を読む。読めなかった時は failed を立てて、画面に「もう一度」を出す(黙って押せないボタンにしない)
  async loadProduct() {
    try {
      if (!this.configured) {
        const key = this.config.keys && this.config.keys[this.platform];
        await this.plugin.configure({ apiKey: key }); this.configured = true;
      }
      this.pkg = pickLifetime(await this.plugin.getOfferings());
    } catch (e) { this.pkg = null; }
    this.price = (this.pkg && this.pkg.product && this.pkg.product.priceString) || '';
    this.failed = !this.pkg;
  }

  // 「もう一度」のボタンから
  reload() {
    if (this.state !== READY || this.busy) return;
    this.busy = true; this.message = ''; this.notify();
    return this.loadProduct().finally(() => { this.busy = false; this.notify(); });
  }

  async run(job) {
    if (this.busy) return;
    this.busy = true; this.message = ''; this.notify();
    try { this.message = await job(); } finally { this.busy = false; this.notify(); }
  }

  buy() {
    return this.run(async () => {
      if (this.state !== READY || !this.pkg) return 'ストアの品を読み込めませんでした。少しおいて、もう一度押してください';
      try {
        const r = await this.plugin.purchasePackage({ aPackage: this.pkg });
        if (hasEntitlement(r, this.config.entitlement)) { this.setOwned(true); return 'すべて使える版になりました'; }
        return '購入を確かめられませんでした。「購入を戻す」を押してください';
      } catch (e) {
        return e && e.userCancelled ? '購入はしませんでした' : '購入できませんでした。時間をおいてもう一度お試しください';
      }
    });
  }

  restore() {
    return this.run(async () => {
      if (this.state !== READY) return 'アプリ版でだけ使えます';
      try {
        const r = await this.plugin.restorePurchases();
        if (hasEntitlement(r, this.config.entitlement)) { this.setOwned(true); return '購入を戻しました'; }
        return 'このストアのアカウントでは、購入が見つかりませんでした';
      } catch (e) { return '購入を戻せませんでした。時間をおいてもう一度お試しください'; }
    });
  }
}

export const UNLOCK_STATE = { READY, NO_KEY, WEB, LOADING };
