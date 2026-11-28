// Screen-space drawing for event booths (called from a game.addOverlay callback).
const FONT = 'Nunito, system-ui, sans-serif';
const PLUM = '#7b5a6e';
const LAV = '#a98bf0';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function pill(ctx, x, y, text, { bg = '#fff', border = '#ffd1df', color = PLUM, size = 13 } = {}) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + size * 1.4, h = size * 2;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = border; ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  return { w, h };
}

// a little striped market tent, base centred on (x, y), m = px per metre
function tent(ctx, x, y, m, color, icon, t, highlight, done) {
  const w = 5 * m, poleH = 2.4 * m, roof = 1.3 * m;
  const top = y - poleH;
  // shadow
  ctx.fillStyle = 'rgba(123, 90, 110, 0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 0.2 * m, w * 0.6, 0.9 * m, 0, 0, Math.PI * 2); ctx.fill();
  // poles
  ctx.strokeStyle = '#d9c3cf'; ctx.lineWidth = Math.max(1.5, 0.18 * m);
  ctx.beginPath(); ctx.moveTo(x - w / 2 + 0.2 * m, y); ctx.lineTo(x - w / 2 + 0.2 * m, top);
  ctx.moveTo(x + w / 2 - 0.2 * m, y); ctx.lineTo(x + w / 2 - 0.2 * m, top); ctx.stroke();
  // counter
  roundRect(ctx, x - w * 0.44, y - 1.1 * m, w * 0.88, 1.1 * m, 0.25 * m);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = Math.max(1.5, 0.15 * m); ctx.strokeStyle = '#ffd1df'; ctx.stroke();
  ctx.fillStyle = color; ctx.globalAlpha = 0.55;
  ctx.fillRect(x - w * 0.44, y - 0.55 * m, w * 0.88, 0.18 * m);
  ctx.globalAlpha = 1;
  // roof (peak) with stripes
  const stripes = 5;
  for (let i = 0; i < stripes; i++) {
    const x0 = x - w / 2 + (w * i) / stripes, x1 = x0 + w / stripes;
    ctx.beginPath(); ctx.moveTo(x, top - roof); ctx.lineTo(x0, top); ctx.lineTo(x1, top); ctx.closePath();
    ctx.fillStyle = i % 2 ? '#fff' : color; ctx.fill();
  }
  // scalloped valance
  for (let i = 0; i < stripes; i++) {
    const cx = x - w / 2 + (w * (i + 0.5)) / stripes;
    ctx.beginPath(); ctx.arc(cx, top, w / stripes / 2, 0, Math.PI);
    ctx.fillStyle = i % 2 ? '#fff' : color; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(x, top - roof); ctx.lineTo(x - w / 2, top); ctx.lineTo(x + w / 2, top); ctx.closePath();
  ctx.lineWidth = Math.max(1.5, 0.12 * m); ctx.strokeStyle = 'rgba(123, 90, 110, 0.35)'; ctx.stroke();
  // flag on top
  ctx.strokeStyle = PLUM; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, top - roof); ctx.lineTo(x, top - roof - 0.9 * m); ctx.stroke();
  ctx.fillStyle = '#ff6f9c';
  ctx.beginPath(); ctx.moveTo(x, top - roof - 0.9 * m); ctx.lineTo(x + 0.7 * m, top - roof - 0.7 * m); ctx.lineTo(x, top - roof - 0.5 * m); ctx.fill();
  // icon bubble (bounces when you're close)
  const bob = highlight ? Math.sin(t * 6) * 0.25 * m : Math.sin(t * 2 + x) * 0.08 * m;
  const r = Math.max(9, 0.75 * m), by = top - roof - 0.9 * m - r - 4 + bob;
  ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = highlight ? '#ff6f9c' : color; ctx.stroke();
  ctx.font = `${Math.round(r * 1.1)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(done ? '✓' : icon, x, by + 1);
  return by - r;
}

export function drawBooths(ctx, info, { booths, near, center, title, isDone }) {
  const { time, W, H, worldToScreen, mapMode } = info;
  if (!booths.length) return;

  if (mapMode) {
    for (const b of booths) {
      const [sx, sy] = worldToScreen(b.x, b.y);
      ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fillStyle = b.def.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    const [cx, cy] = worldToScreen(center.x, center.y);
    pill(ctx, cx, cy - 22 + Math.sin(time * 2.5) * 2, title, { border: LAV, size: 12 });
    return;
  }

  // tents, back to front (drawn a bit larger than life so they read at the default zoom)
  const m = Math.max(7, (worldToScreen(1, 0)[0] - worldToScreen(0, 0)[0]) * 1.6);
  const sorted = [];
  for (const b of booths) { // cull first: ~40 booths, only a handful are ever on screen
    const s = worldToScreen(b.x, b.y);
    if (s[0] >= -80 && s[0] <= W + 80 && s[1] >= -60 && s[1] <= H + 160) sorted.push({ b, s });
  }
  sorted.sort((a, c) => a.s[1] - c.s[1]);
  let anyVisible = false;
  for (const { b, s: [sx, sy] } of sorted) {
    anyVisible = true;
    const hl = near === b;
    const topY = tent(ctx, sx, sy, m, b.def.color, b.def.icon, time, hl, isDone(b));
    if (hl || m >= 10) pill(ctx, sx, topY - 14, b.def.name, { border: hl ? '#ff6f9c' : '#ffd1df', size: 12 });
  }

  // event banner above the middle of the row
  const [cx, cy] = worldToScreen(center.x, center.y);
  const onScreen = cx > 0 && cx < W && cy > 0 && cy < H;
  if (onScreen || anyVisible) {
    if (onScreen) pill(ctx, cx, cy - 7 * m - 30 + Math.sin(time * 2) * 3, title, { border: LAV, size: 15 });
    return;
  }

  // off-screen: one lavender edge badge (distinct from the pink waypoint arrow)
  const dx = cx - W / 2, dy = cy - H / 2;
  const k = Math.min((W / 2 - 46) / Math.abs(dx || 1e-6), (H / 2 - 46) / Math.abs(dy || 1e-6));
  const ex = W / 2 + dx * k, ey = H / 2 + dy * k, a = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(15, -8); ctx.lineTo(15, 8); ctx.closePath();
  ctx.fillStyle = LAV; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(ex, ey, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = LAV; ctx.stroke();
  ctx.font = `18px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title.split(' ')[0], ex, ey + 1);
}
