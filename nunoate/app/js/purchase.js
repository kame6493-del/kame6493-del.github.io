// 買い切り1品で「すべての機能」を開く。RevenueCat の Capacitor プラグイン(Capacitor.Plugins.Purchases)を、
// 入っていれば使う。キーは空のまま(登録は持ち主の OK の後)。空の間は買えない状態を返すだけで、何も送らない。
//
// 使い方(app.js から):
//   await passSetup();            // 起動時に1回
//   passIsOpen()                  // いま開いているか
//   await passBuy() / passRestore()  → { ok, why }
//   passListen(fn)                // 開いた・閉じたが変わった時に fn(open)

const PASS_KEYS = { android: 'goog_oWvDHDloAoFKXGZvCxnVkqqmisM', ios: '' };      // RevenueCat の公開キー(空のまま)
const PASS_SKU = 'nunoate_unlimited';            // 品の id(案)
const PASS_RIGHT = 'unlimited';                  // 権利の id(案)
const KEEP = 'nunoate.pass';                     // 端末に覚える: {"sku":..., "seenAt":...}

const listeners = new Set();
let open = false;
let plug = null;          // Purchases プラグイン(無ければ null)
let configured = false;

function remember(on) {
  try {
    if (on) localStorage.setItem(KEEP, JSON.stringify({ sku: PASS_SKU, seenAt: new Date().toISOString() }));
    else localStorage.removeItem(KEEP);
  } catch (_) { /* 保存できない端末でも続ける */ }
}
function recalled() {
  try { return JSON.parse(localStorage.getItem(KEEP) || 'null')?.sku === PASS_SKU; } catch (_) { return false; }
}
function setOpen(v) {
  const was = open; open = !!v; remember(open);
  if (was !== open) listeners.forEach(fn => { try { fn(open); } catch (_) { /* 画面の失敗はここで止める */ } });
}
function platformKey() {
  const p = globalThis.Capacitor?.getPlatform?.();
  return p === 'android' ? PASS_KEYS.android : p === 'ios' ? PASS_KEYS.ios : '';
}
// customerInfo のどこかに権利が active で入っているか
function rightIn(info) {
  const ci = info?.customerInfo ?? info;
  return Boolean(ci?.entitlements?.active?.[PASS_RIGHT]);
}

export function passIsOpen() { return open; }
export function passListen(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// 'native' = 買える / 'nokey' = アプリだがキーが空 / 'web' = ブラウザ版
export function passWhere() {
  if (!globalThis.Capacitor?.isNativePlatform?.()) return 'web';
  return platformKey() && plug ? 'native' : 'nokey';
}

export async function passSetup() {
  open = recalled();                       // まずは前に覚えた状態で画面を出す
  plug = globalThis.Capacitor?.Plugins?.Purchases ?? null;
  const key = platformKey();
  if (!plug || !key) return passWhere();
  try {
    await plug.configure({ apiKey: key });
    configured = true;
    setOpen(rightIn(await plug.getCustomerInfo()));
  } catch (_) { /* つながらない時は覚えた状態のまま */ }
  return passWhere();
}

export async function passBuy() {
  if (!configured) return { ok: false, why: passWhere() };
  try {
    const offers = await plug.getOfferings();
    const pkgs = offers?.current?.availablePackages ?? [];
    const pkg = pkgs.find(p => p.product?.identifier === PASS_SKU) ?? pkgs.find(p => p.packageType === 'LIFETIME') ?? pkgs[0];
    if (!pkg) return { ok: false, why: 'noitem' };
    const r = await plug.purchasePackage({ aPackage: pkg });
    setOpen(rightIn(r));
    return { ok: open, why: open ? '' : 'notgranted' };
  } catch (e) {
    return { ok: false, why: e?.userCancelled || e?.code === '1' ? 'cancel' : 'error' };
  }
}

export async function passRestore() {
  if (!configured) return { ok: false, why: passWhere() };
  try {
    setOpen(rightIn(await plug.restorePurchases()));
    return { ok: open, why: open ? '' : 'none' };
  } catch (_) {
    return { ok: false, why: 'error' };
  }
}
