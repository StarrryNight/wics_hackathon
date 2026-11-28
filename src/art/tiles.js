// Pixel-art ground tiles — hand-shaded, seamlessly tiling, in the game's existing pastel colours.
//
// Scale: authored at PPM = 2 art px per metre (see pixel.js). A 32 px tile covers 16 m of ground.
//
// API
//   TILE_NAMES                     ['grass','lawn','meadow','forest','paving','plaza','asphalt','dirt',
//                                   'sand','pond','pitch','farm','rock'] — same keys as textures.js
//   tileCanvas(name, frame = 0)    → the raw tile <canvas> (1 px = 1 art pixel), cached.
//                                   'pond' has WATER_FRAMES animation frames (ripples drift).
//   makeTiles(ctx, frame = 0)      → { name: CanvasPattern } in WORLD METRES, a drop-in replacement for
//                                   makeTextures(ctx). Draw with a transform of scale PPM (or any
//                                   multiple) and the pattern's pixels land exactly on the art grid.
//                                   Patterns are anchored at world (0,0), so cached tiles stay seamless.
//   WATER_FRAMES                   number of pond animation frames
import { Pix, rng, bayer, PPM } from './pixel.js';
import { GROUND, FLOWERS, FLOWER_CENTER, shade, mix } from './palette.js';

export const TILE_NAMES = ['grass', 'lawn', 'meadow', 'forest', 'paving', 'plaza', 'asphalt', 'dirt', 'sand', 'pond', 'pitch', 'farm', 'rock'];
export const WATER_FRAMES = 4;

// periodic value noise on a size×size torus, cell = lattice spacing (must divide size)
function noise(size, cell, r) {
  const n = size / cell, g = Array.from({ length: n * n }, r);
  const at = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell, fy = y / cell, i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), v = s(fy - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

// scatter n points with a minimum spacing (wrapping), for tufts/pebbles that shouldn't clump
function poisson(size, n, minD, r) {
  const pts = [];
  for (let tries = 0; pts.length < n && tries < n * 40; tries++) {
    const x = Math.floor(r() * size), y = Math.floor(r() * size);
    const ok = pts.every(([px, py]) => { const dx = Math.min(Math.abs(px - x), size - Math.abs(px - x)), dy = Math.min(Math.abs(py - y), size - Math.abs(py - y)); return dx * dx + dy * dy >= minD * minD; });
    if (ok) pts.push([x, y]);
  }
  return pts;
}

// ---------- grass family ----------
function grass([base, dark, light], { size = 32, tufts = 10, flowers = 0, seed = 1, clumps = 0 } = {}) {
  const r = rng(seed), p = new Pix(size, size, { wrap: true });
  const mid = mix(base, dark, 0.5), hi = mix(base, light, 0.6);
  const nA = noise(size, 16, r), nB = noise(size, 8, r);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = nA(x, y) * 0.65 + nB(x, y) * 0.35 + (bayer(x, y) - 0.5) * 0.22;
      p.set(x, y, t < 0.36 ? mid : t > 0.66 ? hi : base);
    }
  // darker clumps (forest floor)
  for (let k = 0; k < clumps; k++) {
    const cx = r() * size, cy = r() * size, rad = 1.5 + r() * 1.5;
    p.ellipse(cx, cy, rad + 0.8, rad, (x, y, dx, dy) => (dy < -0.3 && bayer(x, y) < 0.5 ? mid : dark));
  }
  // grass tufts: a little "v" of dark blades with a sunlit tip
  for (const [x, y] of poisson(size, tufts, 5, r)) {
    if (r() < 0.55) { // small tuft
      p.set(x - 1, y - 1, dark).set(x + 1, y - 1, dark).set(x, y, dark).set(x, y - 1, mid);
      p.set(x - 1, y - 2, light);
    } else { // big tuft
      p.set(x - 2, y - 1, dark).set(x, y - 2, dark).set(x + 2, y - 1, dark);
      p.set(x - 1, y, dark).set(x, y, dark).set(x + 1, y, dark).set(x, y - 1, dark);
      p.set(x, y - 3, light).set(x - 2, y - 2, light);
    }
  }
  // tiny flowers: a coloured pixel with a sunny centre-pixel neighbour and a shadow underneath
  for (const [x, y] of poisson(size, flowers, 6, r)) {
    const c = FLOWERS[Math.floor(r() * FLOWERS.length)];
    p.set(x, y, c).set(x + 1, y, r() < 0.5 ? FLOWER_CENTER : c).set(x, y + 1, dark).set(x + 1, y + 1, mid);
  }
  return p;
}

