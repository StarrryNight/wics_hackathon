// Static world scene: palettes, geometry baked from the map data into chunked Path2D layers, and
// the functions that paint it. Nothing here changes per frame, so the game view caches
// drawGround/drawTop into bitmap tiles (see tiles.js) and only redraws them when a tile is new.
//
// Draw order of the game view (back to front):
//   sea + waves (main.js, live) -> drawShore (live, animated foam)
//   -> drawGround      [layer 0]  land textures, areas, streams, forest trees, flowers, bushes,
//                                 roads + markings, cliffs, benches
//   -> game._drawGround plugin layers (live, e.g. a walking route), only when any are registered
//   -> drawGroundUpper [layer 1]  building shadows, street trees, lamp bases
//   -> player, when standing behind a building
//   -> drawTop         [layer 2]  walls, windows, roofs, rooftop boxes, lamp heads, fog
//   -> player (normal case), signs, POI badges, waypoint, plugin overlays (main.js, live)
// Normally main.js blits one merged bitmap per tile (drawAll); the split layers are only used
// around the player when it is behind a building, or everywhere while plugin ground layers exist.
// Each piece of the scene is drawn by its own small block/function below, so it can be
// swapped for different art (e.g. sprite stamps) without touching the caching. After changing
// what these functions draw at runtime, call tiles.clear() in main.js.
//
// WHERE THE ART LIVES (pixel-art kit in src/art — edit the art there, placement here):
//   ground textures      src/art/tiles.js    (TX = makeTiles(ctx) in main.js, keyed by AREA_TEX)
//   trees/bushes/flowers src/art/sprites.js  treeSprite/bushSprite/flowerSprite  <- placed by addTree/scatter below
//   lamps/benches        src/art/sprites.js  lampSprite/benchSprite              <- placed along pedestrian malls below
//   buildings            src/art/sprites.js  drawBuilding (walls/windows/door/roof) <- drawTop;
//                                            drawBuildingShadow                   <- drawGroundUpper
//   rooftop boxes        src/art/sprites.js  roofUnitSprite                      <- drawTop
//   shoreline foam       src/art/sprites.js  drawShore                           <- drawShore below (live)
//   player               src/art/sprites.js  playerSprite (wired in src/render/sprites.js)
//   colours              src/art/palette.js  (same pastel palette as the constants below)
//   roads/areas/streams/cliffs/markings: plain fills + strokes in drawGround below
// Tiles are painted at PPM = 2 px/m and upscaled with nearest-neighbour (render/tiles.js artPPM).
import { pointInRing } from '../world.js';
import * as ART from '../art/sprites.js';

// ---------- palettes ----------
export const OCEAN = '#7fd0f0';
export const FLAT = { // world-map (M) colours
  land: '#fdf6e6', residential: '#fbefe6', developed: '#f8efe4', farm: '#f4f3cf', construction: '#f3e7d3',
  park: '#c9efb3', grass: '#cdf0b8', wood: '#a3dd98', scrub: '#bde8a8', wetland: '#bfe8da',
  garden: '#bdeca7', sand: '#fff0bf', rock: '#e9e2dc', pitch: '#aee5a0', parking: '#efe9e6',
  plaza: '#fbf0e2', water: '#9fdcf5', pool: '#a3e6fb',
};
export const AREA_TEX = {
  residential: 'lawn', developed: 'lawn', farm: 'farm', construction: 'dirt', park: 'grass', grass: 'grass',
  wood: 'forest', scrub: 'meadow', wetland: 'meadow', garden: 'grass', sand: 'sand', rock: 'rock',
  pitch: 'pitch', parking: 'asphalt', plaza: 'plaza', water: 'pond', pool: 'pond',
};
export const CAR = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service']);
export const DIRT = new Set(['path', 'track', 'bridleway']);
export const MINOR = new Set(['footway', 'path', 'cycleway', 'track', 'bridleway', 'steps']);
export const FLAT_ROAD = {
  primary: '#ffe39a', primary_link: '#ffe39a', secondary: '#fff0b8', secondary_link: '#fff0b8',
  path: '#fbeed8', track: '#f6e7cc', bridleway: '#f6e7cc', cycleway: '#eef4ff',
};
// roofs: [roof, rim]
export const ROOFS = [
  ['#f7a8b8', '#e0869c'], ['#bba8f0', '#9a86da'], ['#f6bb8c', '#de9866'], ['#8fd6b5', '#68bb95'],
  ['#f5d46d', '#d9b64a'], ['#97c4f0', '#719fd6'], ['#e8dfd3', '#c9bba8'],
];
export const WALLS = ['#fff5e6', '#f2e2cc', '#e2ccb3']; // lit front, side, shaded side
export const WINDOW = '#8fcff0';
export const TREE = { body: '#7ccf86', dark: '#56b26b', light: '#aee8a8', shadow: 'rgba(40,80,60,0.22)' };
export const FLOWERS = ['#ffffff', '#ff9ec0', '#ffe066', '#c9a8ff'];
export const INK = '#7b5a6e';
export const FONT = "'Nunito', 'Quicksand', system-ui, sans-serif";
export const LIFT = 0.45; // how far (m on screen per m of height) roofs rise above their footprint
export const SUN = [0.32, 0.2]; // shadow offset per metre of height
export const CHUNK = 100; // Path2D chunk size (m); small so tile renders only touch nearby geometry

