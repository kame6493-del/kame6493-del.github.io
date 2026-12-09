// ブラウザ版からアプリ版へ移ってもらう案内(端末で出し分け)。アプリの中(Capacitor)では使わない。
// 設定は config.js の get: { page, ios: { appId, mode }, android: { mode, group, testing, store } }
//   ios.mode: 'auto' = App Store の検索 API で公開を確かめてからボタンを出す / 'on' = 出す / 'review' = 審査中の文 / 'off' = 準備中の文
//   android.mode: 'store' = Play のページ / 'testing' = グループ→テスト参加の2段 / 'soon' = 近日の文
// 値段・「無料」は書かない。値段はアプリの中でストアから読む。
// 正本は /common/getapp.js(サイト)。各アプリの app/js/getapp.js と、アプリの正本の www/js/getapp.js は写し(tools/sync_getapp.py で写す)。
// ストアのリンクには出どころの印を自動で付ける(ios_release/tools/tag_store_links.py と同じ形):
//   App Store: pt=129523583&ct=web_<フォルダ>_<ページ>&mt=8 / Play: referrer=utm_source=<フォルダ>&utm_medium=web&utm_campaign=<ページ>
//   アプリの中(Capacitor)では付けない。押した数は /common/gc-events.js がリンク先で数えるので、ここでは数えない。
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function platform(nav = (typeof navigator !== 'undefined' ? navigator : {}), loc = (typeof location !== 'undefined' ? location : null)) {
  const q = loc && new URLSearchParams(loc.search).get('pf');
  if (q === 'ios' || q === 'android' || q === 'pc') return q; // 試験・確かめ用
  const ua = nav.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'pc';
}

export const appStoreUrl = id => `https://apps.apple.com/jp/app/id${id}`;

const PT = '129523583';
const clean = (x, keepHyphen) => {
  let v = String(x).toLowerCase();
  v = keepHyphen ? v.replace(/[^a-z0-9_\-]/g, '_') : v.replace(/-/g, '_').replace(/[^a-z0-9_]/g, '_');
  return v.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
};
// ページの場所から、サイト(先頭のフォルダ)と短いページ名を決める。番号だけの段と index.html は落とし、最大2段
export function sitePage(pathname = (typeof location !== 'undefined' ? location.pathname : '/')) {
  const parts = pathname.split('/').filter(Boolean);
  const site = parts.length > 1 || (parts.length === 1 && !/\.html?$/i.test(parts[0])) ? parts.shift() : 'home';
  let hadId = false;
  const segs = [];
  for (let p of parts) {
    if (/^index\.html?$/i.test(p)) continue;
    p = p.replace(/\.html?$/i, '');
    if (/^[a-z]?\d+(?:-[a-z]?\d+)*$/i.test(p)) { hadId = true; continue; }
    segs.push(p);
  }
  const page = segs.slice(0, 2).join('_') || (hadId ? 'item' : 'top');
  return { site, page };
}
const isNative = () => { try { const C = globalThis.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); } catch (e) { return false; } };
// ストアの URL に印を付ける(付いていれば、そのまま)
export function tagStore(url, sp = sitePage()) {
  if (!url || isNative()) return url;
  const low = url.toLowerCase();
  const join = (u, q) => { const [b, h] = u.split('#'); return b + (b.includes('?') ? '&' : '?') + q + (h !== undefined ? '#' + h : ''); };
  if (low.includes('play.google.com/store/apps/details') && !/[?&]referrer=/.test(low))
    return join(url, `referrer=utm_source%3D${clean(sp.site, true)}%26utm_medium%3Dweb%26utm_campaign%3D${clean(sp.page, true)}`);
  if (low.includes('apps.apple.com') && !/[?&]ct=/.test(low))
    return join(url, `${/[?&]pt=/.test(low) ? '' : `pt=${PT}&`}ct=${('web_' + clean(sp.site, false) + '_' + clean(sp.page, false)).slice(0, 100).replace(/_+$/, '')}&mt=8`);
  return url;
}

