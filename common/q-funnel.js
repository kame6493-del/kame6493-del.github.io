/* 過去問1問ページ(/q/<試験>/<回>/<問>/)の、検索から来た人がどこで止まるかを数える(2026-12-09 介護福祉士で試す)。
   GoatCounter のイベントを2つだけ送る。中身は「どのページで起きたか」だけ。入力・答えの番号・個人の情報は送らない。
   - tool_complete-answer-<サイト>-<ページ>@<ホスト> : 「正答と解説を見る」を開いた(1ページ1回)
   - store_cta_view-card-<サイト>-<ページ>@<ホスト>  : 答えの下のアプリの案内(.ncard)が画面に出た(1回)
   - store_cta_view-foot-<サイト>-<ページ>@<ホスト>  : ページ下のアプリの案内(.q-cta)が画面に出た(1回)
   ストアのボタンを押した数は common/gc-events.js の click-ios / click-play が数える。
   名前の形は click-<種類>-<サイト>-<ページ> と同じ並び(metrics/sources/goatcounter.py の events() がそのまま読める)。 */
(function () {
  'use strict';
  if (!document.querySelector) return;
  var sent = {};

  function pageName() {
    var p = location.pathname.replace(/\/index\.html?$/, '/').replace(/\.html?$/, '');
    var a = p.split('/'), s = [];
    for (var i = 0; i < a.length; i++) if (a[i]) s.push(a[i]);
    var site = s.length ? s.shift() : 'top';
    return site + '-' + (s.length ? s.join('-') : 'index');
  }

  function send(name, tries) {
    if (sent[name]) return;
    var gc = window.goatcounter;
    if (!gc || typeof gc.count !== 'function') {
      if ((tries || 0) < 10) setTimeout(function () { send(name, (tries || 0) + 1); }, 500);
      return;
    }
    sent[name] = 1;
    try {
      gc.count({ path: name + '-' + pageName() + '@' + location.host,
                 title: location.host + location.pathname, referrer: '', event: true });
    } catch (e) { /* 数え損ねても表示はそのまま */ }
  }

  // 案内の半分以上が画面に出たら1回。IntersectionObserver は使わず、スクロールと開いた時に位置を見る(古い端末でも同じ動き)
  var targets = [];
  function check() {
    var h = window.innerHeight || document.documentElement.clientHeight;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (sent[t.name] || !t.el) continue;
      if (t.box && !t.box.open) continue;  // 答えを開くまでは数えない(閉じた details の中も高さを持つブラウザがある)
      var r = t.el.getBoundingClientRect();
      if (r.height <= 0) continue;
      var shown = Math.min(r.bottom, h) - Math.max(r.top, 0);
      if (shown >= Math.min(r.height, h) * 0.5) send(t.name);
    }
  }
  var timer = null;
  function later() { if (!timer) timer = setTimeout(function () { timer = null; check(); }, 200); }

  function start() {
    var d = document.querySelector('details.q-ans');
    if (d) d.addEventListener('toggle', function () { if (d.open) { send('tool_complete-answer'); later(); } });
    targets.push({ el: document.querySelector('details.q-ans .ncard'), name: 'store_cta_view-card', box: d });
    targets.push({ el: document.querySelector('.q-cta'), name: 'store_cta_view-foot' });
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    later();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
