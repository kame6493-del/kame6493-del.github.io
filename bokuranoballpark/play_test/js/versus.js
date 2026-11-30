// 11/30 夜 オンライン対戦「同じ打球で対決」(持ち主「テンポよく」「だらだらするのは良くない」「実力は反映される」「あくまでもプレイヤーの実力で戦うゲーム」)。
// 2 人に同じ打球が同じ順で 5 球飛んでくる。それぞれ自分の画面で守り(ノックの仕組み defense.js の knock を使う)、5 球の UZR の合計で勝ち負け。
//  - 打球: 対戦の id から決めた乱数の種を 1 球ごとに defense.rng に入れ直してから、ノックの次の 1 球(nextKnock)を作る。走者・アウト・打者の左右・打球の種類・速さ・角度は
//    2 人でまったく同じ(作るのは各自の画面。通信の遅れで打球はずれない)。守っている間の乱数(野手の動きなど)は各自の物。
//  - 守る位置: 各自が希望(一・二・三・遊・左・中・右・おまかせ)を出し、対戦の id のくじでどちらかの希望。捕手・投手は無し。打球はその位置へのノック(その位置で守る機会がある物)。
//  - 公平: 能力・道具(gear.js の bonus)は効かせない。ノックは標準の野手(DIFF.std・飛び込み 1・一歩目 0・送球の補正なし)。落下点の輪・ガイドは出さない。
//  - 1 球ずつ同時に始める: 2 人とも前の球を終えたら次へ(相手が 8 秒来なければ先へ)。1 球は打ってから 12 秒で打ち切る。
//  - 勝ち負け: 1 球ごとの UZR(career.js の uzrRange・失策・併殺の式。キャリアの UZR と同じ考え)を 0.01 の単位で足す。同点は引き分け。
//    相手の UZR は、相手が送った結果(アウト・ファイン・エラー・ヒット…の記号)と、自分の画面で同じ打球から出した「普通の野手がアウトにする割合」で自分が計算し直す(数をごまかせない)。
//  - 球場: 日替わり(日本時間の日付で決める。その日は全員同じ球場・同じ昼か夜)。課金の球場も対戦では使える。決める所は vsParkOf だけ。
//  - マッチング: 待っている人がいなければ 20 秒待って、ボット(平均的な腕前)と対戦。ボット戦は BP 半分・ランキングに数えない。
//  - BP: 勝ち 150・引き分け 100・負け 60。その日 20 戦を超えた分は半分。イベントの倍率(events.js の bpMul)を掛ける。points.js の決まり(r4walk.bp.v1)に足す。
//  - 戦績: 勝ち・負け・引き分けと勝ち越し(勝ち − 負け)。r4walk.vs.v1。戦績のリセット(画面の中で確かめる)でランキングの数も 0 から。
//  - ランキング(勝ち越し数): Realtime Database の bokura_vs/v1/r/{uid}。数えるのは 2 人の端末の結果(両者の 5 球の記号・合計)が一致した対戦と、相手が途中で抜けた対戦だけ。
// 置き場所(Realtime Database。online.js と同じ匿名ログイン。ルールの案は docs/rtdb_rules_vs_1130.json):
//   bokura_vs/v1/q/{uid}       待っている人 { t: 時刻, d: 日付, p: 希望の位置, n: 名前, j: 入った時刻, m: 組む相手との対戦の id }
//   bokura_vs/v1/m/{mid}/{uid} 対戦の自分の分 { t, n, p, i: 次に始める球, r: 結果の記号, u: 自分の UZR(×100) , z: 終わり { o, a, b, c, e } }
//   bokura_vs/v1/r/{uid}       ランキング { n, w, l, d, s: 勝ち越し, t, ep: リセットの回, lm: 最後の対戦の id, lo: 相手の uid }
// ?vsdb=http://127.0.0.1:<port> で手元の試験のサーバー(tools/vs_mock_1130.py。ログインは試験用の仮の印)。?vswait=<秒> でマッチングの待ち時間。?vspark=<id> で球場を決める(試験)。
// ?vsbot=1 ですぐボットと対戦。?novs=1 で入れない。試験は window.__vs。
import { STADIUMS } from './stadiums.js';
import * as Points from './points.js?v=1130a';
import * as Ev from './events.js?v=1130a';

