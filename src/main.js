// UBC Explorer — a cute top-down game level built from real OpenStreetMap data.
// Play view: textured ground, 2.5D buildings with walls/windows/shadows, props, proximity signs.
// Map view (M): flat pastel world map with labels.
import { loadWorld, PLAYER_RADIUS } from './world.js';
import { makeTiles } from './art/tiles.js';
import { PPM } from './art/pixel.js';
import { game } from './game/api.js';
import { perf } from './render/perf.js';
import { setupBench } from './render/bench.js';
import { TileCache } from './render/tiles.js';
import { createScene, OCEAN, FONT, INK } from './render/scene.js';
import { drawPlayerSprite, poiIcon as poiIconAt, sign as signAt, heartPath as heartPathAt } from './render/sprites.js';


const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false }); // always fully painted: lets the compositor skip blending
const $ = (id) => document.getElementById(id);
const TX = makeTiles(ctx); // pixel-art ground patterns (src/art/tiles.js), same keys as the old textures.js

const world = await loadWorld();
const D = world.data;
const B = world.bounds;
const scene = createScene(world, TX);
const { bLift, bldLabels, areaLabels, drawShore, drawGround, drawGroundUpper, drawTop, drawAll, drawWorld, tileOpaque } = scene;
const occluder = () => scene.occluder(player.x, player.y);
const poiIcon = (kind, x, y) => poiIconAt(ctx, kind, x, y);
const sign = (text, x, y, alpha, small) => signAt(ctx, text, x, y, alpha, small);
const heartPath = (x, y, s) => heartPathAt(ctx, x, y, s);
function drawPlayer(c) {
  const [sx, sy] = worldToScreen(player.x, player.y, c);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPlayerSprite(ctx, sx, sy, mapMode ? 10 : Math.max(15, PLAYER_RADIUS * c.zoom * 2.4), player, time);
}

// ---------- state ----------
const player = { x: D.spawn[0], y: D.spawn[1], angle: Math.PI / 2, moving: false, sprint: false, walkT: 0 };
const isFree = (x, y) => world.onLand(x, y) && world.buildingAt(x, y) < 0 && world.move(x, y, 0, 0)[0] === x;
for (let r = 0, found = isFree(player.x, player.y); !found && r < 400; r += 2)
  for (let a = 0; a < 24 && !found; a++) {
    const x = D.spawn[0] + Math.cos((a / 24) * Math.PI * 2) * r, y = D.spawn[1] + Math.sin((a / 24) * Math.PI * 2) * r;
    if (isFree(x, y)) { player.x = x; player.y = y; found = true; }
  }
// pixel art is drawn at PPM px/m and shown at whole multiples: zoom steps through these levels
const ZOOMS = [2, 4, 6, 8];
const cam = { x: player.x, y: player.y, zoom: 4 };
let mapMode = location.hash === '#map';
const at = location.hash.match(/^#at=(-?[\d.]+),(-?[\d.]+)/); // debug: #at=lat,lon
if (at) { const p = world.fromLatLon(+at[1], +at[2]); player.x = cam.x = p.x; player.y = cam.y = p.y; }
let waypoint = null;
const puffs = [];
const keys = new Set();
let W = 0, H = 0, dpr = 1, time = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
}
addEventListener('resize', resize);
resize();

const viewCam = () => {
  if (!mapMode) return cam;
  const z = Math.min(W / (B.maxX - B.minX), H / (B.maxY - B.minY)) * 0.96;
  return { x: (B.minX + B.maxX) / 2, y: (B.minY + B.maxY) / 2, zoom: z };
};
const screenToWorld = (sx, sy, c = viewCam()) => ({ x: c.x + (sx - W / 2) / c.zoom, y: c.y + (sy - H / 2) / c.zoom });
const worldToScreen = (x, y, c = viewCam()) => [(x - c.x) * c.zoom + W / 2, (y - c.y) * c.zoom + H / 2];

