// 買い切りの設定とアプリの案内。キーは空(RevenueCat・ストアの登録は持ち主の OK の後)。
// unlock.keys は { android: 'goog_…', ios: 'appl_…' } の形で入れる。
window.NOSHI_CONFIG = window.NOSHI_CONFIG || {
  unlock: { keys: { android: 'goog_KpDaAXuRpsyHnlMIhumHMENLENy', ios: 'appl_uIoGIkMiSqrVHURWvfhSnuqXMfu' }, entitlement: 'unlimited', product: 'noshi_unlimited' },
  apps: { android: '', ios: '' },
};
// 無料で使える所と、すべて使える版で開く所(notes/spec.md の 8)
export const PAID = { tabs: ['nakaF', 'nakaB', 'envelope'], multiNames: true, company: true };
