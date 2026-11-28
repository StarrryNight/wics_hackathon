// Scripted benchmark: open with #bench (or #bench-sync to flush the canvas after every section,
// so raster cost lands in the right bucket). Sprints the player along a fixed route (Main Mall,
// south campus, the forest, back) at a fixed 1/60 s step and logs per-section frame timings.
// Append -coast (e.g. #bench-sync-coast) to run along the western shoreline instead.
// Result: console.log('[bench] {...}') and window.__bench.
import { perf, summarise } from './perf.js';

const ROUTES = {
  campus: [[13, -171], [60, 430], [60, 1100], [530, 1120], [950, 1640], [1500, 1000], [700, 300], [13, -171]],
  coast: [[-560, -900], [-950, -400], [-870, 120], [-850, 460], [-490, 790]], // sea + animated shoreline on screen
};
const SPEED = 70, WARMUP = 30;

export function setupBench({ player, ctx }) {
  const m = location.hash.match(/^#bench(-sync)?(-coast)?/);
  const bench = { active: !!m, step() {} };
  if (!m) return bench;
  perf.enabled = true;
  if (m[1]) perf.sync = ctx;
  const ROUTE = ROUTES[m[2] ? 'coast' : 'campus'];
  let seg = 0, t = 0, frames = 0;
  player.x = ROUTE[0][0]; player.y = ROUTE[0][1];
  bench.step = (dt) => {
    frames++; window.__benchFrames = frames;
    if (frames === WARMUP) perf.samples = [];
    const [ax, ay] = ROUTE[seg], [bx, by] = ROUTE[seg + 1];
    const len = Math.hypot(bx - ax, by - ay);
    t += (SPEED * dt) / len;
    if (t >= 1 && seg < ROUTE.length - 2) { t = 0; seg++; }
    if (t >= 1 && seg >= ROUTE.length - 2) {
      bench.active = false;
      const res = summarise(perf.samples);
      window.__bench = res;
      console.log('[bench] ' + JSON.stringify(res));
      perf.samples = null;
      return;
    }
    const [cx, cy] = ROUTE[seg], [dx, dy] = ROUTE[seg + 1];
    player.x = cx + (dx - cx) * t; player.y = cy + (dy - cy) * t;
    player.angle = Math.atan2(dy - cy, dx - cx);
    player.moving = true; player.sprint = true; player.walkT += dt;
  };
  return bench;
}
