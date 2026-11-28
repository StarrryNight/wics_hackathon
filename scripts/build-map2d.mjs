// Converts raw OpenStreetMap JSON (data/ubc-osm-2d.json) into a compact 2D game map
// (public/ubc-2d.json) in local metres. x = east, y = south (canvas orientation), 1 unit = 1 m.
// Map data © OpenStreetMap contributors, ODbL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'data/ubc-osm-2d.json');
const OUT = path.join(root, 'public/ubc-2d.json');

// World bounds (must sit inside the fetch bbox in scripts/fetch-osm-2d.sh)
const B = { south: 49.2420, west: -123.2690, north: 49.2800, east: -123.2240 };
const LAT0 = 49.2645, LON0 = -123.2500; // origin ≈ centre of campus
const MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const MY = 110574;
const proj = (lat, lon) => [(lon - LON0) * MX, -(lat - LAT0) * MY];
const [minX, minY] = proj(B.north, B.west);
const [maxX, maxY] = proj(B.south, B.east);
const RECT = { minX, minY, maxX, maxY };

const osm = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const els = osm.elements;

// ---------- geometry helpers ----------
const r1 = (v) => Math.round(v * 10) / 10;
const geomToPts = (g) => g.map((p) => proj(p.lat, p.lon));
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  if (pts.length > 3 && same(pts[0], pts[pts.length - 1])) {
    // closed ring: chord is degenerate, so simplify each half separately
    const m = pts.length >> 1;
    return simplify(pts.slice(0, m + 1), eps).concat(simplify(pts.slice(m), eps).slice(1));
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    let best = -1, bd = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
      if (d > bd) { bd = d; best = i; }
    }
    if (bd > eps) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Sutherland–Hodgman polygon clip against RECT (expanded slightly)
function clipPoly(pts, pad = 20) {
  const R = { minX: RECT.minX - pad, minY: RECT.minY - pad, maxX: RECT.maxX + pad, maxY: RECT.maxY + pad };
  const edges = [
    (p) => p[0] >= R.minX, (p) => p[0] <= R.maxX, (p) => p[1] >= R.minY, (p) => p[1] <= R.maxY,
  ];
  const isect = [
    (a, b) => { const t = (R.minX - a[0]) / (b[0] - a[0]); return [R.minX, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (R.maxX - a[0]) / (b[0] - a[0]); return [R.maxX, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (R.minY - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), R.minY]; },
    (a, b) => { const t = (R.maxY - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), R.maxY]; },
  ];
  let out = pts;
  for (let e = 0; e < 4 && out.length; e++) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      const ci = edges[e](cur), pi = edges[e](prev);
      if (ci) { if (!pi) out.push(isect[e](prev, cur)); out.push(cur); }
      else if (pi) out.push(isect[e](prev, cur));
    }
  }
  return out;
}

const bboxOf = (pts) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
};
const touchesWorld = (bb) => !(bb[2] < RECT.minX || bb[0] > RECT.maxX || bb[3] < RECT.minY || bb[1] > RECT.maxY);
const flat = (pts) => pts.flatMap(([x, y]) => [r1(x), r1(y)]);
const area = (pts) => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return s / 2; };
function centroid(pts) {
  let A = 0, cx = 0, cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    A += f; cx += (pts[j][0] + pts[i][0]) * f; cy += (pts[j][1] + pts[i][1]) * f;
  }
  if (Math.abs(A) < 1e-6) { const b = bboxOf(pts); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [cx / (3 * A), cy / (3 * A)];
}

// Join open polylines that share endpoints into longer chains / rings.
function stitch(lines, directed = false) {
  const pool = lines.map((l) => l.slice());
  const out = [];
  while (pool.length) {
    let cur = pool.pop();
    let grew = true;
    while (grew && !same(cur[0], cur[cur.length - 1])) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const l = pool[i];
        if (same(cur[cur.length - 1], l[0])) cur = cur.concat(l.slice(1));
        else if (same(l[l.length - 1], cur[0])) cur = l.concat(cur.slice(1));
        else if (!directed && same(cur[cur.length - 1], l[l.length - 1])) cur = cur.concat(l.slice(0, -1).reverse());
        else if (!directed && same(cur[0], l[0])) cur = l.slice(1).reverse().concat(cur);
        else continue;
        pool.splice(i, 1); grew = true; break;
      }
    }
    out.push(cur);
  }
  return out;
}

