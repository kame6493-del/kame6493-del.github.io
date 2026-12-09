/* 令和8年分 給与所得者の保険料控除申告書の控除額の計算(目安)。
   出典: 国税庁「令和8年分 年末調整のしかた」2-3(計算式Ⅰ・Ⅱ・Ⅲ)と「令和8年分 給与所得者の保険料控除申告書の記載例」、
         所得税法76条・77条、租税特別措置法41条の15の5(23歳未満の扶養親族がいる場合の特例、令和8年分・令和9年分)。
   欄の名前は申告書のとおり(①〜⑧、㋑㋺㋩、Ⓑ Ⓒ)。1円未満の端数は切り上げる(申告書の注)。
   入れた金額は端末の中で計算するだけで、どこにも送らない。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NenmatsuHoken = factory();
})(this, function () {
  'use strict';

  function up(n) { return Math.ceil(n - 1e-9); }  // 1円未満は切り上げ(浮動小数の誤差を避ける)
  function amt(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }

  // 計算式Ⅰ(新生命保険料・介護医療保険料・新個人年金保険料)
  function f1(x) {
    if (x <= 20000) return x;
    if (x <= 40000) return up(x / 2 + 10000);
    if (x <= 80000) return up(x / 4 + 20000);
    return 40000;
  }
  // 計算式Ⅱ(23歳未満の扶養親族がいる人の新生命保険料)
  function f2(x) {
    if (x <= 30000) return x;
    if (x <= 60000) return up(x / 2 + 15000);
    if (x <= 120000) return up(x / 4 + 30000);
    return 60000;
  }
  // 計算式Ⅲ(旧生命保険料・旧個人年金保険料)
  function f3(x) {
    if (x <= 25000) return x;
    if (x <= 50000) return up(x / 2 + 12500);
    if (x <= 100000) return up(x / 4 + 25000);
    return 50000;
  }

  /* 入力: { kids: 23歳未満の扶養親族がいるか, A: 一般 新, B: 一般 旧, C: 介護医療, D: 個人年金 新, E: 個人年金 旧,
           jishin: 地震保険料(Ⓑ), kyuchoki: 旧長期損害保険料(Ⓒ) }
     出力: 申告書の欄ごとの金額。書かない欄は null。 */
  function calc(inp) {
    var kids = !!inp.kids;
    var A = amt(inp.A), B = amt(inp.B), C = amt(inp.C), D = amt(inp.D), E = amt(inp.E);
    var Bj = amt(inp.jishin), Cj = amt(inp.kyuchoki);
    var r = { A: A, B: B, C: C, D: D, E: E };

    // 一般の生命保険料
    r.c1 = (A && !kids) ? f1(A) : null;          // ① 計算式Ⅰ(最高4万)
    r.c2 = (A && kids) ? f2(A) : null;           // ② 計算式Ⅱ(最高6万)
    r.c3 = B ? f3(B) : null;                     // ③ 計算式Ⅲ(最高5万)
    r.c4 = (!kids && A && B) ? Math.min(40000, r.c1 + r.c3) : null;  // ④ 計(①+③)最高4万
    r.c5 = (kids && A && B) ? Math.min(60000, r.c2 + r.c3) : null;   // ⑤ 計(②+③)最高6万
    if (!A && !B) r.i = 0;
    else if (kids && A) r.i = B ? r.c5 : r.c2;                        // ㋑ = ⑤(Bが無ければ②)
    else if (!A) r.i = r.c3;                                          // 旧だけ
    else if (!B) r.i = r.c1;                                          // 新だけ
    else r.i = Math.max(r.c3, r.c4);                                  // ③と④の大きい方

    // 介護医療保険料
    r.ro = C ? f1(C) : 0;                                             // ㋺ 計算式Ⅰ(最高4万)

    // 個人年金保険料
    r.c6 = D ? f1(D) : null;                                          // ⑥ 計算式Ⅰ(最高4万)
    r.c7 = E ? f3(E) : null;                                          // ⑦ 計算式Ⅲ(最高5万)
    r.c8 = (D && E) ? Math.min(40000, r.c6 + r.c7) : null;            // ⑧ 計(⑥+⑦)最高4万
    if (!D && !E) r.ha = 0;
    else if (!E) r.ha = r.c6;
    else if (!D) r.ha = r.c7;
    else r.ha = Math.max(r.c7, r.c8);                                 // ⑦と⑧の大きい方

    r.lifeRaw = r.i + r.ro + r.ha;
    r.life = Math.min(120000, r.lifeRaw);                             // 生命保険料控除額 計(㋑+㋺+㋩)最高12万

    // 地震保険料控除
    r.jB = Math.min(50000, Bj);                                       // Ⓑ の金額(最高5万)
    r.jC = Cj ? (Cj > 10000 ? Math.min(15000, up(Cj / 2 + 5000)) : Cj) : 0;  // Ⓒ(1万超は Ⓒ×1/2+5,000、最高15,000)
    r.quakeRaw = r.jB + r.jC;
    r.quake = Math.min(50000, r.quakeRaw);                            // 地震保険料控除額(最高5万)
    r.kids = kids;
    return r;
  }

  return { calc: calc, f1: f1, f2: f2, f3: f3 };
});