// ---------- drawing ----------
function drawWaves(g, c) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.lineCap = 'round';
  const step = 70, ox = ((-c.x * c.zoom) % step + step) % step, oy = ((-c.y * c.zoom) % step + step) % step;
  g.beginPath();
  for (let y = -step; y < H + step; y += step)
    for (let x = -step; x < W + step; x += step) {
      const row = Math.round((y - oy + c.y * c.zoom) / step), col = Math.round((x - ox + c.x * c.zoom) / step);
      const ph = Math.sin(time * 1.6 + row * 1.3 + col * 0.7);
      const sx = x + ox + (row % 2) * step * 0.5 + ph * 6, sy = y + oy + Math.cos(time * 1.2 + col) * 3;
      g.moveTo(sx - 8, sy); g.quadraticCurveTo(sx - 4, sy + 4, sx, sy); g.quadraticCurveTo(sx + 4, sy + 4, sx + 8, sy);
    }
  g.stroke();
}

// Static world bitmap caches (see render/tiles.js, render/scene.js):
//  tiles      one merged bitmap per tile — the normal case, a single blit per tile
//  tilesSplit the same tiles as 3 layers [ground, shadows/street trees, buildings] so live things
//             can go between them: the player behind a building (only tiles under the player are
//             needed) and plugin ground layers such as a route (game.addGroundLayer; all tiles)
const tiles = new TileCache({ layers: [drawAll], opaque: tileOpaque, smoothing: false, tilePx: 480, artPPM: PPM });
const tilesSplit = new TileCache({ layers: [drawGround, drawGroundUpper, drawTop], opaque: tileOpaque, smoothing: false, tilePx: 480, artPPM: PPM });
const tileInfo = (t) => `${t.stats.live} live, ${t.stats.rendered} rendered (${(t.stats.renderMs / Math.max(1, t.stats.rendered)).toFixed(1)} ms avg)`;
perf.extra = () => `tiles  ${tileInfo(tiles)}\nsplit  ${tileInfo(tilesSplit)}`;

// device-px rect covering the player sprite and its dust puffs
function playerRect(c) {
  const r = Math.max(15, PLAYER_RADIUS * c.zoom * 2.4);
  const [sx, sy] = worldToScreen(player.x, player.y, c);
  let x0 = sx - 1.6 * r, y0 = sy - 3.2 * r, x1 = sx + 1.6 * r, y1 = sy + 1.3 * r;
  for (const p of puffs) {
    const [px, py] = worldToScreen(p.x, p.y, c), pr = 12;
    x0 = Math.min(x0, px - pr); y0 = Math.min(y0, py - pr); x1 = Math.max(x1, px + pr); y1 = Math.max(y1, py + pr);
  }
  return [Math.max(0, Math.floor(x0 * dpr)), Math.max(0, Math.floor(y0 * dpr)), Math.min(canvas.width, Math.ceil(x1 * dpr)), Math.min(canvas.height, Math.ceil(y1 * dpr))];
}

function drawPuffs(c) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const p of puffs) {
    const k = p.t / 0.5;
    const [sx, sy] = worldToScreen(p.x, p.y, c);
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(sx, sy, 3 + k * 7, 0, Math.PI * 2); ctx.fill();
  }
}

// world-map labels (M view)
function drawMapLabels(g, c, view) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const placed = [];
  const fits = (x, y, w, h) => {
    if (x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) return false;
    for (const r of placed) if (Math.abs(r[0] - x) * 2 < r[2] + w && Math.abs(r[1] - y) * 2 < r[3] + h) return false;
    placed.push([x, y, w, h]);
    return true;
  };
  const inView = (x, y) => x > view[0] && x < view[2] && y > view[1] && y < view[3];
  const label = (text, x, y, font, color) => {
    g.font = font;
    const w = g.measureText(text).width + 8;
    if (!fits(x, y, w, 22)) return;
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.strokeText(text, x, y);
    g.fillStyle = color; g.fillText(text, x, y);
  };
  for (const a of areaLabels) {
    if (!inView(a.c[0], a.c[1]) || Math.sqrt(a.a) * c.zoom < 60) continue;
    const [sx, sy] = worldToScreen(a.c[0], a.c[1], c);
    label(a.name, sx, sy, `800 16px ${FONT}`, a.k === 'water' || a.k === 'sand' ? '#3c8db5' : '#4c9b58');
  }
  for (const b of bldLabels) {
    if (!inView(b.c[0], b.c[1]) || Math.sqrt(b.a) * c.zoom < 14) continue;
    const [sx, sy] = worldToScreen(b.c[0], b.c[1], c);
    label(b.name, sx, sy, `800 14px ${FONT}`, INK);
  }
}

