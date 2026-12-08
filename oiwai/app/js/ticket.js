// 「ぜんぶ使えるチケット」(700円・買い切り)。はじめてのおいわい用に書いた。
// 中身: Capacitor の RevenueCat プラグイン(Capacitor.Plugins.Purchases)に、買う・戻す・確かめるの3つだけを頼む。
// ブラウザ版では買えない(アプリの案内を出すだけ)。支払いの中身はストアの画面の中で済み、このアプリは見ない。
// 値段は書き込まない。ストアが返す表示の文字を使う。

const SAVE_AT = 'oiwai:ticket';

export class Ticket {
  constructor({ keys, sku, right }, env = {}) {
    this.keys = keys || {};
    this.sku = sku;
    this.right = right;
    this.cap = env.cap ?? globalThis.Capacitor;
    this.box = env.box ?? globalThis.localStorage;
    this.status = 'idle'; // idle → asking → ready | noshop | browser | nokey
    this.label = '';      // 値段の表示(ストアから)
    this.message = '';
    this.busy = false;
    this.have = this.#recall();
    this.watchers = [];
    this.offer = null;
  }

  #recall() {
    try { return (JSON.parse(this.box?.getItem(SAVE_AT) || 'null') || {}).right === this.right; } catch { return false; }
  }
  #keep(yes) {
    this.have = yes;
    try {
      if (yes) this.box?.setItem(SAVE_AT, JSON.stringify({ right: this.right, at: Date.now() }));
      else this.box?.removeItem(SAVE_AT);
    } catch { /* 覚えられなくても続ける */ }
  }
  #tell() { for (const w of this.watchers) { try { w(this); } catch (e) { console.warn(e); } } }
  get #rc() { return this.cap?.Plugins?.Purchases || null; }
  get #onDevice() { try { return !!this.cap?.isNativePlatform?.(); } catch { return false; } }

  // 返事(customerInfo か、それを包んだ物)の中で権利が生きているか
  static rightIsLive(answer, right) {
    const info = answer?.customerInfo ?? answer;
    const e = info?.entitlements?.all?.[right] ?? info?.entitlements?.active?.[right];
    return !!e && e.isActive === true;
  }

  // 売り場から品を拾う: 売り場の lifetime の枠 → sku が同じ物
  static pickOffer(offerings, sku) {
    const cur = offerings?.current;
    if (!cur) return null;
    if (cur.lifetime) return cur.lifetime;
    return (cur.availablePackages || []).find((p) => p?.product?.identifier === sku) || null;
  }

  watch(fn) { this.watchers.push(fn); return () => { this.watchers = this.watchers.filter((w) => w !== fn); }; }

  async open() {
    if (!this.#onDevice || !this.#rc) { this.status = 'browser'; this.#tell(); return this; }
    const key = this.keys[this.cap.getPlatform()];
    if (!key) { this.status = 'nokey'; this.#tell(); return this; }
    this.status = 'asking'; this.#tell();
    try {
      await this.#rc.configure({ apiKey: key });
      const [offs, info] = await Promise.all([this.#rc.getOfferings(), this.#rc.getCustomerInfo()]);
      this.offer = Ticket.pickOffer(offs, this.sku);
      this.label = this.offer?.product?.priceString || '';
      this.#keep(Ticket.rightIsLive(info, this.right));
      this.status = this.offer ? 'ready' : 'noshop';
    } catch (e) {
      console.warn('ticket', e);
      this.status = 'noshop'; // 前に覚えた「持っている」はそのまま使える
    }
    this.#tell();
    return this;
  }

  async #step(work) {
    if (this.busy) return;
    this.busy = true; this.message = ''; this.#tell();
    try { this.message = await work(); } finally { this.busy = false; this.#tell(); }
  }

  buy() {
    return this.#step(async () => {
      if (this.status !== 'ready') return 'いまは購入の画面を開けません。通信を確かめてから、もう一度どうぞ。';
      try {
        const res = await this.#rc.purchasePackage({ aPackage: this.offer });
        if (Ticket.rightIsLive(res, this.right)) { this.#keep(true); return 'ありがとうございます。すべての機能が使えるようになりました。'; }
        return '購入を確かめられませんでした。「購入を復元」をお試しください。';
      } catch (e) {
        if (e?.userCancelled || e?.code === '1' || e?.code === 1) return '';
        return '購入が完了しませんでした。少し時間をおいてお試しください。';
      }
    });
  }

  bringBack() {
    return this.#step(async () => {
      if (this.status === 'browser' || this.status === 'nokey') return '';
      try {
        const ok = Ticket.rightIsLive(await this.#rc.restorePurchases(), this.right);
        this.#keep(ok);
        return ok ? '前の購入が見つかりました。すべての機能が使えます。' : 'このアカウントの購入は見つかりませんでした。';
      } catch { return '確かめられませんでした。少し時間をおいてお試しください。'; }
    });
  }
}
