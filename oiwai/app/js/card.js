// 記念カード。端末の中の写真に「生後100日」などの文字と枠を重ねて、1枚の絵にする。
// 写真は canvas に描くだけで、どこにも送らない。保存はブラウザのダウンロードか、アプリの共有の画面。

export const FRAMES = [
  { id: 'kohaku', name: '紅白' },
  { id: 'sakura', name: 'さくら' },
  { id: 'shiro', name: 'しろ' },
  { id: 'sora', name: 'そら' },
];
export const SIZE = { w: 1080, h: 1350 }; // 4:5(SNS にそのまま載る形)

const FONT = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP",serif';
const GOTHIC = '"Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif';

// 写真を枠の中にすき間なく入れる(はみ出しは真ん中で切る)
function cover(ctx, img, x, y, w, h, shiftY = 0) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  const sx = (iw - sw) / 2, sy = Math.min(Math.max((ih - sh) / 2 + shiftY * (ih - sh) / 2, 0), ih - sh);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function petal(ctx, x, y, r, rot, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.5, -r * 0.35, r * 0.9, -r * 0.2, r, 0);
    ctx.lineTo(r * 0.86, r * 0.1); ctx.lineTo(r, r * 0.2);
    ctx.bezierCurveTo(r * 0.9, r * 0.4, r * 0.5, r * 0.4, 0, 0);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{img?:CanvasImageSource, frame:string, big:string, sub:string, name:string, date:string, shiftY?:number}} o
 */
export function drawCard(ctx, o) {
  const { w, h } = SIZE;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const f = o.frame;
  const bg = { kohaku: '#FFFFFF', sakura: '#FCE9EE', shiro: '#FFFFFF', sora: '#E6F2FA' }[f] || '#fff';
  const ink = { kohaku: '#B3263E', sakura: '#B8466A', shiro: '#3A3340', sora: '#2B5D86' }[f] || '#333';
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  // 写真の場所
  const box = f === 'shiro' ? { x: 60, y: 60, w: w - 120, h: 930 } : { x: 90, y: 90, w: w - 180, h: 860 };
  if (o.img) {
    ctx.save();
    if (f === 'sakura' || f === 'sora') { // 角を丸く
      const r = 48; ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, r); ctx.clip();
    }
    cover(ctx, o.img, box.x, box.y, box.w, box.h, o.shiftY || 0);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.font = `40px ${GOTHIC}`; ctx.textAlign = 'center';
    ctx.fillText('写真を選んでください', w / 2, box.y + box.h / 2);
  }

  // 枠の飾り(控えめに)
  if (f === 'kohaku') {
    ctx.lineWidth = 14; ctx.strokeStyle = '#C8102E'; ctx.strokeRect(30, 30, w - 60, h - 60);
    ctx.lineWidth = 4; ctx.strokeStyle = '#C8102E'; ctx.strokeRect(56, 56, w - 112, h - 112);
    // 水引のような2本線を下に
    ctx.lineWidth = 6;
    for (const [c, dy] of [['#C8102E', 0], ['#D9D9D9', 14]]) {
      ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(120, 985 + dy); ctx.bezierCurveTo(w / 2 - 120, 950 + dy, w / 2 + 120, 1020 + dy, w - 120, 985 + dy); ctx.stroke();
    }
  } else if (f === 'sakura') {
    const spots = [[110, 120, 46, 0.3], [200, 70, 30, 1.2], [w - 120, 1010, 52, 0.8], [w - 210, 1060, 30, 2.0], [140, 1000, 34, 1.6], [w - 100, 150, 28, 0.5]];
    for (const [x, y, r, rot] of spots) petal(ctx, x, y, r, rot, '#F3A6BC');
  } else if (f === 'sora') {
    ctx.fillStyle = '#FFFFFF';
    for (const [x, y, s] of [[150, 1050, 1], [w - 170, 1080, 0.8]]) {
      ctx.beginPath(); ctx.arc(x, y, 40 * s, 0, Math.PI * 2); ctx.arc(x + 46 * s, y - 18 * s, 50 * s, 0, Math.PI * 2); ctx.arc(x + 96 * s, y, 38 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 文字
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const baseY = box.y + box.h;
  ctx.fillStyle = ink;
  ctx.font = `700 112px ${FONT}`;
  fitText(ctx, o.big || '', w / 2, baseY + 170, w - 160, 112, FONT, '700');
  ctx.font = `500 46px ${GOTHIC}`;
  const line2 = [o.sub, o.name].filter(Boolean).join('  ');
  if (line2) fitText(ctx, line2, w / 2, baseY + 240, w - 160, 46, GOTHIC, '500');
  if (o.date) { ctx.font = `400 36px ${GOTHIC}`; ctx.globalAlpha = 0.8; ctx.fillText(o.date, w / 2, baseY + 296); ctx.globalAlpha = 1; }
  ctx.restore();
}

function fitText(ctx, text, x, y, maxW, size, family, weight) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 20) { s -= 4; ctx.font = `${weight} ${s}px ${family}`; }
  ctx.fillText(text, x, y);
}

// 行事に合わせた大きい文字の案
export function headline(ev, dayNo) {
  if (!ev) return { big: `生後${dayNo}日`, sub: '' };
  switch (ev.kind) {
    case 'okui': return { big: `生後${dayNo}日`, sub: 'お食い初め' };
    case 'miya': return { big: 'お宮参り', sub: `生後${dayNo}日` };
    case 'half': return { big: 'ハーフバースデー', sub: '6か月' };
    case 'sekku': return { big: '初節句', sub: ev.title.includes('桃') ? '桃の節句' : '端午の節句' };
    case 'one': return { big: '1歳', sub: 'おたんじょうび' };
    case 'shichi': return { big: '七五三', sub: `${ev.age}歳` };
    default: return { big: ev.title, sub: '' };
  }
}
