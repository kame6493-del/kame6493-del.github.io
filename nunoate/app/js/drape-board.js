// 鏡の上に、顔を合わせる楕円の枠と、ケープの形の布を描く。
// mode: 'split' = 左A・右B / 'a' = 全部A / 'b' = 全部B
export function createDrapeBoard(canvas) {
  const ctx = canvas.getContext('2d');
  let state = { a: '#888', b: '#888', mode: 'split', showOval: true };

  function size() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return { w, h, dpr };
  }

  function geometry(w, h) {
    // 顔の楕円: 横は幅の 60%、縦は横の 1.32 倍(高さの 24% まで)、中心は上から 34%
    const ow = w * 0.60 / 2, oh = Math.min(h * 0.24, ow * 1.32);
    const cx = w / 2, cy = h * 0.34;
    return { cx, cy, ow, oh, neckY: cy + oh * 0.92 };
  }

  function capePath(g, w, h) {
    // あごの下から肩へ広がる布。首まわりは顔の幅より少し狭く。
    const p = new Path2D();
    const top = g.neckY + g.oh * 0.10;
    const neckW = g.ow * 0.78;
    p.moveTo(g.cx - neckW, top);
    p.quadraticCurveTo(g.cx, top + g.oh * 0.32, g.cx + neckW, top);
    p.bezierCurveTo(g.cx + neckW + w * 0.12, top + h * 0.02, w * 1.0, top + h * 0.08, w * 1.02, top + h * 0.20);
    p.lineTo(w * 1.02, h + 2);
    p.lineTo(-w * 0.02, h + 2);
    p.lineTo(-w * 0.02, top + h * 0.20);
    p.bezierCurveTo(0, top + h * 0.08, g.cx - neckW - w * 0.12, top + h * 0.02, g.cx - neckW, top);
    p.closePath();
    return p;
  }

  function draw() {
    const { w, h, dpr } = size();
    ctx.clearRect(0, 0, w, h);
    const g = geometry(w, h);
    const cape = capePath(g, w, h);
    ctx.save();
    ctx.clip(cape);
    if (state.mode === 'split') {
      ctx.fillStyle = state.a; ctx.fillRect(0, 0, w / 2, h);
      ctx.fillStyle = state.b; ctx.fillRect(w / 2, 0, w / 2 + 1, h);
      // ひだの影(布らしさ。色は変えない程度に薄く)
    } else {
      ctx.fillStyle = state.mode === 'a' ? state.a : state.b; ctx.fillRect(0, 0, w, h);
    }
    const folds = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 8; i++) folds.addColorStop(i / 8, i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.03)');
    ctx.fillStyle = folds; ctx.fillRect(0, 0, w, h);
    ctx.restore();

    if (state.mode === 'split') {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = `600 ${Math.round(15 * dpr)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const ly = h - 18 * dpr;
      ctx.fillText('A', w * 0.25, ly);
      ctx.fillText('B', w * 0.75, ly);
    }
    if (state.showOval) {
      ctx.save();
      ctx.setLineDash([6 * dpr, 6 * dpr]);
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(g.cx, g.cy, g.ow, g.oh, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  return {
    set(next) { state = { ...state, ...next }; draw(); },
    get: () => ({ ...state }),
    draw,
  };
}
