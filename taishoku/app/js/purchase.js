// 「すべて使える版」(買い切り)の売り場。退職の手続きとお金のために書いた物。
//
// 作り:
//   売り場の様子は1つの値 state.phase で持つ。
//     'web'      … ブラウザ版。買えない(アプリの案内だけ)
//     'nokey'    … アプリ版だがキーが空。何も送らず「準備中」
//     'loading'  … ストアに問い合わせ中
//     'open'     … 品が見つかって買える
//     'closed'   … 品が見つからない・ストアにつながらない
//   変わるたびに EventTarget で 'change' を出す。画面はそれを聞いて描き直す。
//   持っているかどうかは、ストアの返事(権利 entitlement)で決める。端末には最後に確かめた結果だけを覚える。
//
// 支払いの中身(カードなど)はストアと RevenueCat の画面の中で済み、このアプリは見ない・送らない。
// 値段は書き込まず、ストアが返す表示用の文字(priceString)をそのまま出す。
// キーと品の名前は js/config.js の TAISHOKU_CONFIG.shop。キーは空のまま(登録は持ち主の OK の後)。

const MEMO = 'taishoku.shop.v1';

function readMemo(store) {
  try { return JSON.parse(store.getItem(MEMO) || '{}'); } catch (e) { return {}; }
}
function writeMemo(store, memo) {
  try { store.setItem(MEMO, JSON.stringify(memo)); } catch (e) { /* 覚えられなくても動く */ }
}

// ストアの返事の中に、この権利が「有効」で入っているか
export function entitled(reply, entitlementId) {
  const info = reply && reply.customerInfo ? reply.customerInfo : reply;
  const act = info && info.entitlements ? info.entitlements.active : null;
  return !!(act && act[entitlementId] && act[entitlementId].isActive !== false);
}

// 品を選ぶ: 決めた品の ID と同じ物 → 無ければ買い切り(LIFETIME)の物
export function choosePackage(offerings, productId) {
  const all = [];
  const cur = offerings && offerings.current;
  if (cur && cur.availablePackages) all.push(...cur.availablePackages);
  const byId = all.find((p) => p.product && p.product.identifier === productId);
  if (byId) return byId;
  return all.find((p) => p.packageType === 'LIFETIME') || null;
}

export function createShop({
  cap = globalThis.Capacitor,
  conf = (globalThis.TAISHOKU_CONFIG || {}).shop || {},
  store = globalThis.localStorage,
  loc = globalThis.location,
} = {}) {
  const events = new EventTarget();
  const memo = store ? readMemo(store) : {};
  const state = {
    phase: 'loading',
    owned: memo.owned === true,
    priceText: '',
    note: '',
    working: false,
  };
  let pkg = null;

  const native = () => { try { return !!(cap && cap.isNativePlatform && cap.isNativePlatform()); } catch (e) { return false; } };
  const rc = () => cap && cap.Plugins ? cap.Plugins.Purchases : null;
  const changed = () => events.dispatchEvent(new Event('change'));
  const remember = (owned) => {
    state.owned = owned;
    if (store) writeMemo(store, { owned, checkedAt: new Date().toISOString() });
  };

  async function start() {
    if (!native() || !rc()) { state.phase = 'web'; changed(); return state; }
    const key = conf.apiKey ? conf.apiKey[cap.getPlatform()] : '';
    if (!key) { state.phase = 'nokey'; changed(); return state; }
    state.phase = 'loading'; changed();
    try {
      await rc().configure({ apiKey: key });
      pkg = choosePackage(await rc().getOfferings(), conf.productId);
      state.priceText = pkg && pkg.product ? pkg.product.priceString || '' : '';
      remember(entitled(await rc().getCustomerInfo(), conf.entitlement));
      state.phase = pkg ? 'open' : 'closed';
    } catch (e) {
      // つながらない時は前に覚えた値のまま使える
      state.phase = 'closed';
    }
    changed();
    return state;
  }

  async function run(job) {
    if (state.working) return;
    state.working = true; state.note = ''; changed();
    try { await job(); } finally { state.working = false; changed(); }
  }

  const buy = () => run(async () => {
    if (state.phase !== 'open' || !pkg) { state.note = '今は購入できません。通信を確かめて、あとでもう一度お試しください。'; return; }
    try {
      const r = await rc().purchasePackage({ aPackage: pkg });
      if (entitled(r, conf.entitlement)) { remember(true); state.note = '購入ありがとうございます。すべての機能が使えます。'; }
    } catch (e) {
      state.note = e && e.userCancelled ? '' : '購入が終わりませんでした。時間をおいてもう一度お試しください。';
    }
  });

  const restore = () => run(async () => {
    if (state.phase === 'web' || state.phase === 'nokey') return;
    try {
      const ok = entitled(await rc().restorePurchases(), conf.entitlement);
      remember(ok);
      state.note = ok ? '前の購入を見つけました。すべての機能が使えます。' : 'このアカウントでの購入は見つかりませんでした。';
    } catch (e) { state.note = '確かめられませんでした。時間をおいてもう一度お試しください。'; }
  });

  return {
    state,
    unlocked: () => state.owned,
    start, buy, restore,
    on: (fn) => events.addEventListener('change', fn),
  };
}