const params = new URLSearchParams(location.search);
const ROOT = 'bokura_vs/v1';
const LOCALDB = (() => { const d = params.get('vsdb'); return d && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(d) ? d : null; })();
const PROD_DB = 'https://oekakirace-default-rtdb.asia-southeast1.firebasedatabase.app';
export const BALLS = 5;
const WAIT_MS = 8000;                                                   // 相手を待つのは 1 球 8 秒まで
const MATCH_WAIT_MS = Math.max(2, +(params.get('vswait') || 20)) * 1000; // マッチングの待ち(20 秒でボットへ)
const PLAY_CAP = 12;                                                    // 1 球は打ってから 12 秒で打ち切る
const FRESH_MS = 15000, STALE_MS = 60000, HB_MS = 4000, POLL_MS = 500, Q_POLL_MS = 1000;
export const POS7 = ['1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const OFS = ['LF', 'CF', 'RF'];
const POS_S = { '1B': '一', '2B': '二', '3B': '三', SS: '遊', LF: '左', CF: '中', RF: '右', any: 'おまかせ' };
const POS_L = { '1B': '一塁手', '2B': '二塁手', '3B': '三塁手', SS: '遊撃手', LF: '左翼手', CF: '中堅手', RF: '右翼手' };
export const BP = { w: 150, d: 100, l: 60 }, BP_SOFT = 20;
const CODE = {   // 1 球の結果の記号
  F: { t: 'ファイン', c: 'f', s: '★' }, O: { t: 'アウト', c: 'o', s: '○' }, D: { t: 'ゲッツー', c: 'o', s: '◎' },
  E: { t: 'エラー', c: 'e', s: 'E' }, H: { t: 'ヒット', c: 'h', s: 'H' }, T: { t: '味方', c: 'h', s: '-' }, N: { t: '見送り', c: 'n', s: '-' },
};
const KEY = 'r4walk.vs.v1', GO_KEY = 'r4walk.vsGo', HOME_KEY = 'r4walk.vsHome';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
function hash32(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 残せなくても遊べる */ } },
};
const jstDay = (t) => { const d = new Date((t || Date.now()) + 9 * 3600000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };

// ------------------------------------------------------------ 今日の球場(ここだけで決める。持ち主の答えで決め方を変える時はこの関数だけ直す)
// 日本時間の日付から、全員同じ球場・同じ昼か夜。課金の球場も入る(対戦の中では持っていなくても使える)
export function vsParkOf(t) {
  const day = jstDay(t), ids = STADIUMS.map((s) => s.id);
  const fx = params.get('vspark');
  if (fx && ids.includes(fx)) return { day, id: fx, time: params.get('vstime') === 'night' ? 'night' : 'day' };
  const h = hash32('bokura_vs:' + day);
  return { day, id: ids[h % ids.length], time: (h >>> 9) & 1 ? 'night' : 'day' };
}
// 対戦の id から守る位置(A = uid の小さい方の希望、B = 大きい方の希望)
export function pickPos(mid, wa, wb) {
  const h = hash32('pos:' + mid), first = h & 1;
  let w = first ? wa : wb;
  if (!POS7.includes(w)) w = first ? wb : wa;
  if (!POS7.includes(w)) w = POS7[(h >>> 4) % POS7.length];
  return w;
}
export const ballSeed = (mid, i) => hash32(`ball:${mid}:${i}`);

// ------------------------------------------------------------ 1 球の UZR(career.js の afterPlay の 11/28 の形に合わせる。対戦では内野のライナー・小飛球も数える)
//  b: その球の「普通の野手がアウトにする割合」p と併殺の見込み(自分の画面で出した物)、code: 結果の記号
export function ballUZR(K, pos, b, code) {
  if (!K || !b || !code || code === 'N') return 0;
  const of = OFS.includes(pos), RV = of ? 0.83 : 0.75, EAVG = of ? K.EAVG_OF : K.EAVG_IF;
  if (code === 'E') return K.uzrRange(pos, b.p, 'err') - (1 - EAVG) * RV;
  let u = K.uzrRange(pos, b.p, code === 'H' ? 'miss' : code === 'T' ? 'other' : 'out') + EAVG * RV;
  if (b.dpR != null && b.r1 && b.outs < 2 && (code === 'O' || code === 'F' || code === 'D')) u += (code === 'D' ? 1 - b.dpR : -b.dpR) * K.DP_RV[b.outs];
  return u;
}
const toI = (u) => Math.round((Number.isFinite(u) ? u : 0) * 100);
const uTxt = (n) => (n >= 0 ? '+' : '−') + (Math.abs(n) / 100).toFixed(2);

// ------------------------------------------------------------ 戦績(端末)
function loadRec() {
  const d = { v: 1, w: 0, l: 0, d: 0, bw: 0, bl: 0, bd: 0, rk: { w: 0, l: 0, d: 0 }, ep: 0, want: 'any', hist: [] };
  const j = LS.get(KEY, null);
  return j && typeof j === 'object' ? { ...d, ...j, rk: { ...d.rk, ...(j.rk || {}) }, hist: Array.isArray(j.hist) ? j.hist : [] } : d;
}
// BP(points.js の r4walk.bp.v1 に足す。points.js の決まりと同じ書き方: bp・total・log)
export function earnVs(o, bot) {
  const S = Points.load(), d = Points.today();
  if (S.vsDay !== d) { S.vsDay = d; S.vsGames = 0; }
  S.vsGames = (S.vsGames || 0) + 1;
  let n = BP[o] || 0;
  const soft = S.vsGames > BP_SOFT; if (soft) n = n / 2;
  if (bot) n = n / 2;
  const mul = Ev.bpMul(); n = Math.round(n * mul);
  if (n > 0) { S.bp += n; S.total += n; S.log.unshift({ n, why: bot ? 'オンライン対戦(ボット)' : 'オンライン対戦', t: Date.now() }); S.log = S.log.slice(0, 40); }
  Points.save(S);
  return { bp: n, soft, mul, bot: !!bot };
}

// ------------------------------------------------------------ 通信(Realtime Database の REST)
class Net {
  constructor() { this.off = 0; this.fail = 0; this.stats = { r: 0, w: 0, err: 0 }; }
  get db() { return LOCALDB || (window.__online && window.__online.DB) || PROD_DB; }
  get local() { return !!LOCALDB; }
  async auth() {
    if (LOCALDB) {   // 手元の試験のサーバー: 仮のログイン(署名なし。サーバーは中の user_id だけ読む)
      let u = LS.get('r4walk.vs.fakeuid', null);
      if (!u) { u = 'T' + Math.random().toString(36).slice(2, 12); LS.set('r4walk.vs.fakeuid', u); }
      const b = btoa(JSON.stringify({ user_id: u })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      return { uid: u, idToken: `x.${b}.y` };
    }
    const o = window.__online; if (!o || !o.token) throw new Error('no-online');
    return o.token();
  }
  now() { return Date.now() + this.off; }
  async req(path, method = 'GET', body, q = '') {
    const a = await this.auth();
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 6000);
    let r;
    try { r = await fetch(`${this.db}/${ROOT}/${path}.json?auth=${encodeURIComponent(a.idToken)}${q}`, { method, body: body === undefined ? undefined : JSON.stringify(body), signal: ac.signal, keepalive: method === 'PUT' && path.startsWith('m/') }); }
    catch (e) { this.stats.err++; throw Object.assign(new Error('offline'), { code: 'offline' }); } finally { clearTimeout(tm); }
    if (method === 'GET') this.stats.r++; else this.stats.w++;
    if (!r.ok) { this.stats.err++; throw Object.assign(new Error('http ' + r.status), { code: r.status === 401 || r.status === 403 ? 'denied' : 'http', status: r.status }); }
    const j = await r.json().catch(() => null);
    if (method === 'PUT' && j && typeof j.t === 'number') this.off = j.t - Date.now();   // サーバーの時刻との差
    return j;
  }
  uid() { if (LOCALDB) return LS.get('r4walk.vs.fakeuid', null); try { return (LS.get('r4walk.rank.auth', null) || {}).uid || null; } catch (e) { return null; } }
}

// ------------------------------------------------------------ 本体
class Versus {
  constructor() {
    this.net = new Net();
    this.state = 'idle';   // idle | menu | search | match | result | rank
    this.rec = loadRec();
    this.K = null;         // career.js の書き出し(outProb・uzrRange など)
    this.m = null;         // 対戦中の物
    this.log = [];
    this.hooked = false;
    this.loadK();
    this.wait();
    addEventListener('pagehide', () => this.quitBeacon());
  }
  // career.js は index.html の <script> と同じ URL で読む(同じ物を 2 つ作らない。版の印が変わっても追いかける)
  async loadK() {
    try { const s = document.querySelector('script[src*="js/career.js"]'); this.K = await import(s ? s.src : './career.js'); } catch (e) { console.warn('versus: career.js', e); }
  }
  note(s) { this.log.push([Math.round(performance.now()), s]); if (this.log.length > 200) this.log.shift(); }
  get app() { return window.__app || null; }
  get ui() { return this.app && this.app.ui; }
  get d() { return this.app && this.app.defense; }
  name() {
    let n = '';
    try { const o = window.__online; if (o && o.setting) n = o.setting().name || ''; } catch (e) { /* */ }
    if (!n) try { n = (window.__career && window.__career.data && window.__career.data.name) || ''; } catch (e) { /* */ }
    try { const c = window.__online && window.__online.cleanName; if (c) { const x = c(n); return x === window.__online.NONAME ? '名無しの選手' : x; } } catch (e) { /* */ }
    n = String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 8);
    return n || '名無しの選手';
  }
  wait() {
    const A = this.app;
    if (A && A.ui && A.defense && A.ready !== undefined) { if (!this.hooked) this.hook(A.defense, A.ui); }
    if (!this.hooked) { setTimeout(() => this.wait(), 200); return; }
    this.bootGo();
  }

  // ------------------------------------------------ 守備(defense.js)を外から包む
  hook(d, ui) {
    this.hooked = true;
    const V = this;
    this.build();
    const ob = d.begin;
    d.begin = function (sel) {
      if (V.starting) sel = { ...sel, noTut: true };   // 初めての人の練習(チュートリアル)は対戦では出さない
      const r = ob.call(this, sel);
      if (V.starting) { V.starting = false; V.onBegin(this); }
      return r;
    };
    const nk = d.nextKnock;
    d.nextKnock = function (...x) {
      if (!V.inMatch()) return nk.apply(this, x);
      return V.nextBall(this, () => nk.apply(this, x));
    };
    const sp = d.startPlay;
    d.startPlay = function (...x) {
      const r = sp.apply(this, x);
      try { if (V.inMatch() && this.kind === 'knock' && this.play && !this.play._vs && V.m.cur) V.onPlay(this, this.play); } catch (e) { console.warn('versus startPlay', e); }
      return r;
    };
    const cp = d.closePlay;
    d.closePlay = function (pl) {
      const r = cp.call(this, pl);
      try { if (V.inMatch() && pl && pl._vs && !pl._vsDone) { pl._vsDone = true; V.ballDone(this, pl); } } catch (e) { console.warn('versus closePlay', e); }
      return r;
    };
    const up = d.update;
    d.update = function (dt) {
      const r = up.call(this, dt);
      try {
        const pl = this.play;
        if (V.inMatch() && pl && pl._vs && pl.endT == null && pl.phase !== 'pre' && pl.t > pl.contactT + PLAY_CAP) { V.note('cap ' + pl._vs.i); this.finishPlay(pl, null); }
      } catch (e) { /* */ }
      return r;
    };
    // 落下点の輪・ガイドの言葉は対戦では出さない(持ち主「ルールは落下地点はなし」)
    const g = d.guide;
    if (g && g.tick) { const gt = g.tick; g.tick = function (dt) { if (V.inMatch()) { this.t = (this.t || 0) + dt; this.hide(); this.askHide && this.askHide(); return; } return gt.call(this, dt); }; }
    // タイトルへ戻ったら抜ける(対戦の途中なら負け)
    const ot = ui.app.toTitle;
    ui.app.toTitle = function (...x) { try { V.leave(); } catch (e) { console.warn(e); } return ot.apply(this, x); };
    const oi = ui.isOpen.bind(ui);
    ui.isOpen = function () { return oi() || V.isOpen(); };
    // 左上の点数板の「ノック 2 / 5本」は対戦の間「対戦 2 / 5球」(ui.js の boardHTML の後で字だけ替える)
    const obd = ui.board.bind(ui);
    ui.board = function (g) {
      const r = obd(g);
      try { if (V.inMatch() && g && g.knock) { const e = document.querySelector('#board .sb-inn'); if (e && e.firstChild && e.firstChild.nodeType === 3) e.firstChild.textContent = '対戦'; const sm = e && e.querySelector('small'); if (sm) sm.textContent = sm.textContent.replace('本', '球'); } } catch (e) { /* */ }
      return r;
    };
    // 一時停止の「最初から」は対戦の間は出さない(ふつうのノックが始まってしまう)
    const pz = ui.pause.bind(ui);
    ui.pause = function (...x) { const r = pz(...x); const b = $('pzRestart'); if (b) b.classList.toggle('hide', V.inMatch()); return r; };
  }
  inMatch() { return this.state === 'match' && !!this.m; }
  isOpen() { return !!this.el && !this.el.classList.contains('hide'); }

  // ------------------------------------------------ 画面
  build() {
    const modes = $('modes');
    if (modes && !modes.querySelector('[data-mode="versus"]')) {
      const b = document.createElement('button');
      b.className = 'mode'; b.dataset.mode = 'versus';
      b.innerHTML = '<span class="ic ic-vs"></span><b>オンライン対戦</b>';
      const after = modes.querySelector('[data-mode="career"]') || modes.querySelector('[data-mode="game"]');
      if (after) after.after(b); else modes.prepend(b);
      b.addEventListener('click', (e) => { e.stopPropagation(); this.open(); });
      const fix = () => { const n = [...modes.querySelectorAll('.mode')].filter((x) => !x.classList.contains('hide')).length; modes.dataset.n = String(n); };
      fix(); setTimeout(fix, 1500);   // キャリアのボタンが後から入っても数え直す
    }
    const el = document.createElement('section'); el.id = 'vsScreen'; el.className = 'carScreen hide';
    const hud = document.createElement('div'); hud.id = 'vsHud'; hud.className = 'hide';
    const intro = document.createElement('div'); intro.id = 'vsIntro';
    document.body.append(el, hud, intro);
    this.el = el; this.hud = hud; this.introEl = intro;
    el.addEventListener('click', (e) => this.onClick(e));
    for (const ev of ['touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.isOpen() && (this.state === 'menu' || this.state === 'rank')) { e.stopPropagation(); this.close(); } }, true);
  }
  bg(id) { return `<div class="carBg" style="--st:url('img/stadium_thumbs/${esc(id)}.jpg')"><i class="fwL"></i><i class="fwR"></i></div>`; }
  show(html) {
    const ui = this.ui; if (ui) { try { ui.hideAll(); ui.app.setOverlay(true); } catch (e) { /* */ } }
    this.el.innerHTML = html; this.el.classList.remove('hide'); this.el.scrollTop = 0;
  }
  hideScreen() { if (this.el) this.el.classList.add('hide'); }
  recLine() {
    const R = this.rec, s = R.w - R.l;
    return `<div class="vsRec"><b>${R.w}</b>勝 <b>${R.l}</b>敗 <b>${R.d}</b>分<span class="vsWin ${s > 0 ? 'pos' : s < 0 ? 'neg' : ''}">勝ち越し ${s > 0 ? '+' : ''}${s}</span></div>`;
  }
  open() {
    if (!this.hooked) return;
    this.state = 'menu'; this.confirmReset = false;
    this.renderMenu();
  }
  renderMenu(msg) {
    const P = vsParkOf(this.net.now()), st = STADIUMS.find((s) => s.id === P.id) || STADIUMS[0];
    const w = this.rec.want || 'any';
    const posB = [...POS7, 'any'].map((p) => `<button type="button" data-pos="${p}" class="${p === w ? 'on' : ''}${p === 'any' ? ' any' : ''}">${POS_S[p]}</button>`).join('');
    const tm = st.indoor ? (P.time === 'night' ? '試合の照明' : '昼') : (P.time === 'night' ? 'ナイター' : 'デーゲーム');
    this.show(`${this.bg(P.id)}<div class="carSheet vsSheet">
      <div class="cTop"><button class="cBack" data-a="back">戻る</button><h1 class="cLogo">オンライン対戦</h1></div>
      <div class="cPanel cDark vsPark"><img src="img/stadium_thumbs/${esc(P.id)}.jpg" alt=""><div><small>今日の球場</small><b>${esc(st.name)}</b><span>${tm}</span></div></div>
      <div class="vsRule">同じ打球を 5 球。UZR の合計で勝負。能力・道具の差はなし</div>
      <div class="cPanel cDark"><div class="vsLab">守りたい位置</div><div class="cPosBtns vsPos">${posB}</div></div>
      ${msg ? `<div class="vsMsg">${esc(msg)}</div>` : ''}
      <button class="cGo" data-a="go">対戦する</button>
      ${this.recLine()}
      <div class="cRow2"><button class="cBtn" data-a="rank">ランキング</button><button class="cBtn vsGray" data-a="reset">${this.confirmReset ? 'もう一度押すとリセット' : '戦績をリセット'}</button></div>
      ${this.confirmReset ? '<div class="vsWarn">勝ち・負け・引き分けとランキングの数が 0 になります<button type="button" data-a="resetno">やめる</button></div>' : ''}
    </div>`);
  }
  close() { this.hideScreen(); this.state = 'idle'; const ui = this.ui; if (ui) ui.show('title', true); }
  onClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.dataset.pos) { this.rec.want = b.dataset.pos; LS.set(KEY, this.rec); this.el.querySelectorAll('.vsPos button').forEach((x) => x.classList.toggle('on', x === b)); return; }
    const a = b.dataset.a;
    if (a === 'back') { this.close(); return; }
    if (a === 'go') { this.go(); return; }
    if (a === 'rank') { this.openRank(); return; }
    if (a === 'reset') { if (this.confirmReset) { this.resetRec(); this.confirmReset = false; this.renderMenu('戦績をリセットしました'); } else { this.confirmReset = true; this.renderMenu(); } return; }
    if (a === 'resetno') { this.confirmReset = false; this.renderMenu(); return; }
    if (a === 'cancel') { this.cancelSearch(); return; }
    if (a === 'again') { this.go(); return; }
    if (a === 'quit') { this.state = 'idle'; this.hideScreen(); try { this.ui.app.toTitle(); this.ui.show('title', true); } catch (er) { /* */ } return; }
    if (a === 'menu') { this.open(); return; }
  }

  // ------------------------------------------------ 対戦を始める(球場が違えば読み直してから)
  async go() {
    const A = this.app; if (!A || !A.ready) return;
    if (!this.K) await this.loadK();
    const P = vsParkOf(this.net.now()), cur = A.ui.app.stadium;
    if (P.id !== cur && A.ui.app.setStadium) {
      try {
        if (!sessionStorage.getItem(HOME_KEY)) { let h = null; try { h = (JSON.parse(localStorage.getItem('r4walk.sel') || '{}') || {}).stadium; } catch (e) { /* */ } sessionStorage.setItem(HOME_KEY, h || cur); }
        sessionStorage.setItem(GO_KEY, JSON.stringify({ t: Date.now() }));
      } catch (e) { /* 使えない時はこの球場のまま */ }
      if (sessionStorage.getItem(GO_KEY)) { this.showSearch('今日の球場へ移動しています…'); A.ui.app.setStadium(P.id); return; }
    }
    this.search();
  }
  bootGo() {
    let j = null; try { j = JSON.parse(sessionStorage.getItem(GO_KEY) || 'null'); } catch (e) { /* */ }
    if (!j) return;
    try { sessionStorage.removeItem(GO_KEY); } catch (e) { /* */ }
    if (Date.now() - (j.t || 0) > 180000) return;
    const t0 = Date.now();
    const tick = () => { const A = this.app; if (A && A.ready) { this.state = 'menu'; this.search(); return; } if (Date.now() - t0 < 180000) setTimeout(tick, 150); };
    tick();
  }
  showSearch(line, sec) {
    const P = vsParkOf(this.net.now());
    this.show(`${this.bg(P.id)}<div class="carSheet vsSheet vsSearch">
      <div class="cTop"><h1 class="cLogo">オンライン対戦</h1></div>
      <div class="cPanel cDark vsFind"><div class="vsSpin"><i></i></div><b>${esc(line || '相手を探しています')}</b>${sec != null ? `<small>${sec} 秒</small>` : ''}
      <span>希望: ${POS_S[this.rec.want || 'any']}</span></div>
      <button class="cBtn" data-a="cancel">やめる</button>
    </div>`);
  }
  // 名前・オンラインの決まり(online.js)。同意しない・名前を決めない時はボットとだけ
  async ready() {
    const o = window.__online; if (LOCALDB || !o || !o.inst) return !!LOCALDB;
    const I = o.inst;
    if (I.declined) return false;
    if (!I.termsOk()) { I.askTerms(); const t0 = Date.now(); while (!I.termsOk() && !I.declined && Date.now() - t0 < 120000 && this.state === 'search') await sleep(300); }
    if (!I.termsOk() || I.declined) return false;
    if (!I.nameReady()) { I.askName(); const t0 = Date.now(); while (!I.nameReady() && !I.declined && Date.now() - t0 < 120000 && this.state === 'search') await sleep(300); }
    return I.nameReady() && !I.declined;
  }
  async search() {
    if (this.state === 'search' || this.state === 'match') return;
    this.state = 'search'; const my = (this.sid = (this.sid || 0) + 1);
    const t0 = Date.now(), want = this.rec.want || 'any', P = vsParkOf(this.net.now());
    this.showSearch('相手を探しています', 0);
    this.note('search');
    if (params.has('vsbot')) { await sleep(800); if (this.sid === my && this.state === 'search') this.startBot(); return; }
    let online = false;
    try { online = await this.ready(); } catch (e) { online = false; }
    if (this.sid !== my || this.state !== 'search') return;
    const me = { uid: null, j: 0, lock: null, ex: new Map(), lastHb: 0 };
    this.q = me;
    if (online) {
      try { const a = await this.net.auth(); me.uid = a.uid; } catch (e) { online = false; }
    }
    if (online) {
      try { const r = await this.net.req(`q/${me.uid}`, 'PUT', this.qBody(P.day, want, '', null)); me.j = (r && r.t) || this.net.now(); me.lastHb = Date.now(); }
      catch (e) { online = false; this.note('q write ' + (e.code || e.message)); }
    }
    if (!online) { this.showSearch('オンラインにつながらないので、ボットと対戦します'); await sleep(1500); if (this.sid === my && this.state === 'search') this.startBot(); return; }
    while (this.sid === my && this.state === 'search') {
      const sec = Math.floor((Date.now() - t0) / 1000);
      const f = this.el.querySelector('.vsFind small'); if (f) f.textContent = `${sec} 秒`;
      if (Date.now() - t0 > MATCH_WAIT_MS && !me.lock) { await this.leaveQueue(); if (this.sid === my && this.state === 'search') this.startBot(); return; }
      try { const done = await this.searchTick(me, P, want); if (done) return; } catch (e) { this.note('qtick ' + (e.code || e.message)); }
      await sleep(Q_POLL_MS);
    }
  }
  qBody(day, want, m, j) { const b = { t: { '.sv': 'timestamp' }, d: day, p: want, n: this.name(), m: m || '' }; b.j = j || { '.sv': 'timestamp' }; return b; }
  async searchTick(me, P, want) {
    const now = this.net.now();
    if (Date.now() - me.lastHb > HB_MS) { await this.net.req(`q/${me.uid}`, 'PUT', this.qBody(P.day, want, me.lock ? me.lock.mid : '', me.j)); me.lastHb = Date.now(); }
    const Q = (await this.net.req('q', 'GET', undefined, `&orderBy="t"&startAt=${Math.floor(now - STALE_MS * 3)}`).catch(async (e) => (e.status === 400 ? this.net.req('q', 'GET') : null))) || {};
    if (this.state !== 'search') return true;
    const L = [];
    for (const [u, e] of Object.entries(Q)) {
      if (!e || u === me.uid) continue;
      if (typeof e.t === 'number' && now - e.t > STALE_MS) { this.net.req(`q/${u}`, 'DELETE').catch(() => {}); continue; }   // 古い行は誰でも消せる(ルール)
      if (e.d !== P.day || !(now - e.t < FRESH_MS)) continue;
      if ((me.ex.get(u) || 0) > Date.now()) continue;
      L.push({ uid: u, ...e });
    }
    // 組みかけの相手を確かめる
    if (me.lock) {
      const pe = L.find((x) => x.uid === me.lock.uid);
      if (pe && pe.m === me.lock.mid) { await this.matched(me, pe, P); return true; }
      // 相手も自分を選んで別の id を書いた: 小さい方の id にそろえる
      if (pe && pe.m && pe.m.includes(me.uid) && pe.m < me.lock.mid) { me.lock.mid = pe.m; await this.net.req(`q/${me.uid}`, 'PUT', this.qBody(P.day, want, me.lock.mid, me.j)); me.lastHb = Date.now(); return false; }
      if (!pe || (pe.m && !pe.m.includes(me.uid)) || Date.now() - me.lock.at > 5000) {
        me.ex.set(me.lock.uid, Date.now() + 10000); me.lock = null;
        await this.net.req(`q/${me.uid}`, 'PUT', this.qBody(P.day, want, '', me.j)); me.lastHb = Date.now();
      }
      return false;
    }
    // 自分を選んでくれた人がいれば、その id で組む
    const inc = L.filter((x) => x.m && x.m.split('_').slice(0, 2).includes(me.uid)).sort((a, b) => (a.m < b.m ? -1 : 1))[0];
    let partner = inc || null, mid = inc ? inc.m : null;
    if (!partner) {
      // まだ組んでいない人を uid の順に並べて 2 人ずつ(だれの画面でも同じ組み方)
      const U = [me.uid, ...L.filter((x) => !x.m).map((x) => x.uid)].sort();
      const k = U.indexOf(me.uid), pu = k % 2 === 0 ? U[k + 1] : U[k - 1];
      if (pu) { partner = L.find((x) => x.uid === pu); const [lo, hi] = [me.uid, pu].sort(); mid = `${lo}_${hi}_${Math.floor(now / 1000).toString(36)}`; }
    }
    if (partner && mid) {
      me.lock = { uid: partner.uid, mid, at: Date.now() };
      await this.net.req(`q/${me.uid}`, 'PUT', this.qBody(P.day, want, mid, me.j)); me.lastHb = Date.now();
      this.note('lock ' + mid);
      if (inc) { await this.matched(me, partner, P); return true; }
    }
    return false;
  }
  async leaveQueue() { const q = this.q; this.q = null; if (q && q.uid) { try { await this.net.req(`q/${q.uid}`, 'DELETE'); } catch (e) { /* 60 秒で古い行になる */ } } }
  cancelSearch() { this.sid = (this.sid || 0) + 1; this.state = 'menu'; this.leaveQueue(); this.renderMenu(); }
  async matched(me, pe, P) {
    const mid = me.lock.mid, [lo] = [me.uid, pe.uid].sort();
    const wa = lo === me.uid ? (this.rec.want || 'any') : pe.p, wb = lo === me.uid ? pe.p : (this.rec.want || 'any');
    this.note('matched ' + mid);
    // 待ち行列の行はすぐ消さない(相手がこちらの m を読んで組めるように 6 秒残す。心拍は止まる)
    const q = this.q; this.q = null; if (q && q.uid) setTimeout(() => this.net.req(`q/${q.uid}`, 'DELETE').catch(() => {}), 6000);
    this.begin({ mid, bot: false, me: me.uid, opp: { uid: pe.uid, n: this.cleanOpp(pe.n), p: pe.p }, pos: pickPos(mid, wa, wb), park: P });
  }
  cleanOpp(n) { try { const c = window.__online && window.__online.cleanName; if (c) return c(n); } catch (e) { /* */ } return String(n || '').replace(/[<>&"'`]/g, '').slice(0, 8) || '相手'; }
  startBot() {
    const P = vsParkOf(this.net.now()), mid = `bot_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
    const bw = [...POS7, 'any'][Math.floor(Math.random() * 8)];
    this.begin({ mid, bot: true, me: 'me', opp: { uid: 'bot', n: 'ボット', p: bw }, pos: pickPos(mid, this.rec.want || 'any', bw), park: P });
  }

  // ------------------------------------------------ 対戦
  begin(o) {
    const A = this.app, ui = this.ui;
    this.m = { ...o, i: 0, cur: null, balls: [], my: [], myU: [], opp: { ...o.opp, r: '', u: [], i: -1, t: 0, z: null, joined: false }, readyAt: Date.now(), doneAt: [], t0: Date.now(), ended: false };
    this.state = 'match';
    this.hideScreen();
    this.renderHud();
    this.starting = true;
    try { ui.hideAll(); } catch (e) { /* */ }
    A.startMode({ ...(ui.sel || {}), mode: 'knock', pos: o.pos, count: BALLS, time: o.park.time, stadium: A.ui.app.stadium });
    if (this.starting) { this.starting = false; this.onBegin(this.d); }
    this.intro(o.bot ? 'VS ボット' : `VS ${o.opp.n}`, POS_L[o.pos] + (o.bot ? ' ・ 相手が見つからなかったので' : ''));
    if (!o.bot) { this.pushMine(); this.pollT = setInterval(() => this.poll(), POLL_MS); }
    this.note('begin ' + o.mid + ' ' + o.pos);
  }
  onBegin(d) {
    if (!d) return;
    // 全員同じ能力・道具なし(ノックの標準の野手)
    d.throwMod = null; d.cpuArmK = null; d.diveK = 1; d.startK = 0;
    if (d.knock) { d.knock.N = BALLS; d.knock.n = 0; }
  }
  intro(a, b) {
    const el = this.introEl; if (!el) return;
    el.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`;
    el.classList.add('show'); clearTimeout(this._introT); this._introT = setTimeout(() => el.classList.remove('show'), 1700);
  }
  canStart(i) {
    const M = this.m; if (M.bot) return true;
    const O = M.opp;
    if (O.z && O.z.o === 'q') return true;
    if (i === 0) return O.joined || Date.now() - M.readyAt > WAIT_MS;
    return O.r.length >= i || Date.now() - (M.doneAt[i - 1] || 0) > WAIT_MS;
  }
  nextBall(d, make) {
    const M = this.m;
    if (M.ended) { d.wait = 0.3; return; }
    if (M.i >= BALLS) { d.wait = 0.2; this.finish(); return; }
    if (!this.canStart(M.i)) {
      d.wait = 0.12;
      if (M.i === 0 && !M.bot && !M.opp.joined && Date.now() - M.readyAt > WAIT_MS) { this.abortNoShow(); }
      return;
    }
    if (M.i === 0 && !M.bot && !M.opp.joined) { this.abortNoShow(); return; }
    const i = M.i;
    M.cur = { i, t0: Date.now() };
    d.rng = mulberry(ballSeed(M.mid, i));   // 2 人で同じ打球(走者・アウト・打者の左右・種類・速さ・角度)
    if (d.knock) { d.knock.n = i; d.knock.N = BALLS; }
    make();
    this.renderHud();
  }
  onPlay(d, pl) {
    const M = this.m, c = M.cur, K = this.K;
    let p = 0.5, dpR = null;
    try { if (K && K.outProb) { p = K.outProb(d, pl); dpR = pl._carDpR != null ? pl._carDpR : null; } } catch (e) { console.warn('versus outProb', e); }
    const g = d.g || {};
    const b = { p, dpR, r1: !!(g.bases && g.bases[0]), outs: g.outs || 0, type: pl.batted && pl.batted.type };
    pl._vs = { i: c.i };
    M.balls[c.i] = b;
    this.note(`ball ${c.i} ${b.type} p=${p.toFixed(3)}`);
    if (M.bot) this.botBall(c.i, b);
  }
  // ボット: 平均的な野手(普通の野手がアウトにする割合 p の 0.97 倍でアウト。失策 内野 3%・外野 1.5%・併殺は見込みどおり)
  botBall(i, b) {
    const M = this.m, of = OFS.includes(M.pos), r = Math.random;
    let code;
    if (r() < Math.min(0.98, b.p * 0.97)) {
      if (r() < (of ? 0.015 : 0.03)) code = 'E';
      else if (b.dpR != null && b.r1 && b.outs < 2 && r() < b.dpR) code = 'D';
      else code = b.p < 0.45 && r() < 0.75 ? 'F' : 'O';
    } else code = 'H';
    // 出すのは 3〜7 秒後。ファウルで見送った球(自分の結果が「見送り」)はボットも見送り(自分の結果が出るまで待つ。12 秒まで)
    const t0 = Date.now(), at = 3200 + r() * 3500;
    const put = () => {
      if (this.m !== M || M.ended) return;
      if (M.my[i] == null && Date.now() - t0 < 12000) { setTimeout(put, 300); return; }
      const c = M.my[i] === 'N' ? 'N' : code;
      M.opp.r = (M.opp.r + '').padEnd(i, 'N') + c; this.oppShow(i, c); this.renderHud();
    };
    setTimeout(put, at);
  }
  ballDone(d, pl) {
    const M = this.m, i = pl._vs.i;
    const caught = pl.fieldedBy === 'me' && !pl.missed, ek = pl.evalKind, outs = pl.outs || 0;
    let code;
    if (pl.label === 'ファウル' && pl.fieldedBy !== 'me') code = 'N';
    else if (ek === 'miss') code = 'E';
    else if (caught && (outs > 0 || ['fine', 'nice', 'judge', 'ok'].includes(ek))) code = ek === 'fine' ? 'F' : outs >= 2 ? 'D' : 'O';
    else if (!caught && outs > 0) code = 'T';
    else code = 'H';
    M.my[i] = code; M.myU[i] = toI(ballUZR(this.K, M.pos, M.balls[i], code));
    M.doneAt[i] = Date.now(); M.i = i + 1; M.cur = null;
    this.note(`done ${i} ${code} ${M.myU[i]} label=${pl.label} ek=${ek} outs=${outs} caught=${caught}`);
    this.myShow(i, code, M.myU[i]);
    if (!M.bot) this.pushMine();
    this.renderHud();
    if (d.knock) d.knock.n = M.i;
    d.wait = 0.25;
  }
  mineBody(z) {
    const M = this.m;
    const b = { t: { '.sv': 'timestamp' }, n: this.name(), p: this.rec.want || 'any', i: M.i, r: M.my.map((x) => x || 'N').join(''), u: M.myU.map((x) => x || 0).join(',') };
    if (z) b.z = z; else if (M.z) b.z = M.z;
    return b;
  }
  async pushMine(z) {
    const M = this.m; if (!M || M.bot) return;
    try { await this.net.req(`m/${M.mid}/${M.me}`, 'PUT', this.mineBody(z)); } catch (e) { this.note('push ' + (e.code || e.message)); }
  }
  async poll() {
    const M = this.m; if (!M || M.bot) return;
    if (this._polling) return; this._polling = true;
    try {
      const j = await this.net.req(`m/${M.mid}/${M.opp.uid}`, 'GET');
      if (this.m !== M) return;
      if (j && typeof j === 'object') {
        const O = M.opp; O.joined = true; O.t = Date.now();
        const r = typeof j.r === 'string' ? j.r.replace(/[^FODEHTN]/g, '').slice(0, BALLS) : '';
        const u = typeof j.u === 'string' ? j.u.split(',').map((x) => Math.max(-300, Math.min(300, +x || 0))) : [];
        for (let k = O.r.length; k < r.length; k++) this.oppShow(k, r[k]);
        O.r = r; O.u = u; O.i = +j.i || 0;
        if (j.z && typeof j.z === 'object') { const was = O.z; O.z = j.z; if (!was && j.z.o === 'q' && !M.ended) { this.note('opp quit'); this.finish(true); } }
        this.renderHud();
      }
    } catch (e) { /* 次の回 */ } finally { this._polling = false; }
  }
  abortNoShow() {
    const M = this.m; if (!M || M.ended) return;
    M.ended = true; clearInterval(this.pollT);
    this.note('no show');
    this.net.req(`m/${M.mid}/${M.me}`, 'DELETE').catch(() => {});
    this.m = null; this.state = 'idle';
    try { this.d.stop(true); } catch (e) { /* */ }
    this.hudHide();
    this.state = 'menu'; this.search();
    setTimeout(() => { const f = this.el.querySelector('.vsFind b'); if (f) f.textContent = '相手が来なかったので、もう一度探しています'; }, 50);
  }
  // 相手の UZR: 自分の画面で出した同じ打球の p と相手の記号で計算し直す(無ければ相手の送った数)
  oppU(k) { const M = this.m, c = M.opp.r[k]; if (!c) return 0; return M.balls[k] ? toI(ballUZR(this.K, M.pos, M.balls[k], c)) : (M.opp.u[k] || 0); }
  totals() {
    const M = this.m;
    let a = 0, b = 0;
    for (let k = 0; k < BALLS; k++) { a += M.myU[k] || 0; b += this.oppU(k); }
    return { a, b };
  }
  async finish(oppQuit) {
    const M = this.m; if (!M || M.ended) return;
    M.ended = true;
    // 相手の最後の球を待つ(8 秒まで)
    if (!M.bot && !oppQuit) {
      const t0 = Date.now();
      while (M.opp.r.length < BALLS && !(M.opp.z && M.opp.z.o === 'q') && Date.now() - t0 < WAIT_MS) { this.renderHud(); await sleep(250); }
      oppQuit = !!(M.opp.z && M.opp.z.o === 'q');
    }
    if (M.bot) { const t0 = Date.now(); while (M.opp.r.length < BALLS && Date.now() - t0 < 9000) await sleep(200); }
    const T = this.totals(), myC = M.my.map((x) => x || 'N').join('').padEnd(BALLS, 'N'), opC = M.opp.r.padEnd(BALLS, 'N');
    let o = T.a > T.b ? 'w' : T.a < T.b ? 'l' : 'd';
    if (oppQuit) o = 'w';
    const z = { o, a: T.a, b: T.b, c: myC, e: opC };
    M.z = z;
    this.note(`finish ${o} ${T.a} ${T.b} ${myC} ${opC}`);
    clearInterval(this.pollT);
    try { const d = this.d; if (d && d.active) d.stop(true); } catch (e) { /* */ }
    try { const ui = this.ui; ui.playing(false); ui.board(null); } catch (e) { /* */ }
    this.hudHide();
    // 戦績・BP
    const R = this.rec, res = { o, T, myC, opC, bot: M.bot, oppQuit, opp: M.opp.n, pos: M.pos, sec: Math.round((Date.now() - M.t0) / 100) / 10, agreed: null, rank: null };
    if (M.bot) R['b' + o]++; else R[o]++;
    R.hist.unshift({ o, a: T.a, b: T.b, bot: M.bot, pos: M.pos, t: Date.now() }); R.hist = R.hist.slice(0, 30);
    LS.set(KEY, R);
    try { res.bp = earnVs(o, M.bot); } catch (e) { res.bp = null; }
    this.state = 'result'; this.lastRes = res;
    this.renderResult(res);
    try { window.dispatchEvent(new CustomEvent('bp:versus', { detail: res })); } catch (e) { /* */ }
    if (!M.bot) {
      await this.pushMine(z);
      // 2 人の端末の結果がそろったか(3 秒まで待つ)。そろった対戦・相手が抜けた対戦だけランキングに数える
      let ok = false;
      if (oppQuit) ok = true;
      else {
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) {
          await this.poll(); const Z = M.opp.z;
          if (Z && typeof Z === 'object') { ok = Z.c === opC && Z.e === myC && +Z.a === T.b && +Z.b === T.a && Z.o === ({ w: 'l', l: 'w', d: 'd' })[o]; break; }
          await sleep(400);
        }
      }
      res.agreed = ok;
      if (ok) res.rank = await this.sendRank(M, o);
      if (this.lastRes === res && this.state === 'result') this.renderResult(res);
      setTimeout(() => this.net.req(`m/${M.mid}/${M.me}`, 'DELETE').catch(() => {}), 60000);
    }
  }
  // ランキングの行に 1 つ足す(k = 'w' | 'l' | 'd')。サーバーの今の行を読んでから足す(前の書き込みが失敗していても数がずれ続けない)。k が無ければ 0 に戻す(リセット)
  async sendRank(M, k) {
    const R = this.rec;
    try {
      const uid = this.net.uid() || (await this.net.auth()).uid;
      let cur = { w: 0, l: 0, d: 0, ep: R.ep || 0 };
      if (k) { const j = await this.net.req(`r/${uid}`, 'GET').catch(() => null); if (j && typeof j === 'object') cur = { w: +j.w || 0, l: +j.l || 0, d: +j.d || 0, ep: +j.ep || 0 }; cur[k]++; }
      else cur = { w: 0, l: 0, d: 0, ep: R.ep || 0 };
      const body = { n: this.name(), w: cur.w, l: cur.l, d: cur.d, s: cur.w - cur.l, t: { '.sv': 'timestamp' }, ep: cur.ep };
      if (M && k) { body.lm = M.mid; body.lo = M.opp.uid; }
      await this.net.req(`r/${uid}`, 'PUT', body);
      R.rk = { w: cur.w, l: cur.l, d: cur.d }; LS.set(KEY, R);
      return 'ok';
    } catch (e) { this.note('rank ' + (e.code || e.message)); return e.code || 'err'; }
  }
  resetRec() {
    const R = this.rec;
    R.w = R.l = R.d = 0; R.bw = R.bl = R.bd = 0; R.rk = { w: 0, l: 0, d: 0 }; R.ep = (R.ep || 0) + 1; R.hist = [];
    LS.set(KEY, R);
    this.sendRank(null, null);
  }
  // 途中で抜けた: 負け(端末の戦績とランキング)。相手には「抜けた」を書く
  leave() {
    if (this.state === 'search') { this.sid = (this.sid || 0) + 1; this.leaveQueue(); }
    if (this.inMatch() && !this.m.ended) {
      const M = this.m; M.ended = true; clearInterval(this.pollT);
      const T = this.totals();
      M.z = { o: 'q', a: T.a, b: T.b, c: M.my.map((x) => x || 'N').join(''), e: M.opp.r };
      const R = this.rec; if (M.bot) R.bl++; else R.l++;
      LS.set(KEY, R);
      if (!M.bot) { this.pushMine(M.z); this.sendRank(M, 'l'); }
      this.note('quit');
    }
    this.m = null; this.hudHide();
    if (this.state !== 'idle') { this.state = 'idle'; this.hideScreen(); }
    // 今日の球場へ替えていたら、タイトル・ふつうに遊ぶ時の球場は前の物に戻す(career.js と同じ形)
    try {
      const h = sessionStorage.getItem(HOME_KEY), ui = this.ui;
      if (h && ui) { sessionStorage.removeItem(HOME_KEY); if (STADIUMS.some((s) => s.id === h)) { ui.sel.stadium = h; const s = JSON.parse(localStorage.getItem('r4walk.sel') || '{}') || {}; s.stadium = h; localStorage.setItem('r4walk.sel', JSON.stringify(s)); } }
    } catch (e) { /* */ }
  }
  quitBeacon() {
    const M = this.m; if (!this.inMatch() || M.ended || M.bot) return;
    try { const T = this.totals(); this.pushMine({ o: 'q', a: T.a, b: T.b, c: M.my.join(''), e: M.opp.r }); } catch (e) { /* */ }
  }

  // ------------------------------------------------ 対戦中の小さな札(右上)
  renderHud() {
    const M = this.m, h = this.hud; if (!h) return;
    if (!M || this.state !== 'match') { this.hudHide(); return; }
    const row = (codes, us, name, me) => {
      let s = 0; const chips = [];
      for (let k = 0; k < BALLS; k++) {
        const c = codes[k], C = c ? CODE[c] : null, cur = me && M.cur && M.cur.i === k;
        if (c) s += us(k);
        chips.push(`<i class="${C ? C.c : cur ? 'cur' : ''}">${C ? C.s : ''}</i>`);
      }
      return `<div class="vr${me ? ' me' : ''}"><span class="nm">${esc(name)}</span><span class="ch">${chips.join('')}</span><span class="u ${s > 0 ? 'pos' : s < 0 ? 'neg' : ''}">${uTxt(s)}</span></div>`;
    };
    const waitOpp = M.i >= BALLS || (!M.cur && M.i > 0 && !M.bot && M.opp.r.length < M.i);
    h.innerHTML = `<div class="vb">${Math.min(BALLS, (M.cur ? M.cur.i : M.i) + 1)} / ${BALLS} 球${waitOpp ? '<small>相手を待っています</small>' : ''}</div>` + row(M.my, (k) => M.myU[k] || 0, 'あなた', true) + row(M.opp.r, (k) => this.oppU(k), M.opp.n, false)
      + `<div class="vl" id="vsLast"></div>`;
    h.classList.remove('hide');
    if (this._last) { const l = $('vsLast'); if (l) { l.innerHTML = this._last.html; l.className = 'vl show'; } }
  }
  lastLine(html) { this._last = { html, t: Date.now() }; const l = $('vsLast'); if (l) { l.innerHTML = html; l.className = 'vl show'; } clearTimeout(this._lastT); this._lastT = setTimeout(() => { this._last = null; const x = $('vsLast'); if (x) x.className = 'vl'; }, 2600); }
  myShow(k, c, u) { const C = CODE[c]; this.lastLine(`<b class="${C.c}">${C.t}</b> ${uTxt(u)}`); }
  oppShow(k, c) { const M = this.m, C = CODE[c]; if (!C || !M) return; this.lastLine(`${esc(M.opp.n)}: <b class="${C.c}">${C.t}</b>`); }
  hudHide() { if (this.hud) this.hud.classList.add('hide'); this._last = null; }

  // ------------------------------------------------ 結果の画面
  renderResult(r) {
    const M = this.m, P = vsParkOf(this.net.now());
    const big = { w: '勝ち!', l: '負け', d: '引き分け' }[r.o];
    const rows = [];
    for (let k = 0; k < BALLS; k++) {
      const a = r.myC[k], b = r.opC[k], A = CODE[a] || CODE.N, B = CODE[b] || CODE.N;
      rows.push(`<tr><th>${k + 1}</th><td class="${A.c}">${A.t}<small>${uTxt((M && M.myU[k]) || 0)}</small></td><td class="${B.c}">${B.t}<small>${uTxt(M ? this.oppU(k) : 0)}</small></td></tr>`);
    }
    const bp = r.bp ? `<div class="vsBp">+${r.bp.bp} BP${r.bp.bot ? '<small>ボット戦は半分</small>' : r.bp.soft ? '<small>今日 20 戦を超えた分は半分</small>' : ''}${r.bp.mul > 1 ? `<small>イベント ×${r.bp.mul}</small>` : ''}</div>` : '';
    const rk = r.bot ? 'ボット戦はランキングに数えません' : r.agreed == null ? '結果を相手と確かめています…' : r.agreed ? (r.rank === 'ok' ? 'ランキングに入れました' : 'ランキングは準備中です(戦績には入りました)') : '相手と結果がそろわなかったので、ランキングには数えません';
    this.show(`${this.bg(P.id)}<div class="carSheet vsSheet vsRes">
      <div class="vsBig ${r.o}">${big}</div>
      <div class="vsScore"><span>${uTxt(r.T.a)}</span><i>UZR</i><span>${uTxt(r.T.b)}</span></div>
      <div class="vsWho"><b>あなた</b><span>${esc(POS_L[r.pos] || '')}${r.oppQuit ? ' ・ 相手が抜けました' : ''}</span><b>${esc(r.opp)}</b></div>
      <table class="vsTbl"><tbody>${rows.join('')}</tbody></table>
      ${bp}
      ${this.recLine()}
      <div class="vsNote">${esc(rk)}</div>
      <button class="cGo" data-a="again">もう一戦</button>
      <div class="cRow2"><button class="cBtn" data-a="menu">対戦の画面へ</button><button class="cBtn vsGray" data-a="quit">やめる</button></div>
    </div>`);
  }

  // ------------------------------------------------ ランキング(勝ち越し数)
  async openRank() {
    this.state = 'rank';
    const P = vsParkOf(this.net.now());
    const head = `${this.bg(P.id)}<div class="carSheet vsSheet"><div class="cTop"><button class="cBack" data-a="menu">戻る</button><h1 class="cLogo">勝ち越しランキング</h1></div>`;
    this.show(head + '<div class="vsNote">読み込み中…</div></div>');
    let rows = null, why = '';
    try {
      const j = await this.net.req('r', 'GET', undefined, '&orderBy="s"&limitToLast=20');
      rows = Object.entries(j || {}).map(([uid, e]) => ({ uid, ...e })).filter((e) => e && Number.isFinite(+e.s)).sort((a, b) => b.s - a.s || b.w - a.w || a.l - b.l).slice(0, 20);
    } catch (e) { why = e.code === 'denied' || e.status === 400 ? 'ランキングは準備中です' : 'つながりませんでした'; }
    if (this.state !== 'rank') return;
    const me = this.net.uid(), R = this.rec;
    const body = rows && rows.length ? `<table class="cRankT vsRankT"><thead><tr><th>順位</th><th>名前</th><th>勝ち越し</th><th>勝-敗-分</th></tr></thead><tbody>${rows.map((e, k) => `<tr class="${e.uid === me ? 'own' : ''}"><td class="n">${k + 1}</td><td class="pl">${esc(this.cleanOpp(e.n))}</td><td class="${e.s > 0 ? 'pos' : e.s < 0 ? 'neg' : ''}">${e.s > 0 ? '+' : ''}${+e.s}</td><td class="d">${+e.w}-${+e.l}-${+e.d}</td></tr>`).join('')}</tbody></table>`
      : `<div class="vsNote">${esc(why || 'まだだれもいません')}</div>`;
    const s = R.rk.w - R.rk.l;
    this.show(head + body + `<div class="vsNote">あなた(ランキングの数): 勝ち越し ${s > 0 ? '+' : ''}${s}(${R.rk.w}-${R.rk.l}-${R.rk.d})<br>2 人の結果がそろった対戦だけを数えます</div></div>`);
  }
}

let V = null;
if (!params.has('novs')) {
  V = new Versus();
  window.__vs = {
    get v() { return V; }, get state() { return V.state; }, get m() { return V.m; }, get rec() { return V.rec; }, get log() { return V.log; }, get last() { return V.lastRes; }, get net() { return V.net.stats; },
    open: () => V.open(), go: () => V.go(), search: () => V.search(), setWant: (p) => { V.rec.want = p; LS.set(KEY, V.rec); }, vsParkOf, pickPos, ballSeed, BALLS,
  };
}
export default V;