// ---------- stone paths ----------
function paving(seed = 21) {
  const [mortarBase, ...stones] = GROUND.paving;
  const S = 16, r = rng(seed), p = new Pix(S, S, { wrap: true });
  const mortar = shade(mortarBase, -0.22);
  p.rect(0, 0, S, S, mortar);
  for (let row = 0; row < S / 4; row++) {
    const y = row * 4;
    let x = row % 2 ? 2 : 0; const end = x + S;
    while (x < end) {
      let w = 3 + Math.floor(r() * 3);
      if (end - (x + w) < 3) w = end - x; // last stone of the row closes the loop
      const c = stones[Math.floor(r() * stones.length)];
      const hi = shade(c, 0.5), lo = shade(c, -0.18);
      for (let i = 0; i < w - 1; i++) {
        p.set(x + i, y, i === 0 ? c : hi);
        p.set(x + i, y + 1, c);
        p.set(x + i, y + 2, i === w - 2 ? lo : c);
      }
      p.set(x, y + 1, i0(hi, c, r)); p.set(x + w - 2, y + 2, lo);
      if (r() < 0.25) p.set(x + 1 + Math.floor(r() * Math.max(1, w - 3)), y + 1, lo); // pit / crack
      x += w;
    }
  }
  return p;
}
const i0 = (a, b, r) => (r() < 0.5 ? a : b);

function plaza(seed = 22) {
  const [mortarBase, c1, c2] = GROUND.plaza;
  const S = 16, r = rng(seed), p = new Pix(S, S, { wrap: true });
  p.rect(0, 0, S, S, shade(mortarBase, -0.07));
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const c = (i + j) % 2 ? c1 : c2, hi = shade(c, 0.55), lo = shade(c, -0.16), x0 = i * 8, y0 = j * 8;
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 7; x++) p.set(x0 + x, y0 + y, y === 0 || x === 0 ? hi : y === 6 || x === 6 ? lo : c);
      p.set(x0, y0 + 6, c).set(x0 + 6, y0, c);
      if (r() < 0.6) p.set(x0 + 2 + Math.floor(r() * 3), y0 + 2 + Math.floor(r() * 3), lo);
    }
  return p;
}

// ---------- rough ground ----------
function speckled(cols, { size = 16, seed = 1, density = 0.14, pebbles = 0, ripples = 0 } = {}) {
  const [base, dark, light, mid] = cols;
  const r = rng(seed), p = new Pix(size, size, { wrap: true }), n = noise(size, 8, r);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = n(x, y) + (bayer(x, y) - 0.5) * 0.3;
      let c = t < 0.3 ? mid : base;
      const q = r();
      if (q < density / 2) c = dark; else if (q < density) c = light;
      p.set(x, y, c);
    }
  for (const [x, y] of poisson(size, pebbles, 4, r)) p.set(x, y, light).set(x + 1, y, mid).set(x, y + 1, dark).set(x + 1, y + 1, dark);
  for (const [x, y] of poisson(size, ripples, 5, r)) p.set(x - 1, y, light).set(x, y - 1, light).set(x + 1, y - 1, light).set(x + 2, y, light).set(x, y, dark).set(x + 1, y, dark);
  return p;
}

function rock(seed = 91) {
  const [base, dark, light, mid] = GROUND.rock;
  const S = 24, r = rng(seed), p = speckled([base, mid, light, mid], { size: S, seed, density: 0.08 });
  const line = shade(dark, -0.4);
  const stones = new Pix(S, S, { wrap: true });
  const spots = [[4, 5], [15, 3], [10, 13], [20, 16], [3, 19]];
  for (const [x, y] of spots) {
    const rx = 1.8 + r() * 1.2, ry = rx * (0.65 + r() * 0.2), cx = x + 0.5, cy = y + 0.5;
    stones.ellipse(cx, cy, rx, ry, (px, py, dx, dy) => {
      const l = -dx * 0.55 - dy * 0.9 + (bayer(px, py) - 0.5) * 0.4;
      return l > 0.3 ? shade(light, 0.45) : l < -0.4 ? dark : light;
    });
  }
  // outline the boulders (darker below), then stamp them onto the gravel
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = stones.get(x, y);
    if (v) { p.d[y * S + x] = v; continue; }
    if (stones.get(x, y - 1) || stones.get(x - 1, y) || stones.get(x + 1, y) || stones.get(x, y + 1)) p.set(x, y, line);
  }
  return p;
}