// Rings of an element (closed way or multipolygon relation) → [{outer:bool, pts}]
function ringsOf(e) {
  if (e.type === 'way' && e.geometry) {
    const pts = geomToPts(e.geometry);
    if (pts.length < 4 || !same(pts[0], pts[pts.length - 1])) return null;
    return [{ outer: true, pts }];
  }
  if (e.type === 'relation' && e.members) {
    const outers = [], inners = [];
    for (const m of e.members) {
      if (m.type !== 'way' || !m.geometry) continue;
      (m.role === 'inner' ? inners : outers).push(geomToPts(m.geometry.filter(Boolean)));
    }
    return [
      ...stitch(outers).map((pts) => ({ outer: true, pts })),
      ...stitch(inners).map((pts) => ({ outer: false, pts })),
    ].filter((r) => r.pts.length >= 3);
  }
  return null;
}

function polyFeature(e, eps = 0.4) {
  const rings = ringsOf(e);
  if (!rings || !rings.length) return null;
  const out = [];
  let bigArea = 0, bigPts = null;
  for (const r of rings) {
    const bb = bboxOf(r.pts);
    if (!touchesWorld(bb)) continue;
    let pts = simplify(r.pts, eps);
    if (same(pts[0], pts[pts.length - 1])) pts = pts.slice(0, -1);
    pts = clipPoly(pts);
    if (pts.length < 3) continue;
    // consistent winding (outer > 0, inner < 0) so the client can merge paths with the nonzero fill rule
    const sa = area(pts);
    if (r.outer ? sa < 0 : sa > 0) pts.reverse();
    const a = Math.abs(sa);
    if (r.outer && a > bigArea) { bigArea = a; bigPts = pts; }
    out.push(flat(pts));
  }
  if (!out.length) return null;
  return { rings: out, area: bigArea, c: bigPts ? centroid(bigPts).map(r1) : null };
}

// ---------- coastline → land polygons ----------
function buildLand() {
  // Work in y-up space so OSM's "land on the left" rule applies directly.
  const up = (p) => [p[0], -p[1]];
  const R = { minX: RECT.minX, maxX: RECT.maxX, minY: -RECT.maxY, maxY: -RECT.minY };
  const inside = (p) => p[0] >= R.minX && p[0] <= R.maxX && p[1] >= R.minY && p[1] <= R.maxY;
  const coast = els.filter((e) => e.type === 'way' && e.tags?.natural === 'coastline').map((e) => geomToPts(e.geometry).map(up));
  const chains = stitch(coast, true);

  // segment/rect boundary intersection (first t in (0,1])
  function hitRect(a, b) {
    let best = null;
    const tryT = (t) => { if (t > 1e-9 && t <= 1 && (best === null || t < best)) { const p = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; if (p[0] >= R.minX - 1e-6 && p[0] <= R.maxX + 1e-6 && p[1] >= R.minY - 1e-6 && p[1] <= R.maxY + 1e-6) best = t; } };
    if (b[0] !== a[0]) { tryT((R.minX - a[0]) / (b[0] - a[0])); tryT((R.maxX - a[0]) / (b[0] - a[0])); }
    if (b[1] !== a[1]) { tryT((R.minY - a[1]) / (b[1] - a[1])); tryT((R.maxY - a[1]) / (b[1] - a[1])); }
    return best === null ? null : [a[0] + best * (b[0] - a[0]), a[1] + best * (b[1] - a[1])];
  }
  const pieces = [], islands = [];
  for (const ch of chains) {
    const closed = same(ch[0], ch[ch.length - 1]);
    if (closed && ch.every(inside)) { islands.push(ch); continue; }
    let cur = inside(ch[0]) ? [ch[0]] : null;
    for (let i = 1; i < ch.length; i++) {
      const a = ch[i - 1], b = ch[i];
      if (cur) {
        if (inside(b)) cur.push(b);
        else { cur.push(hitRect(a, b)); pieces.push(cur); cur = null; }
      } else if (inside(b)) {
        cur = [hitRect(b, a), b]; // entry point: intersect from inside going backwards
      } else {
        // segment may cross the rect without either endpoint inside
        const p1 = hitRect(a, b);
        if (p1) { const p2 = hitRect(b, a); if (p2 && !same(p1, p2)) pieces.push([p1, p2]); }
      }
    }
    if (cur && cur.length > 1) { console.warn('coastline chain ends inside the world; treating end as exit'); pieces.push(cur); }
  }
  // perimeter parameter, CCW starting at bottom-left (y-up)
  const W = R.maxX - R.minX, H = R.maxY - R.minY, P = 2 * (W + H);
  const param = ([x, y]) => {
    const e = 1e-3;
    if (Math.abs(y - R.minY) < e) return x - R.minX;
    if (Math.abs(x - R.maxX) < e) return W + (y - R.minY);
    if (Math.abs(y - R.maxY) < e) return W + H + (R.maxX - x);
    return 2 * W + H + (R.maxY - y);
  };
  const corners = [[W, [R.maxX, R.minY]], [W + H, [R.maxX, R.maxY]], [2 * W + H, [R.minX, R.maxY]], [P, [R.minX, R.minY]]];
  const lands = [];
  if (!pieces.length) lands.push([[R.minX, R.minY], [R.maxX, R.minY], [R.maxX, R.maxY], [R.minX, R.maxY]]);
  const used = new Set();
  for (let s = 0; s < pieces.length; s++) {
    if (used.has(s)) continue;
    const ring = [];
    let k = s;
    for (let guard = 0; guard < 1000; guard++) {
      used.add(k);
      ring.push(...pieces[k]);
      const te = param(pieces[k][pieces[k].length - 1]);
      // next piece start CCW from te
      let bestK = -1, bestD = Infinity;
      for (let j = 0; j < pieces.length; j++) {
        if (used.has(j) && j !== s) continue;
        const d = (param(pieces[j][0]) - te + P) % P;
        if (d < bestD) { bestD = d; bestK = j; }
      }
      for (const [cp, c] of [...corners, ...corners.map(([t, c]) => [t + P, c])]) {
        const d = cp - te;
        if (d > 0 && d < bestD) ring.push(c);
      }
      // corners must be in order: rebuild in order
      if (bestK === s || bestK === -1) break;
      k = bestK;
    }
    lands.push(ring);
  }
  for (const isl of islands) lands.push(isl);
  return lands.map((r) => flat(simplify(r.map(up), 0.5)));
}