export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- chunked Path2D layers ----------
export class Layer {
  constructor() { this.chunks = new Map(); }
  add(bb, fn) {
    const k = Math.floor((bb[0] + bb[2]) / 2 / CHUNK) * 1000 + Math.floor((bb[1] + bb[3]) / 2 / CHUNK);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, (c = { path: new Path2D(), bb: [Infinity, Infinity, -Infinity, -Infinity] }));
    fn(c.path);
    c.bb[0] = Math.min(c.bb[0], bb[0]); c.bb[1] = Math.min(c.bb[1], bb[1]);
    c.bb[2] = Math.max(c.bb[2], bb[2]); c.bb[3] = Math.max(c.bb[3], bb[3]);
  }
  each(view, fn) { // returns how many chunks were drawn
    let n = 0;
    for (const c of this.chunks.values())
      if (!(c.bb[2] < view[0] || c.bb[0] > view[2] || c.bb[3] < view[1] || c.bb[1] > view[3])) { fn(c.path); n++; }
    return n;
  }
}
// Point-anchored items (sprites, buildings) in CHUNK-sized cells. collect(view) returns the visible
// items sorted by ground y (back to front); draw(g, view) calls each item's draw(g).
export class Stamps {
  constructor() { this.chunks = new Map(); }
  add(x, y, bb, draw, data) {
    const k = Math.floor(x / CHUNK) * 1000 + Math.floor(y / CHUNK);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, (c = { items: [], bb: [Infinity, Infinity, -Infinity, -Infinity] }));
    c.items.push({ y, bb, draw, data });
    c.bb[0] = Math.min(c.bb[0], bb[0]); c.bb[1] = Math.min(c.bb[1], bb[1]);
    c.bb[2] = Math.max(c.bb[2], bb[2]); c.bb[3] = Math.max(c.bb[3], bb[3]);
  }
  collect(view) {
    const out = [];
    const hit = (b) => !(b[2] < view[0] || b[0] > view[2] || b[3] < view[1] || b[1] > view[3]);
    for (const c of this.chunks.values()) if (hit(c.bb)) for (const it of c.items) if (hit(it.bb)) out.push(it);
    return out.sort((a, b) => a.y - b.y);
  }
  draw(g, view) { const list = this.collect(view); for (const it of list) it.draw(g); return list.length; }
}

export const bbFlat = (f, pad = 0) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); }
  return [a - pad, b - pad, c + pad, d + pad];
};
export const ringTo = (p, r, dx = 0, dy = 0) => { p.moveTo(r[0] + dx, r[1] + dy); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] + dx, r[i + 1] + dy); p.closePath(); };
export const lineTo = (p, r) => { p.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]); };
export const ringsBB = (rings) => rings.map((r) => bbFlat(r)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
export const circle = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); };
export const signedArea = (r) => { let s = 0; const n = r.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) s += r[2 * j] * r[2 * i + 1] - r[2 * i] * r[2 * j + 1]; return s / 2; };


