// 点の揺れ止め。One Euro Filter(Casiez ほか 2012)。止まっている時は強くならし、速く動く時はならしを弱めて遅れを減らす。
// 速さは「顔の大きさ(scale)あたり」で見る。px のままだと、顔が近い・遠いで効き方が変わるため。
const alpha = (cutoff, dt) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };

export class OneEuro {
  constructor({ minCutoff = 1.0, beta = 0.0, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.reset();
  }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  filter(v, tSec, scale = 1) {
    if (this.x === null || this.t === null || tSec <= this.t) { this.x = v; this.dx = 0; this.t = tSec; return v; }
    const dt = tSec - this.t; this.t = tSec;
    if (dt > 0.5) { this.x = v; this.dx = 0; return v; } // 顔を見失っていた後は、すぐ合わせ直す
    const d = (v - this.x) / dt;
    this.dx = this.dx + alpha(this.dCutoff, dt) * (d - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx) / scale;
    this.x = this.x + alpha(cutoff, dt) * (v - this.x);
    return this.x;
  }
}

// 点の組(x,y の並び)をまとめて揺れ止めする
export class PointsFilter {
  constructor(opts) { this.opts = opts; this.f = []; }
  reset() { this.f = []; }
  filter(pts, tSec, scale = 1) {
    if (this.f.length !== pts.length * 2) this.f = Array.from({ length: pts.length * 2 }, () => new OneEuro(this.opts));
    return pts.map((p, i) => ({
      x: this.f[2 * i].filter(p.x, tSec, scale),
      y: this.f[2 * i + 1].filter(p.y, tSec, scale),
    }));
  }
}