// ---------- classify features ----------
const AREA_STYLE = (t) => {
  if (t.natural === 'water' || t.water || t.landuse === 'reservoir' || t.landuse === 'basin' || t.leisure === 'swimming_pool') return t.leisure === 'swimming_pool' ? 'pool' : 'water';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (t.natural === 'scrub' || t.natural === 'shrubbery') return 'scrub';
  if (t.natural === 'wetland') return 'wetland';
  if (t.natural === 'beach' || t.natural === 'sand' || t.natural === 'shingle') return 'sand';
  if (t.natural === 'bare_rock' || t.natural === 'stone' || t.natural === 'scree') return 'rock';
  if (t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'stadium' || t.leisure === 'pitch_area') return 'pitch';
  if (t.leisure === 'garden' || t.landuse === 'flowerbed' || t.landuse === 'allotments' || t.landuse === 'plant_nursery') return 'garden';
  if (t.leisure === 'park' || t.leisure === 'golf_course' || t.landuse === 'recreation_ground') return 'park';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'village_green') return 'grass';
  if (t.landuse === 'farmland' || t.landuse === 'farmyard') return 'farm';
  if (t.landuse === 'residential') return 'residential';
  if (t.landuse === 'construction' || t.landuse === 'brownfield') return 'construction';
  if (t.amenity === 'parking') return 'parking';
  if (t.highway === 'pedestrian' && t.area === 'yes') return 'plaza';
  if (t.leisure === 'playground' || t.leisure === 'sports_centre') return 'grass';
  if (['industrial', 'commercial', 'retail', 'civic', 'religious', 'garages', 'greenhouse_horticulture'].includes(t.landuse)) return 'developed';
  return null;
};
// draw order, back to front
const AREA_ORDER = ['residential', 'developed', 'farm', 'construction', 'park', 'grass', 'wood', 'scrub', 'wetland', 'garden', 'sand', 'rock', 'pitch', 'parking', 'plaza', 'water', 'pool'];

const ROAD_W = {
  primary: 13, primary_link: 8, secondary: 11, secondary_link: 7, tertiary: 9, tertiary_link: 6,
  residential: 7, unclassified: 7, living_street: 6, service: 4.5, pedestrian: 6, track: 3,
  footway: 2.4, path: 2, cycleway: 2.6, steps: 2.4, bridleway: 2,
};
const SKIP_BUILDING = new Set(['roof', 'bridge', 'corridor', 'construction']);