// The world map is static apart from the sea, the player and the waypoint: render the flat map,
// fog and labels once per window size into a bitmap and blit it each frame.
let mapCache = null;
function drawMapCached(c, view) {
  const key = `${canvas.width}x${canvas.height}@${dpr}`;
  if (!mapCache || mapCache.key !== key) {
    const cv = mapCache?.canvas || document.createElement('canvas');
    cv.width = canvas.width; cv.height = canvas.height;
    const g = cv.getContext('2d');
    drawWorld(g, c, view, { scale: dpr, ox: (W * dpr) / 2, oy: (H * dpr) / 2 });
    drawMapLabels(g, c, view);
    mapCache = { key, canvas: cv };
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(mapCache.canvas, 0, 0);
}
// label widths change once the web font arrives
document.fonts?.addEventListener?.('loadingdone', () => { mapCache = null; });

// in-game: emoji badges for cafés etc., and wooden signs over nearby buildings
const poiLift = D.pois.map((p) => { const bi = world.buildingAt(p.x, p.y); return bi >= 0 ? bLift[bi] : 0; });
function drawGameOverlay(c, view) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  D.pois.forEach((p, i) => {
    const dist = Math.hypot(p.x - player.x, p.y - player.y);
    if (dist > 90) return;
    const [sx, sy] = worldToScreen(p.x, p.y - poiLift[i], c);
    const bob = Math.sin(time * 2.5 + p.x) * 2;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (90 - dist) / 25);
    poiIcon(p.kind, sx, sy - 12 + bob);
    ctx.restore();
    if (dist < 30) sign(p.name, sx, sy - 46 + bob, 1, true);
  });
  const near = [];
  for (let i = 0; i < D.buildings.length; i++) {
    const b = D.buildings[i];
    if (!b.name) continue;
    const d = Math.hypot(b.c[0] - player.x, b.c[1] - player.y) - Math.sqrt(b.a) / 2;
    if (d < 45) near.push([d, i]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const shown = new Set();
  for (const [d, i] of near) {
    const b = D.buildings[i];
    if (shown.has(b.name)) continue;
    shown.add(b.name);
    if (shown.size > 3) break;
    const [sx, sy] = worldToScreen(b.c[0], b.c[1] - bLift[i], c);
    sign(b.name, sx, sy - 10, Math.max(0, Math.min(1, (45 - d) / 20)));
  }
}
function drawWaypoint(c) {
  if (!waypoint) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [sx, sy] = worldToScreen(waypoint.x, waypoint.y, c);
  const onScreen = sx > 20 && sx < W - 20 && sy > 20 && sy < H - 20;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  if (onScreen || mapMode) {
    const bob = Math.abs(Math.sin(time * 3)) * 8;
    if (!mapMode) { // light beam, like a quest marker
      const grd = ctx.createLinearGradient(0, sy - 140, 0, sy);
      grd.addColorStop(0, 'rgba(255,111,156,0)'); grd.addColorStop(1, 'rgba(255,111,156,0.4)');
      ctx.fillStyle = grd; ctx.fillRect(sx - 9, sy - 140, 18, 140);
    }
    ctx.fillStyle = 'rgba(255,111,156,0.3)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 12 + bob * 0.4, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6f9c';
    heartPath(sx, sy - 18 - bob, 14); ctx.stroke(); ctx.fill();
  } else {
    const [px, py] = worldToScreen(player.x, player.y, c);
    const a = Math.atan2(sy - py, sx - px);
    const m = 40;
    const t = Math.min(Math.abs((W / 2 - m) / Math.cos(a)), Math.abs((H / 2 - m) / Math.sin(a)));
    const ax = W / 2 + Math.cos(a) * t, ay = H / 2 + Math.sin(a) * t;
    const pulse = 1 + Math.sin(time * 5) * 0.08;
    ctx.save(); ctx.translate(ax, ay); ctx.scale(pulse, pulse);
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#ff6f9c'; heartPath(0, 3, 10); ctx.fill();
    ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(18, -7); ctx.lineTo(18, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// Soft vignette. It used to be a full-screen radial-gradient fill on the canvas every frame;
// as a CSS layer just above the canvas the compositor draws it for free, with the same gradient.
const vignette = document.createElement('div');
vignette.id = 'vignette';
Object.assign(vignette.style, { position: 'fixed', inset: '0', pointerEvents: 'none' });
canvas.after(vignette);
function sizeVignette() {
  vignette.style.background = `radial-gradient(circle at 50% 50%, rgba(60,30,80,0) ${Math.min(W, H) * 0.35}px, rgba(60,30,80,0.28) ${Math.hypot(W, H) * 0.6}px)`;
}
function drawVignette() {
  const show = mapMode ? 'none' : '';
  if (vignette.style.display !== show) vignette.style.display = show;
  if (vignette.dataset.size !== `${W}x${H}`) { vignette.dataset.size = `${W}x${H}`; sizeVignette(); }
}

// ---------- radar (circular minimap centred on the player) ----------
const radar = $('minimap');
const RSIZE = 170, RS = 0.22; // px, px per metre
const radarBase = document.createElement('canvas');
const rdpr = Math.min(window.devicePixelRatio || 1, 2);
{
  radar.width = radar.height = RSIZE * rdpr;
  radar.style.width = radar.style.height = RSIZE + 'px';
  radarBase.width = Math.ceil((B.maxX - B.minX) * RS * rdpr); radarBase.height = Math.ceil((B.maxY - B.minY) * RS * rdpr);
  const g = radarBase.getContext('2d');
  g.fillStyle = OCEAN; g.fillRect(0, 0, radarBase.width, radarBase.height);
  const mc = { x: (B.minX + B.maxX) / 2, y: (B.minY + B.maxY) / 2, zoom: RS };
  drawWorld(g, mc, [B.minX, B.minY, B.maxX, B.maxY], { scale: rdpr, ox: radarBase.width / 2, oy: radarBase.height / 2, flat: true });
}
const rctx = radar.getContext('2d');
function drawRadar() {
  const R = RSIZE / 2;
  rctx.setTransform(rdpr, 0, 0, rdpr, 0, 0);
  rctx.clearRect(0, 0, RSIZE, RSIZE);
  rctx.save();
  rctx.beginPath(); rctx.arc(R, R, R, 0, Math.PI * 2); rctx.clip();
  rctx.fillStyle = 'rgb(236,226,255)'; rctx.fillRect(0, 0, RSIZE, RSIZE);
  const px = (player.x - B.minX) * RS, py = (player.y - B.minY) * RS;
  rctx.drawImage(radarBase, (px - R) * rdpr, (py - R) * rdpr, RSIZE * rdpr, RSIZE * rdpr, 0, 0, RSIZE, RSIZE);
  if (waypoint) {
    let wx = (waypoint.x - player.x) * RS, wy = (waypoint.y - player.y) * RS;
    const d = Math.hypot(wx, wy);
    if (d > R - 10) { wx *= (R - 10) / d; wy *= (R - 10) / d; }
    rctx.fillStyle = '#ff6f9c'; rctx.strokeStyle = '#fff'; rctx.lineWidth = 2;
    rctx.beginPath(); rctx.arc(R + wx, R + wy, 5, 0, Math.PI * 2); rctx.fill(); rctx.stroke();
  }
  rctx.translate(R, R); rctx.rotate(player.angle);
  rctx.fillStyle = '#ff6f9c'; rctx.strokeStyle = '#fff'; rctx.lineWidth = 2;
  rctx.beginPath(); rctx.moveTo(8, 0); rctx.lineTo(-6, -6); rctx.lineTo(-3, 0); rctx.lineTo(-6, 6); rctx.closePath(); rctx.stroke(); rctx.fill();
  rctx.restore();
  rctx.font = `800 11px ${FONT}`; rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
  rctx.fillStyle = '#fff'; rctx.beginPath(); rctx.arc(R, 10, 8, 0, Math.PI * 2); rctx.fill();
  rctx.fillStyle = '#e0588a'; rctx.fillText('N', R, 10.5);
}
radar.addEventListener('click', () => toggleMap(true));

// ---------- input ----------
const search = $('search'), results = $('results');
addEventListener('keydown', (e) => {
  const ae = document.activeElement;
  if (ae && (ae === search || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
  if (game.inputLocked) return;
  if (e.key === '/') { e.preventDefault(); search.focus(); search.select(); return; }
  if (e.key === 'm' || e.key === 'M') { toggleMap(); return; }
  if (e.key === 'h' || e.key === 'H') { toggleHelp(); return; }
  if (e.key === 'Escape') { if (!$('help').hidden) toggleHelp(false); else toggleMap(false); return; }
  if (e.key === 'q' || e.key === '-') zoomStep(-1);
  if (e.key === 'e' || e.key === '=' || e.key === '+') zoomStep(1);
  keys.add(e.key.toLowerCase());
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const zoomStep = (d) => {
  const i = ZOOMS.reduce((b, z, k) => (Math.abs(z - cam.zoom) < Math.abs(ZOOMS[b] - cam.zoom) ? k : b), 0);
  cam.zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + d))];
};
let wheelAcc = 0;
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (mapMode) return;
  wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) >= 120) { zoomStep(wheelAcc < 0 ? 1 : -1); wheelAcc = 0; }
}, { passive: false });
canvas.addEventListener('click', (e) => {
  if (!mapMode) return;
  const p = screenToWorld(e.clientX, e.clientY);
  if (e.shiftKey) {
    if (world.onLand(p.x, p.y) && world.buildingAt(p.x, p.y) < 0) { player.x = p.x; player.y = p.y; cam.x = p.x; cam.y = p.y; toggleMap(false); toast('✨ Poof! Teleported'); }
    else toast("Can't teleport into a building or the sea 🌊");
    return;
  }
  const b = world.buildingAt(p.x, p.y);
  setWaypoint(p.x, p.y, b >= 0 ? D.buildings[b].name : null);
});

// "?" help panel next to the search bar
const helpBtn = $('help-btn'), helpPanel = $('help');
function toggleHelp(on = helpPanel.hidden) {
  helpPanel.hidden = !on;
  helpBtn.setAttribute('aria-expanded', String(on));
  helpBtn.classList.remove('pulse');
}
helpBtn.addEventListener('click', () => toggleHelp());
addEventListener('pointerdown', (e) => { if (!helpPanel.hidden && !e.target.closest('#help, #help-btn')) toggleHelp(false); });

function toggleMap(on = !mapMode) {
  const changed = on !== mapMode;
  mapMode = on;
  game.mapMode = mapMode;
  document.body.classList.toggle('mapmode', mapMode);
  if (changed) game.emit('map:toggle', { open: mapMode });
}
toggleMap(mapMode);
if (location.hash === '#help') toggleHelp(true); // debug

let selIdx = 0, found = [];
function renderResults() {
  results.innerHTML = '';
  found.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = i === selIdx ? 'sel' : '';
    li.innerHTML = `<div></div><span>${p.kind.replace('_', ' ')}</span>`;
    li.firstChild.textContent = p.name;
    li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(p); });
    results.appendChild(li);
  });
}
function pick(p) {
  setWaypoint(p.x, p.y, p.name);
  search.value = ''; found = []; renderResults(); search.blur();
}
search.addEventListener('input', () => { found = world.search(search.value); selIdx = 0; renderResults(); });
search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { selIdx = Math.min(found.length - 1, selIdx + 1); renderResults(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { selIdx = Math.max(0, selIdx - 1); renderResults(); e.preventDefault(); }
  else if (e.key === 'Enter' && found[selIdx]) pick(found[selIdx]);
  else if (e.key === 'Escape') { search.value = ''; found = []; renderResults(); search.blur(); }
});

