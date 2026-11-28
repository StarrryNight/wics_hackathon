// Navigation route (Agent: navigation). See src/game/api.js.
// When a waypoint is set, draws a dotted walking trail on the ground from the player to the goal
// along real walkways/roads (graph.js), trimming the walked part each frame and re-routing when the
// player strays. Drawn via game.addGroundLayer (under buildings); falls back to a screen-space
// overlay on frames where the engine didn't call the ground layers (e.g. not wired yet, map view).
import { game } from '../game/api.js';
import { buildGraph, findRoute } from './graph.js';

let G = null; // walking graph (built once, when idle)
let goal = null; // { x, y }
let route = null; // flat [x,y,…] from the start's network point to the goal; null = straight line
let cum = null; // cumulative length at each route point
let seg = 0; // index of the route segment the player is on
let proj = null; // [x, y] player's projection onto the route
let lastRoute = -1e9, now = 0;
let frameNo = 0, groundFrame = -1;

function setRoute(pts) {
  route = pts; seg = 0; proj = pts ? [pts[0], pts[1]] : null;
  if (!pts) { cum = null; return; }
  cum = new Float64Array(pts.length / 2);
  for (let i = 1; i < cum.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
}
function reroute() {
  lastRoute = now;
  if (!goal || !G) { setRoute(null); return; }
  const p = game.player;
  setRoute(findRoute(G, p.x, p.y, goal.x, goal.y));
}

// Track progress along the route (search a short window ahead) and re-route when off it.
function update() {
  if (!goal || !route) { if (goal && G && now - lastRoute > 3) reroute(); return; }
  const { x, y } = game.player;
  let bd = Infinity, bs = seg, bx = 0, by = 0;
  const n = cum.length - 1;
  for (let i = seg; i < n && cum[i] - cum[seg] < 60; i++) {
    const ax = route[2 * i], ay = route[2 * i + 1], dx = route[2 * i + 2] - ax, dy = route[2 * i + 3] - ay;
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    const px = ax + dx * t, py = ay + dy * t, d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; bs = i; bx = px; by = py; }
  }
  seg = bs; proj = [bx, by];
  if (bd > 15 * 15 && now - lastRoute > 0.6) reroute();
}

// Draw in world metres. z = px per metre.
function draw(ctx, z, view) {
  if (!goal) return;
  const p = game.player;
  // trail points from the player onwards
  const pts = [p.x, p.y];
  if (route) {
    pts.push(proj[0], proj[1]);
    for (let i = seg + 1; i < cum.length; i++) pts.push(route[2 * i], route[2 * i + 1]);
  } else pts.push(goal.x, goal.y);
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  if (L < 1) return;

  const rpx = Math.max(4, Math.min(8, 3 + 0.8 * z)); // dot radius in px
  const r = rpx / z, sp = r * 4.2;
  // bold trail: dark outline, then a solid pink band, then flowing white dots on top
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.strokeStyle = 'rgba(90, 30, 60, 0.55)'; ctx.lineWidth = r * 4.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 111, 156, 0.95)'; ctx.lineWidth = r * 3.2; ctx.stroke();
  // dots flowing toward the goal (phase anchored at the goal so walking doesn't make them jump)
  const [x0, y0, x1, y1] = view, m = r * 2;
  ctx.beginPath();
  let s = (L + now * sp * 1.2) % sp; // distance from start of the first dot
  let acc = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2], ay = pts[i - 1], dx = pts[i] - ax, dy = pts[i + 1] - ay;
    const len = Math.hypot(dx, dy);
    if (!len) continue;
    for (; s <= acc + len; s += sp) {
      const f = (s - acc) / len, x = ax + dx * f, y = ay + dy * f;
      if (x < x0 - m || x > x1 + m || y < y0 - m || y > y1 + m) continue;
      const k = L - s < sp * 3 ? Math.max(0.3, (L - s) / (sp * 3)) : 1; // shrink into the goal
      ctx.moveTo(x + r * k, y); ctx.arc(x, y, r * k, 0, Math.PI * 2);
    }
    acc += len;
  }
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = 'rgba(200, 60, 110, 0.9)'; ctx.lineWidth = r * 0.35; ctx.stroke();
}

game.on('waypoint:set', ({ x, y }) => { goal = { x, y }; reroute(); });
game.on('waypoint:reached', () => { goal = null; setRoute(null); });
game.on('frame', ({ time }) => { now = time; frameNo++; update(); });

game.ready.then(() => {
  game.addGroundLayer((ctx, { zoom, view }) => { groundFrame = frameNo; draw(ctx, zoom, view); });
  game.addOverlay((ctx, { W, H, worldToScreen }) => {
    if (groundFrame === frameNo || !goal) return; // ground hook already drew it this frame
    const [ox, oy] = worldToScreen(0, 0), [ux] = worldToScreen(1, 0), z = ux - ox;
    if (!(z > 0)) return;
    ctx.transform(z, 0, 0, z, ox, oy);
    draw(ctx, z, [-ox / z, -oy / z, (W - ox) / z, (H - oy) / z]);
  });
  const build = () => {
    const t0 = performance.now();
    G = buildGraph(game.world.data.lines);
    console.info(`[nav] walking graph: ${G.nodes} nodes, ${G.edges} edges in ${(performance.now() - t0).toFixed(0)} ms`);
    if (goal) reroute();
  };
  (window.requestIdleCallback || setTimeout)(build, { timeout: 2000 });
});