const areas = [], lines = [], buildings = [], cliffs = [], streams = [], trees = [], pois = [];
for (const e of els) {
  const t = e.tags || {};
  if (e.type === 'node') {
    if (!touchesWorld([...proj(e.lat, e.lon), ...proj(e.lat, e.lon)])) continue;
    const [x, y] = proj(e.lat, e.lon);
    if (t.natural === 'tree') trees.push(r1(x), r1(y));
    else if (t.name && (['cafe', 'restaurant', 'fast_food', 'library', 'bus_station'].includes(t.amenity) || t.public_transport === 'station'))
      pois.push({ x: r1(x), y: r1(y), name: t.name, kind: t.amenity || 'transit' });
    continue;
  }
  if (t.building && !t['building:part']) {
    if (SKIP_BUILDING.has(t.building) || t.location === 'underground' || (t.layer && +t.layer < 0)) continue;
    const f = polyFeature(e, 0.25);
    if (!f) continue;
    // height in metres: explicit height > levels > a guess from the building type
    let h = parseFloat(t.height) || (t['building:levels'] ? parseFloat(t['building:levels']) * 3.4 + 1 : 0);
    if (!h) h = { house: 7, detached: 7, terrace: 9, shed: 3, hut: 3, garage: 3, garages: 3, greenhouse: 4, toilets: 3, service: 4, apartments: 16, dormitory: 16, residential: 12, university: 14 }[t.building] || 10;
    buildings.push({
      rings: f.rings, c: f.c, a: Math.round(f.area), h: Math.round(Math.min(h, 60)),
      name: t.name || t['name:en'] || t['addr:housename'] || undefined,
      kind: ['apartments', 'residential', 'dormitory', 'house', 'terrace', 'detached'].includes(t.building) ? 'res' : 'gen',
    });
    continue;
  }
  if (e.type === 'way' && t.highway && ROAD_W[t.highway] && t.area !== 'yes' && t.indoor !== 'yes' && t.level === undefined) {
    const pts = geomToPts(e.geometry);
    if (!touchesWorld(bboxOf(pts))) continue;
    const name = t['name:en'] || t.name;
    lines.push({ k: t.highway, w: ROAD_W[t.highway], p: flat(simplify(pts, 0.4)), ...(name && ROAD_W[t.highway] >= 4.5 ? { name } : {}), ...(t.tunnel === 'yes' ? { tunnel: 1 } : {}), ...(t.bridge === 'yes' ? { bridge: 1 } : {}) });
    continue;
  }
  if (e.type === 'way' && t.natural === 'cliff') { const pts = geomToPts(e.geometry); if (touchesWorld(bboxOf(pts))) cliffs.push(flat(simplify(pts, 0.5))); continue; }
  if (e.type === 'way' && (t.waterway === 'stream' || t.waterway === 'ditch' || t.waterway === 'drain') && t.tunnel !== 'culvert' && t.tunnel !== 'yes') {
    const pts = geomToPts(e.geometry); if (touchesWorld(bboxOf(pts))) streams.push(flat(simplify(pts, 0.5))); continue;
  }
  const k = AREA_STYLE(t);
  if (k) {
    const f = polyFeature(e, 0.5);
    if (!f) continue;
    const name = t['name:en'] || t.name;
    areas.push({ k, rings: f.rings, ...(name ? { name, c: f.c, a: Math.round(f.area) } : {}) });
  }
}
areas.sort((a, b) => AREA_ORDER.indexOf(a.k) - AREA_ORDER.indexOf(b.k));
const LINE_ORDER = ['track', 'path', 'footway', 'cycleway', 'steps', 'bridleway', 'service', 'pedestrian', 'living_street', 'unclassified', 'residential', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary'];
lines.sort((a, b) => LINE_ORDER.indexOf(a.k) - LINE_ORDER.indexOf(b.k));

const land = buildLand();

// Spawn: the Nest (AMS Student Nest) if present, else origin
const nest = buildings.find((b) => /Nest/i.test(b.name || ''));
const spawn = nest ? [r1(nest.c[0]), r1(nest.c[1] + Math.sqrt(nest.a) * 0.75)] : [0, 0];

const out = {
  attribution: '© OpenStreetMap contributors (ODbL)',
  origin: { lat: LAT0, lon: LON0 }, metersPerDeg: { x: MX, y: MY },
  bounds: { minX: r1(minX), minY: r1(minY), maxX: r1(maxX), maxY: r1(maxY) },
  spawn, land, areas, lines, buildings, cliffs, streams, trees, pois,
};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`wrote ${OUT}: ${(fs.statSync(OUT).size / 1e6).toFixed(2)} MB`);
console.log({ land: land.length, areas: areas.length, lines: lines.length, buildings: buildings.length, named: buildings.filter((b) => b.name).length, cliffs: cliffs.length, streams: streams.length, trees: trees.length / 2, pois: pois.length, spawn });