function setWaypoint(x, y, name) {
  waypoint = { x, y, name };
  game.emit('waypoint:set', waypoint);
  toast(`💗 New goal: ${name || 'the marked spot'}`);
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2200);
}

// zone banner: shows a building's name when you arrive at it
let zoneName = null, zoneCandidate = null, zoneSince = 0;
function updateZone() {
  const near = world.nearestBuilding(player.x, player.y, 14);
  const name = near?.name ?? null;
  if (name !== zoneCandidate) { zoneCandidate = name; zoneSince = time; }
  if (name && name !== zoneName && time - zoneSince > 0.5) {
    zoneName = name;
    game.emit('zone:enter', { name, index: near.index });
    const z = $('zone');
    z.textContent = name;
    z.classList.remove('show'); void z.offsetWidth; z.classList.add('show');
  }
}

// ---------- loop ----------
const WALK = 45, SPRINT = 110; // m/s — sped up so the whole campus is quick to cross
let last = performance.now(), hudTimer = 0, puffTimer = 0;
function frame(now) {
  perf.frameStart();
  perf.begin('update');
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (bench.active) dt = 1 / 60;
  time += dt;

  let mx = 0, my = 0;
  if (game.inputLocked) keys.clear();
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  player.moving = !!(mx || my) && !mapMode;
  player.sprint = player.moving && keys.has('shift');
  if (player.moving) {
    const len = Math.hypot(mx, my), sp = (player.sprint ? SPRINT : WALK) * (game.demo ? game.demoParams.speed : 1) * dt;
    [player.x, player.y] = world.move(player.x, player.y, (mx / len) * sp, (my / len) * sp);
    player.angle = Math.atan2(my, mx);
    player.walkT += dt;
    puffTimer -= dt;
    if (player.sprint && puffTimer <= 0) { puffs.push({ x: player.x, y: player.y, t: 0 }); puffTimer = 0.07; }
  } else player.walkT = 0;
  if (bench.active) bench.step(dt);
  for (const p of puffs) p.t += dt;
  while (puffs.length && puffs[0].t > 0.5) puffs.shift();

  if (waypoint && Math.hypot(waypoint.x - player.x, waypoint.y - player.y) < 18) {
    toast(`🎉 You made it${waypoint.name ? ' to ' + waypoint.name : ''}!`);
    const reached = waypoint;
    waypoint = null;
    game.emit('waypoint:reached', reached);
  }

  const k = 1 - Math.exp(-dt * 8);
  cam.x += (player.x - cam.x) * k; cam.y += (player.y - cam.y) * k;

  let c = viewCam();
  // snap the world origin to whole device pixels so cached tiles blit 1:1 (crisp, no seams)
  const s = c.zoom * dpr, ox = Math.round((W * dpr) / 2 - c.x * s), oy = Math.round((H * dpr) / 2 - c.y * s);
  if (!mapMode) c = { x: ((W * dpr) / 2 - ox) / s, y: ((H * dpr) / 2 - oy) / s, zoom: c.zoom };
  perf.end('update');
  const pad = 40; // margin so tall roofs/shadows just off-screen still draw
  const view = [c.x - W / 2 / c.zoom - pad, c.y - H / 2 / c.zoom - pad, c.x + W / 2 / c.zoom + pad, c.y + H / 2 / c.zoom + pad];
  const drawSea = () => {
    perf.begin('ocean');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = OCEAN; ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawWaves(ctx, c);
    perf.end('ocean');
  };
  if (mapMode) {
    drawSea();
    perf.begin('map');
    drawMapCached(c, view);
    perf.end('map');
    drawWaypoint(c);
    drawPlayer(c);
    drawPluginOverlays(c, dt);
  } else {
    perf.begin('occluder');
    const hidden = occluder() >= 0;
    perf.end('occluder');
    const seaAndShore = () => {
      drawSea();
      perf.begin('shore');
      ctx.setTransform(s, 0, 0, s, ox, oy);
      drawShore(ctx, time);
      perf.end('shore');
    };
    const groundLayers = game.hasGroundLayers();
    // missing tiles are rendered synchronously only if nothing (not even a stretched
    // fallback) can stand in; the rest is spread across frames within this budget
    if (!groundLayers) {
      perf.begin('tiles');
      tiles.update(s, ox, oy, canvas.width, canvas.height, { budgetMs: 4, prefetch: 1 });
      perf.end('tiles');
      if (!tiles.allOpaque) seaAndShore(); // some sea or coast on screen
      perf.begin('blit');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      tiles.draw(ctx, 0);
      perf.end('blit');
      if (hidden) { // redraw just the player's patch as ground, player, buildings
        perf.begin('behind');
        const R = playerRect(c);
        tilesSplit.update(s, ox, oy, canvas.width, canvas.height, { area: R, sync: true, prefetch: 0 });
        ctx.save();
        ctx.beginPath(); ctx.rect(R[0], R[1], R[2] - R[0], R[3] - R[1]); ctx.clip();
        if (!tilesSplit.allOpaque) seaAndShore();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        tilesSplit.draw(ctx, 0); tilesSplit.draw(ctx, 1);
        drawPuffs(c); drawPlayer(c);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        tilesSplit.draw(ctx, 2);
        ctx.restore();
        perf.end('behind');
      }
    } else {
      perf.begin('tiles');
      tilesSplit.update(s, ox, oy, canvas.width, canvas.height, { budgetMs: 4, prefetch: 1 });
      perf.end('tiles');
      if (!tilesSplit.allOpaque) seaAndShore();
      perf.begin('blit');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      tilesSplit.draw(ctx, 0);
      ctx.setTransform(s, 0, 0, s, ox, oy);
      game._drawGround(ctx, { time, zoom: c.zoom, view }); // live world-space ground layers (routes…)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      tilesSplit.draw(ctx, 1);
      if (hidden) { drawPuffs(c); drawPlayer(c); ctx.setTransform(1, 0, 0, 1, 0, 0); } // player behind a building
      tilesSplit.draw(ctx, 2);
      perf.end('blit');
    }
    perf.begin('player');
    if (!hidden) { drawPuffs(c); drawPlayer(c); }
    else { ctx.save(); ctx.globalAlpha = 0.45; drawPlayer(c); ctx.restore(); } // x-ray silhouette through the building
    perf.end('player');
    perf.begin('overlay');
    drawGameOverlay(c, view);
    drawWaypoint(c);
    drawPluginOverlays(c, dt);
    perf.end('overlay');
    perf.begin('radar');
    drawRadar();
    perf.end('radar');
  }

  drawVignette();
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.2;
    updateZone();
    const wp = $('waypoint');
    wp.hidden = !waypoint;
    if (waypoint) {
      const d = Math.hypot(waypoint.x - player.x, waypoint.y - player.y);
      wp.innerHTML = `<small>GOAL</small><div></div><span>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(2) + ' km'}</span>`;
      wp.querySelector('div').textContent = waypoint.name || 'Marked spot';
    }
  }
  game.emit('frame', { dt, time });
  perf.frameEnd();
  requestAnimationFrame(frame);
}
function drawPluginOverlays(c, dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game._drawOverlays(ctx, { time, dt, W, H, worldToScreen: (x, y) => worldToScreen(x, y, c), mapMode });
}
const bench = setupBench({ world, player, cam, ctx });
requestAnimationFrame(frame);

// Handy hooks for building game logic on top (e.g. from the console or other modules)
window.ubc = { world, player, cam, setWaypoint, toast, toggleMap };
game._attach({
  world, player, cam, setWaypoint, toast, toggleMap, mapMode,
  worldToScreen: (x, y) => worldToScreen(x, y), screenToWorld: (sx, sy) => screenToWorld(sx, sy),
});
