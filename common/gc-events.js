/* ストアのボタン(App Store・Google Play)が押された数を GoatCounter のイベントで数える。
   リンクの href は変えず、押した時の移動も止めない。count.js が読めない時は何もしない。
   名前: click-ios-<サイト>-<ページ>@<ホスト> / click-play-<サイト>-<ページ>@<ホスト>
   関連アプリの帯(data-cross の付いたリンク)は cross-<行き先>-<サイト>-<ページ>@<ホスト> */
(function () {
  'use strict';
  if (!document.addEventListener) return;

  function kind(a) {
    var h = (a.hostname || '').toLowerCase();
    if (h === 'apps.apple.com' || h === 'itunes.apple.com') return 'ios';
    if (h === 'play.google.com') return 'play';
    return null;
  }

  function pageName() {
    var p = location.pathname.replace(/\/index\.html?$/, '/').replace(/\.html?$/, '');
    var a = p.split('/'), s = [];
    for (var i = 0; i < a.length; i++) if (a[i]) s.push(a[i]);
    var site = s.length ? s.shift() : 'top';
    return site + '-' + (s.length ? s.join('-') : 'index');
  }

  function linkOf(t) {
    while (t && t !== document) {
      if (t.tagName && t.tagName.toLowerCase() === 'a' && t.getAttribute('href')) return t;
      t = t.parentNode;
    }
    return null;
  }

  function onClick(ev) {
    try {
      if (ev.type === 'auxclick' && ev.button !== 1) return;
      var a = linkOf(ev.target);
      if (!a) return;
      var k = kind(a);
      var cross = a.getAttribute('data-cross');  // 関連アプリの帯(tools/seo_kit.py)。cross-<行き先>-<サイト>-<ページ>
      if (!k && !cross) return;
      var gc = window.goatcounter;
      if (!gc || typeof gc.count !== 'function') return;
      gc.count({
        path: (k ? 'click-' + k : 'cross-' + cross.replace(/[^a-z0-9_-]/gi, '')) + '-' + pageName() + '@' + location.host,
        title: location.host + location.pathname,
        referrer: '',
        event: true
      });
    } catch (e) { /* 数え損ねてもリンクはそのまま開く */ }
  }

  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