export function createScene(world, TX) {
  const D = world.data, B = world.bounds;
  const rand = rng(20261127);

  const landPath = new Path2D();
  for (const r of D.land) ringTo(landPath, r);

  const areaLayers = []; // [[kind, Layer]] in draw order
  for (const a of D.areas) {
    let last = areaLayers[areaLayers.length - 1];
    if (!last || last[0] !== a.k) areaLayers.push((last = [a.k, new Layer()]));
    last[1].add(ringsBB(a.rings), (p) => a.rings.forEach((r) => ringTo(p, r)));
  }

  const roadTypes = [...new Set(D.lines.map((l) => l.k))]; // sorted minor → major
  const roadLayers = Object.fromEntries(roadTypes.map((k) => [k, { normal: new Layer(), tunnel: new Layer(), w: 0 }]));
  for (const l of D.lines) {
    const L = roadLayers[l.k];
    L.w = l.w;
    (l.tunnel ? L.tunnel : L.normal).add(bbFlat(l.p, l.w), (p) => lineTo(p, l.p));
  }

  const streamLayer = new Layer();
  for (const s of D.streams) streamLayer.add(bbFlat(s, 2), (p) => lineTo(p, s));
  const cliffLayer = new Layer();
  for (const c of D.cliffs) cliffLayer.add(bbFlat(c, 3), (p) => lineTo(p, c));

  // ---- trees (pixel sprites, drawn sorted by ground y) ----
  const forestTrees = new Stamps(), streetTrees = new Stamps();
  let treeSeed = 0;
  function addTree(x, y, r, T = streetTrees) {
    const seed = treeSeed++;
    T.add(x, y, [x - r - 3, y - r * 3 - 6, x + r + 3, y + 2], (g) => ART.drawTree(g, x, y, r, seed));
  }
  const drawTrees = (g, T, view) => T.draw(g, view);
  for (let i = 0; i < D.trees.length; i += 2) addTree(D.trees[i], D.trees[i + 1], 3.2 + rand() * 1.6);

  function scatter(a, spacing, chance, fn) {
    const bb = ringsBB(a.rings);
    for (let x = bb[0]; x < bb[2]; x += spacing)
      for (let y = bb[1]; y < bb[3]; y += spacing) {
        if (rand() > chance) continue;
        const px = x + rand() * spacing, py = y + rand() * spacing;
        if (px < B.minX || px > B.maxX || py < B.minY || py > B.maxY) continue;
        let inside = false;
        for (const r of a.rings) if (pointInRing(r, px, py)) inside = !inside;
        if (inside && world.buildingAt(px, py) < 0) fn(px, py);
      }
  }
  const flowerBeds = new Stamps(), bushes = new Stamps();
  for (const a of D.areas) {
    if (a.k === 'wood') scatter(a, 11, 0.8, (x, y) => world.onLand(x, y) && addTree(x, y, 3.6 + rand() * 2.2, forestTrees));
    else if (a.k === 'scrub') scatter(a, 14, 0.5, (x, y) => addTree(x, y, 2.2 + rand() * 1.2, forestTrees));
    else if (a.k === 'garden' || a.k === 'park' || a.k === 'grass') {
      scatter(a, a.k === 'garden' ? 6 : 13, a.k === 'garden' ? 0.7 : 0.3, (x, y) => {
        const spr = ART.flowerSprite(Math.floor(rand() * FLOWERS.length), 1 + Math.floor(rand() * 3));
        flowerBeds.add(x, y, [x - 3, y - 4, x + 3, y + 1.5], (g) => ART.drawSprite(g, spr, x, y));
      });
      if (a.k !== 'garden') scatter(a, 30, 0.35, (x, y) => {
        const spr = ART.bushSprite(Math.floor(rand() * 3));
        bushes.add(x, y, [x - 4, y - 4, x + 4, y + 2], (g) => ART.drawSprite(g, spr, x, y));
      });
    }
  }

  // ---- props along pedestrian malls: lamp posts + benches ----
  const benches = new Stamps(); // lamps go in streetTrees so they depth-sort with the trees
  for (const l of D.lines) {
    if (l.k !== 'pedestrian' || l.tunnel) continue;
    const p = l.p;
    let carry = 8, side = 1, count = 0;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      const ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
      let t = carry;
      for (; t < len; t += 20) {
        const off = l.w / 2 + 1;
        const x = ax + ux * t + nx * off * side, y = ay + uy * t + ny * off * side;
        if (world.buildingAt(x, y) < 0) {
          if (count % 2 === 0) {
            streetTrees.add(x, y, [x - 3, y - 8, x + 3, y + 1.5], (g) => ART.drawSprite(g, ART.lampSprite(), x, y));
          } else {
            const spr = ART.benchSprite(Math.abs(ux) >= Math.abs(uy));
            benches.add(x, y, [x - 3, y - 4, x + 3, y + 2], (g) => ART.drawSprite(g, spr, x, y));
          }
        }
        side = -side; count++;
      }
      carry = t - len;
    }
  }

  // ---- 2.5D buildings ----
  const bFlat = ROOFS.map(() => new Layer()); // flat footprints for the world map
  const bLift = D.buildings.map((b) => Math.max(2, b.h * LIFT));
  const bStamps = new Stamps(); // one entry per building: { b, L, ci } — drawn with the pixel kit
  const bBox = D.buildings.map((b) => ringsBB(b.rings)); // footprint bounding boxes
  D.buildings.forEach((b, bi) => {
    const ci = ((b.name ? [...b.name].reduce((s, ch) => Math.imul(s ^ ch.charCodeAt(0), 2654435761), 7) : Math.imul(bi + 1, 2654435761)) >>> 0) % ROOFS.length;
    const L = bLift[bi];
    const bb = ringsBB(b.rings);
    const bbAll = [bb[0], bb[1] - L, bb[2] + b.h * SUN[0], bb[3] + b.h * SUN[1]];
    bFlat[ci].add(bb, (p) => b.rings.forEach((r) => ringTo(p, r)));
    bStamps.add((bb[0] + bb[2]) / 2, bb[3], bbAll, null, { b, L, ci });
  });

  // rooftop units on bigger buildings so flat roofs aren't empty
  const roofUnits = new Stamps();
  D.buildings.forEach((b, bi) => {
    if (b.a < 350) return;
    const L = bLift[bi], bb = ringsBB(b.rings);
    const n = Math.min(4, 1 + Math.floor(b.a / 1500));
    for (let k = 0, tries = 0; k < n && tries < 30; tries++) {
      const x = bb[0] + rand() * (bb[2] - bb[0]), y = bb[1] + rand() * (bb[3] - bb[1]);
      const w = 2.5 + rand() * 3, h = 2 + rand() * 2.5;
      let ok = true;
      for (const [cx, cy] of [[x - w, y - h], [x + w, y - h], [x - w, y + h], [x + w, y + h]]) {
        let inside = false;
        for (const r of b.rings) if (pointInRing(r, cx, cy)) inside = !inside;
        if (!inside) { ok = false; break; }
      }
      if (!ok) continue;
      k++;
      const spr = ART.roofUnitSprite(w * h > 9 ? 1 : 0);
      roofUnits.add(x, y - L, [x - 4, y - L - 4, x + 4, y - L + 2], (g) => ART.drawSprite(g, spr, x, y - L));
    }
  });

  // labels for the world-map view, biggest first
  const bldLabels = D.buildings.filter((b) => b.name).sort((a, b) => b.a - a.a);
  const areaLabels = D.areas.filter((a) => a.name && a.c && a.a > 3000 && ['park', 'wood', 'garden', 'sand', 'pitch', 'wetland', 'water'].includes(a.k)).sort((a, b) => b.a - a.a);

  function eachRoad(showMinor, fn) {
    for (const k of roadTypes) { if (MINOR.has(k) && !showMinor) continue; fn(k, roadLayers[k]); }
  }

  // flat pastel rendering, used for the world map (M) and the radar
  function drawFlat(g, c, view) {
    const px = 1 / c.zoom;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(5 * px, 3); g.stroke(landPath);
    g.fillStyle = FLAT.land; g.fill(landPath);
    for (const [k, layer] of areaLayers) { g.fillStyle = FLAT[k]; layer.each(view, (p) => g.fill(p)); }
    g.strokeStyle = '#7fcdf0'; g.lineWidth = Math.max(1.8, 1.4 * px); streamLayer.each(view, (p) => g.stroke(p));
    const showMinor = c.zoom > 0.45;
    eachRoad(showMinor, (k, L) => { g.strokeStyle = '#ecdcd4'; g.lineWidth = Math.max(L.w, px) + Math.max(1, 1.6 * px); L.normal.each(view, (p) => g.stroke(p)); });
    eachRoad(showMinor, (k, L) => { g.strokeStyle = FLAT_ROAD[k] || '#ffffff'; g.lineWidth = Math.max(L.w, px * 0.8); L.normal.each(view, (p) => g.stroke(p)); });
    g.strokeStyle = '#d2a982'; g.lineWidth = Math.max(2, 2 * px); cliffLayer.each(view, (p) => g.stroke(p));
    g.lineWidth = Math.max(0.5, 1.2 * px);
    ROOFS.forEach((col, i) => { g.fillStyle = col[0]; g.strokeStyle = col[1]; bFlat[i].each(view, (p) => { g.fill(p); g.stroke(p); }); });
  }

  // textured, 2.5D game rendering — split into the live shoreline plus two cached static layers:
  //   drawShore   animated shallows/foam (drawn every frame, under the tiles)
  //   drawGround  everything the player walks over (cached in tiles, layer 0)
  //   drawTop     walls/roofs/lamp heads + fog (cached in tiles, layer 1); the player goes
  //               between the two layers when standing behind a building
  function drawShore(g, time) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(190,240,250,0.65)'; g.lineWidth = 20; g.stroke(landPath);
    ART.drawShore(g, landPath, time); // pixel shallows + creeping dashed foam
  }

  const intersects = (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  const landBB = ringsBB(D.land);

  function drawGround(g, view) {
    if (!intersects(view, landBB)) return false; // open sea: nothing static below the buildings layer
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = TX.meadow; g.fill(landPath);
    for (const [k, layer] of areaLayers) { g.fillStyle = TX[AREA_TEX[k]]; layer.each(view, (p) => g.fill(p)); }
    g.lineWidth = 0.6; g.strokeStyle = 'rgba(80,120,60,0.18)';
    for (const [k, layer] of areaLayers) if (k === 'wood' || k === 'park' || k === 'grass') layer.each(view, (p) => g.stroke(p));
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    for (const [k, layer] of areaLayers) if (k === 'pitch') layer.each(view, (p) => g.stroke(p));

    g.strokeStyle = '#6fc4ea'; g.lineWidth = 2.2; streamLayer.each(view, (p) => g.stroke(p));
    flowerBeds.draw(g, view);
    bushes.draw(g, view);
    drawTrees(g, forestTrees, view);

    // roads: kerb/edge, then surface
    eachRoad(true, (k, L) => {
      g.strokeStyle = CAR.has(k) ? '#d9d3c8' : DIRT.has(k) ? 'rgba(170,130,80,0.25)' : '#d3c2a4';
      g.lineWidth = L.w + (CAR.has(k) ? 3.2 : DIRT.has(k) ? 0.8 : 0.9);
      L.normal.each(view, (p) => g.stroke(p));
    });
    eachRoad(true, (k, L) => {
      g.strokeStyle = CAR.has(k) ? TX.asphalt : DIRT.has(k) ? TX.dirt : k === 'pedestrian' ? TX.plaza : TX.paving;
      g.lineWidth = L.w;
      L.normal.each(view, (p) => g.stroke(p));
    });
    // lane markings
    g.lineCap = 'butt';
    g.setLineDash([3, 3]); g.lineWidth = 0.35; g.strokeStyle = '#ffd659';
    for (const k of ['primary', 'secondary', 'tertiary']) roadLayers[k]?.normal.each(view, (p) => g.stroke(p));
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    for (const k of ['residential', 'unclassified']) roadLayers[k]?.normal.each(view, (p) => g.stroke(p));
    g.setLineDash([0.4, 0.5]); g.lineWidth = 2.4; g.strokeStyle = 'rgba(150,120,90,0.35)';
    roadLayers.steps?.normal.each(view, (p) => g.stroke(p));
    g.setLineDash([]); g.lineCap = 'round';

    // cliffs: rocky ledge
    g.strokeStyle = '#b48b64'; g.lineWidth = 3; cliffLayer.each(view, (p) => g.stroke(p));
    g.strokeStyle = '#d9b48d'; g.lineWidth = 1.2; cliffLayer.each(view, (p) => g.stroke(p));

    benches.draw(g, view);
    return true;
  }

  // building shadows, then street trees (so roofs overlap trees behind them), lamp posts
  function drawGroundUpper(g, view) {
    let n = 0;
    const bs = bStamps.collect(view);
    if (bs.length) ART.hardLayer(g, 0.2, (s) => { for (const it of bs) ART.drawBuildingShadow(s, it.data.b.rings, it.data.b.h, SUN); });
    n += bs.length;
    n += drawTrees(g, streetTrees, view); // street trees + lamp posts
    return n > 0;
  }

  // everything static in one pass (same result as compositing the three layers)
  function drawAll(g, view) {
    const a = drawGround(g, view), b = drawGroundUpper(g, view), c = drawTop(g, view);
    return a || b || c;
  }

  function drawTop(g, view) {
    let n = 0;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // buildings back-to-front (by south edge): walls + windows + door + shingled roof, hard-edged
    const bs = bStamps.collect(view);
    if (bs.length) ART.hardLayer(g, 1, (s) => { for (const it of bs) ART.drawBuilding(s, it.data.b.rings, it.data.L, it.data.ci); });
    n += bs.length;
    n += roofUnits.draw(g, view);
    if (view[0] < B.minX || view[1] < B.minY || view[2] > B.maxX || view[3] > B.maxY) { drawFog(g); n++; }
    return n > 0;
  }

  // dreamy fog outside the playable world
  function drawFog(g) {
    const big = 1e5;
    g.fillStyle = 'rgba(236,226,255,0.8)';
    g.beginPath();
    g.rect(B.minX - big, B.minY - big, B.maxX - B.minX + 2 * big, B.maxY - B.minY + 2 * big);
    g.rect(B.maxX, B.minY, -(B.maxX - B.minX), B.maxY - B.minY);
    g.fill('nonzero');
  }

  // flat world (map view / radar base), drawn with camera c
  function drawWorld(g, c, view, opts) {
    const s = c.zoom * opts.scale;
    g.setTransform(s, 0, 0, s, opts.ox - c.x * s, opts.oy - c.y * s);
    drawFlat(g, c, view);
    drawFog(g);
  }

  // A ground tile is opaque when it lies wholly inland: inside the world bounds, its centre on land
  // and no coastline segment crossing it. When every visible tile is opaque the sea isn't drawn.
  const coastSegs = [];
  for (const r of D.land) for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    coastSegs.push([Math.min(r[2 * i], r[2 * j]), Math.min(r[2 * i + 1], r[2 * j + 1]), Math.max(r[2 * i], r[2 * j]), Math.max(r[2 * i + 1], r[2 * j + 1])]);
  }
  function tileOpaque(rect) {
    if (rect[0] < B.minX || rect[1] < B.minY || rect[2] > B.maxX || rect[3] > B.maxY) return false;
    for (const sb of coastSegs) if (intersects(sb, rect)) return false;
    return world.onLand((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2);
  }
  // Is the player hidden behind (north of) a building's raised walls/roof?
  function occluder(px, py) {
    for (let i = 0; i < D.buildings.length; i++) {
      const b = D.buildings[i], L = bLift[i], bb = bBox[i];
      // cheap reject: the swept footprint spans y in [bb1 - L, bb3]
      if (px < bb[0] || px > bb[2] || py + L < bb[1] || py > bb[3]) continue;
      // covered if the point lies inside the footprint swept upward by the wall height
      for (let k = 1; k <= 4; k++) {
        let inside = false;
        for (const r of b.rings) if (pointInRing(r, px, py + (L * k) / 4)) inside = !inside;
        if (inside) return i;
      }
    }
    return -1;
  }

  return {
    landPath, bLift, bBox, bldLabels, areaLabels,
    drawFlat, drawShore, drawGround, drawGroundUpper, drawTop, drawAll, drawFog, drawWorld, tileOpaque, occluder,
  };
}
