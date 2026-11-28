// Building "spots" for the masterlist events: where F works, and the map marker drawn over the building.
// Placement runs once at boot (a few buildings); per frame only `near()` (cheap, prefiltered) and draw().
import { pill } from './markers.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function distToRings(rings, x, y) {
  let best = Infinity;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[2 * i], ay = r[2 * i + 1], ex = r[2 * j] - ax, ey = r[2 * j + 1] - ay;
      const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - t * ex, y - ay - t * ey));
    }
  }
  return best;
}

let walkPts = null; // footway / pedestrian vertices, collected once
function walkPoints(world) {
  if (!walkPts) {
    walkPts = [];
    for (const l of world.data.lines) if (l.k === 'pedestrian' || l.k === 'footway') for (let i = 0; i + 1 < l.p.length; i += 2) walkPts.push(l.p[i], l.p[i + 1]);
  }
  return walkPts;
}

// -> { name, x, y (door, outside the walls), cx, cy (centre), h (height m), reach, dist(x, y) } or null
export function placeSpot(world, name) {
  const b = world.buildings.find((o) => o.name === name);
  if (!b) { console.warn(`[events] building '${name}' not found`); return null; }
  const [cx, cy] = b.c, wp = walkPoints(world);
  const near = [];
  for (let i = 0; i < wp.length; i += 2) if (Math.hypot(wp[i] - cx, wp[i + 1] - cy) < 120) near.push(wp[i], wp[i + 1]);
  let door = null;
  for (const r of b.rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const mx = (r[2 * i] + r[2 * j]) / 2, my = (r[2 * i + 1] + r[2 * j + 1]) / 2;
      const ex = r[2 * j] - r[2 * i], ey = r[2 * j + 1] - r[2 * i + 1], len = Math.hypot(ex, ey) || 1;
      for (const s of [1, -1]) {
        const x = mx + (-ey / len) * 4 * s, y = my + (ex / len) * 4 * s;
        if (world.buildingAt(x, y) >= 0 || !world.onLand(x, y)) continue;
        let d = 0;
        if (near.length) { d = Infinity; for (let k = 0; k < near.length; k += 2) d = Math.min(d, Math.hypot(near[k] - x, near[k + 1] - y)); }
        if (!door || d < door.d) door = { x, y, d };
      }
    }
  }
  if (!door) door = { x: cx, y: cy + Math.sqrt(b.a) };
  const reach = Math.sqrt(b.a) * 1.5 + 30; // beyond this from the centre it can't be within talk range
  return { name, x: door.x, y: door.y, cx, cy, h: b.h || 8, reach, dist: (x, y) => distToRings(b.rings, x, y) };
}

// distance from (x, y) to the walls, or Infinity when clearly far (cheap per-frame prefilter)
export function wallDistance(spot, x, y) {
  return Math.hypot(x - spot.cx, y - spot.cy) > spot.reach ? Infinity : spot.dist(x, y);
}

// Marker over a building, raised by 0.45 × building height (metres). st = { icon, label, locked, done, near }
export function drawSpot(ctx, info, spot, st) {
  const { time, W, H, worldToScreen, mapMode } = info;
  const [sx, sy] = worldToScreen(spot.cx, spot.cy);
  const border = st.near ? '#ff6f9c' : st.locked ? '#c9bfc5' : '#a98bf0';
  if (mapMode) { pill(ctx, sx, sy - 18 - 36 + Math.sin(time * 2.5) * 2, `${st.locked ? '🔒' : st.done ? '✓' : st.icon} ${st.label}`, { border, size: 12 }); return; }
  if (sx < -140 || sx > W + 140 || sy < -240 || sy > H + 240) return;
  const pxm = worldToScreen(1, 0)[0] - worldToScreen(0, 0)[0];
  const m = Math.max(7, pxm * 1.6), raise = 0.45 * spot.h * pxm;
  const bob = st.near ? Math.sin(time * 6) * 4 : Math.sin(time * 2) * 2;
  const r = Math.max(14, 1.1 * m), by = sy - raise - 48 - 1.6 * m + bob; // 48 px extra: sits above the building's name sign
  ctx.beginPath(); ctx.moveTo(sx - r * 0.45, by + r * 0.8); ctx.lineTo(sx, by + r * 1.5); ctx.lineTo(sx + r * 0.45, by + r * 0.8); ctx.closePath();
  ctx.fillStyle = border; ctx.fill();
  ctx.beginPath(); ctx.arc(sx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = st.locked ? '#f1ecef' : '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = border; ctx.stroke();
  ctx.font = `${Math.round(r * 1.1)}px Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = st.locked ? 0.7 : 1;
  ctx.fillText(st.locked ? '🔒' : st.done ? '✓' : st.icon, sx, by + 1);
  ctx.globalAlpha = 1;
  pill(ctx, sx, by - r - 16, st.label, { border, size: 13 });
}