// App Store に出ているか(検索 API は CORS 可)。結果は1回だけ聞いて覚える
const live = {};
export function iosLive(id, fetchFn = (typeof fetch !== 'undefined' ? fetch : null)) {
  if (!id || !fetchFn) return Promise.resolve(false);
  if (!live[id]) live[id] = fetchFn(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=jp`)
    .then(r => r.json()).then(j => !!(j && j.resultCount > 0)).catch(() => false);
  return live[id];
}

const LOGO = {
  apple: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.1-1.2 2.9-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.4-.9-2.4-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M4.2 2.6c-.3.3-.4.7-.4 1.2v16.4c0 .5.1.9.4 1.2l9.1-9.4-9.1-9.4zm10.3 10.6-2.3 2.4L5.5 22l9.8-5.6-2.3-2.4zm3.4-3.3L15.4 8.5l-2.4 2.5L15.4 13.5l2.5-1.4c1-.6 1-1.6 0-2.2zM5.5 2l6.7 6.4 2.3-2.4L5.5 2z"/></svg>',
  ext: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
};

function iosPart(cfg, isLive) {
  const i = cfg.ios || {};
  if (i.appId && (i.mode === 'on' || (i.mode === 'auto' && isLive)))
    return `<a class="ga-btn ga-apple" href="${esc(tagStore(appStoreUrl(i.appId)))}" target="_blank" rel="noopener">${LOGO.apple}App Store で開く</a>`;
  if (i.mode === 'auto' || i.mode === 'review')
    return `<p class="ga-wait">iPhone 版は Apple の審査を待っています。出たら、このページから開けるようになります。</p>`;
  return `<p class="ga-wait">iPhone 版はまだありません。いまは Android 版を先に用意しています。</p>`;
}

function androidPart(cfg) {
  const a = cfg.android || {};
  if (a.mode === 'store' && a.store)
    return `<a class="ga-btn ga-play" href="${esc(tagStore(a.store))}" target="_blank" rel="noopener">${LOGO.play}Google Play で開く</a>`;
  if (a.mode === 'testing' && a.group && a.testing)
    return `<p class="ga-note">Android 版はいま、テストの形で配っています。入るには2つの手続きがあります。</p>
      <ol class="ga-steps">
        <li><span>テスターの Google グループに入る</span><a href="${esc(a.group)}" target="_blank" rel="noopener">グループを開く${LOGO.ext}</a></li>
        <li><span>テストに参加して、Google Play から入れる</span><a href="${esc(a.testing)}" target="_blank" rel="noopener">参加のページを開く${LOGO.ext}</a></li>
      </ol><p class="ga-small">グループに入る時は、スマホの Google Play と同じ Google アカウントを使ってください。</p>`;
  return `<p class="ga-wait">Android 版は近いうちに Google Play に出します。</p>`;
}

// 案内の中身(見出し・できること・端末ごとの入り口)。opts: { heading, sub, features:[[題,説明]], qr }
export function getAppHTML(cfg, opts = {}, pf = platform(), isLive = false) {
  // features: [[題, 説明, アイコンの svg(任意・こちらで書いた物だけ)]]
  const feats = (opts.features || []).map(([t, d, ic]) => `<li>${ic ? `<i>${ic}</i>` : ''}<div><b>${esc(t)}</b>${d ? `<span>${esc(d)}</span>` : ''}</div></li>`).join('');
  const other = (label, body) => `<section class="ga-other"><h4>${label}</h4>${body}</section>`;
  let how;
  if (pf === 'ios') how = `<div class="ga-how" data-ga="ios">${iosPart(cfg, isLive)}</div>
    ${other('Android の方', androidPart(cfg))}`;
  else if (pf === 'android') how = `<div class="ga-how">${androidPart(cfg)}</div>
    ${other('iPhone の方', `<div data-ga="ios">${iosPart(cfg, isLive)}</div>`)}`;
  else how = `<div class="ga-pc">${opts.qr ? `<img class="ga-qr" src="${esc(opts.qr)}" width="132" height="132" alt="スマホで開くための QR コード">` : ''}
      <div><b>スマホで開いてください</b><span>カメラで読むと、この案内のページがスマホで開きます。</span>${cfg.page ? `<code>${esc(cfg.page.replace(/^https:\/\//, ''))}</code>` : ''}</div></div>
    ${other('iPhone の方', `<div data-ga="ios">${iosPart(cfg, isLive)}</div>`)}
    ${other('Android の方', androidPart(cfg))}`;
  return `<div class="ga" data-pf="${pf}">${opts.heading ? `<h3 class="ga-h">${esc(opts.heading)}</h3>` : ''}${opts.sub ? `<p class="ga-sub">${esc(opts.sub)}</p>` : ''}
    ${feats ? `<ul class="ga-feats">${feats}</ul>` : ''}${how}</div>`;
}

// 描いた後に App Store の公開を確かめて、iPhone の所だけ差し替える
export function wireGetApp(root, cfg) {
  const i = (cfg && cfg.ios) || {};
  if (!root || i.mode !== 'auto' || !i.appId) return Promise.resolve(false);
  return iosLive(i.appId).then(ok => {
    if (ok) root.querySelectorAll('[data-ga=ios]').forEach(el => { el.innerHTML = iosPart(cfg, true); });
    return ok;
  });
}

// 見た目(アプリの色は --ga-main で渡す)
export const GA_CSS = `
.ga{--ga-main:var(--ga, #1F5FD6);--ga-soft:var(--ga-bg, #EEF3FC);text-align:left}
.ga-h{font-size:19px;line-height:1.4;margin:0 0 4px}
.ga-sub{color:#566275;font-size:14px;line-height:1.7;margin:0 0 12px}
.ga-feats{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}
.ga-feats li{display:flex;gap:12px;align-items:center;padding:11px 14px;border-radius:12px;background:var(--ga-soft)}
.ga-feats i{flex:none;width:30px;height:30px;color:var(--ga-main);display:grid;place-items:center}.ga-feats i svg{width:28px;height:28px}
.ga-feats div{display:flex;flex-direction:column;gap:1px}.ga-feats b{font-size:15px;line-height:1.45}.ga-feats span{color:#566275;font-size:13px;line-height:1.55}
.ga-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border-radius:12px;font-weight:700;font-size:16px;text-decoration:none!important;margin:4px 0 8px}
.ga-apple{background:#111;color:#fff!important}.ga-play{background:var(--ga-main);color:#fff!important}
.ga-wait{background:var(--ga-soft);border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.7;margin:4px 0 8px;color:#1F2B3D}
.ga-note{font-size:14px;line-height:1.7;margin:4px 0 8px}
.ga-steps{list-style:none;counter-reset:g;margin:0 0 6px;padding:0;display:grid;gap:8px}
.ga-steps li{counter-increment:g;display:flex;flex-direction:column;gap:6px;background:var(--ga-soft);border-radius:12px;padding:10px 12px 10px 46px;position:relative;font-size:14px}
.ga-steps li::before{content:counter(g);position:absolute;left:12px;top:10px;width:24px;height:24px;border-radius:50%;background:var(--ga-main);color:#fff;font-weight:700;font-size:13px;display:grid;place-items:center}
.ga-steps a{display:inline-flex;align-items:center;gap:4px;align-self:flex-start;color:var(--ga-main);font-weight:700;background:#fff;border:1.5px solid var(--ga-main);border-radius:999px;padding:5px 12px;text-decoration:none}
.ga-small{color:#566275;font-size:12.5px;line-height:1.6;margin:4px 0}
.ga-other{margin:10px 0 0;border-top:1px solid #E2E7EE;padding-top:4px}.ga-other h4{font-size:15px;margin:8px 0 6px}
.ga-pc{display:flex;gap:14px;align-items:center;border:1.5px solid #E2E7EE;border-radius:14px;padding:12px;margin:4px 0 6px;background:#fff}
.ga-pc div{display:flex;flex-direction:column;gap:4px;font-size:14px}.ga-pc span{color:#566275;font-size:13px;line-height:1.6}
.ga-pc code{font-size:12.5px;color:#1F2B3D;background:#F3F6FA;border-radius:6px;padding:3px 6px;word-break:break-all}
.ga-qr{flex:none;border-radius:8px;image-rendering:pixelated}
`;
export function injectGetAppCss(doc = (typeof document !== 'undefined' ? document : null)) {
  if (!doc || doc.getElementById('ga-css')) return;
  const s = doc.createElement('style'); s.id = 'ga-css'; s.textContent = GA_CSS; doc.head.appendChild(s);
}