// ---------- water ----------
function pond(frame = 0, seed = 61) {
  const [base, deep] = GROUND.pond;
  const S = 32, r = rng(seed), p = new Pix(S, S, { wrap: true }), n = noise(S, 16, r);
  const deeper = shade(deep, -0.15), foam = mix(base, '#ffffff', 0.7), sheen = mix(base, '#ffffff', 0.35);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const t = n(x, y) + (bayer(x, y) - 0.5) * 0.25;
    p.set(x, y, t < 0.3 ? deeper : t < 0.5 ? deep : base);
  }
  // ripples drift sideways and pulse in length over the frames
  const rip = poisson(S, 7, 8, r).map(([x, y]) => [x, y, r() < 0.5 ? 1 : -1, r() * WATER_FRAMES]);
  for (const [x, y, dir, ph] of rip) {
    const f = (frame + ph) % WATER_FRAMES, ox = x + dir * Math.floor(f / 2), len = f === 1 || f === 2 ? 4 : 3;
    for (let i = 0; i < len; i++) p.set(ox + i, y, i === 0 || i === len - 1 ? sheen : foam);
    for (let i = 1; i < len - 1; i++) p.set(ox + i, y + 1, deeper);
  }
  for (const [x, y] of poisson(S, 3, 9, r)) if ((frame + x) % WATER_FRAMES < 2) p.set(x, y, '#ffffff');
  return p;
}

function pitch(seed = 71) {
  const [a, b, line] = GROUND.pitch;
  const S = 32, r = rng(seed), p = new Pix(S, S, { wrap: true });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const c = x < 16 ? a : b;
    p.set(x, y, r() < 0.07 ? shade(c, -0.18) : r() < 0.05 ? shade(c, 0.3) : c);
  }
  return p;
}

function farm(seed = 81) {
  const [base, row] = GROUND.farm;
  const S = 16, r = rng(seed), p = new Pix(S, S, { wrap: true });
  const soil = shade(row, -0.25), leaf = shade(row, -0.45), leafHi = shade(base, 0.45);
  p.rect(0, 0, S, S, base);
  for (let y = 0; y < S; y += 4) {
    for (let x = 0; x < S; x++) { p.set(x, y + 2, row); p.set(x, y + 3, (x + y / 4) % 2 ? soil : row); }
    for (let x = (y / 4) % 2; x < S; x += 3) { p.set(x, y + 1, leaf); p.set(x, y, r() < 0.7 ? leafHi : leaf); }
  }
  return p;
}

// ---------- registry ----------
const MAKERS = {
  grass: () => grass(GROUND.grass, { tufts: 11, flowers: 2, seed: 11 }),
  lawn: () => grass(GROUND.lawn, { tufts: 7, flowers: 0, seed: 12 }),
  meadow: () => grass(GROUND.meadow, { tufts: 12, flowers: 5, seed: 13 }),
  forest: () => grass(GROUND.forest, { tufts: 14, flowers: 0, clumps: 3, seed: 14 }),
  paving: () => paving(),
  plaza: () => plaza(),
  asphalt: () => speckled(GROUND.asphalt, { seed: 31, density: 0.16 }),
  dirt: () => speckled(GROUND.dirt, { seed: 41, density: 0.08, pebbles: 3 }),
  sand: () => speckled(GROUND.sand, { seed: 51, density: 0.06, ripples: 3 }),
  pond: (f) => pond(f),
  pitch: () => pitch(),
  farm: () => farm(),
  rock: () => rock(),
};

const canvases = new Map();
export function tileCanvas(name, frame = 0) {
  const key = name === 'pond' ? `pond${frame % WATER_FRAMES}` : name;
  if (!canvases.has(key)) canvases.set(key, MAKERS[name](frame % WATER_FRAMES).canvas());
  return canvases.get(key);
}

export function makeTiles(ctx, frame = 0) {
  const out = {};
  for (const name of TILE_NAMES) {
    const pat = ctx.createPattern(tileCanvas(name, frame), 'repeat');
    pat.setTransform(new DOMMatrix().scale(1 / PPM));
    out[name] = pat;
  }
  return out;
}
