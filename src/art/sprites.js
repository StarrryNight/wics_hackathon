// Pixel-art sprites, props, the player and building-drawing helpers.
//
// WHERE EACH THING IS USED IN THE GAME (edit the look here; placement lives elsewhere):
//   drawTree / flowerSprite / bushSprite   placed in src/render/scene.js (addTree, scatter) — cached tiles
//   lampSprite / benchSprite               placed along pedestrian malls in src/render/scene.js
//   drawBuilding (walls, windows, door, roof), drawBuildingShadow, roofUnitSprite
//                                          drawn per building in scene.js drawTop / drawGroundUpper
//   drawShore                              live coastline foam, scene.js drawShore (every frame)
//   drawPlayer / playerPose                the player, via src/render/sprites.js drawPlayerSprite;
//                                          looks (palettes) are data in src/art/characters.js
//   ground tiles are in src/art/tiles.js, colours in src/art/palette.js
//
// Scale: PPM = 2 art px per metre (pixel.js). Sprites are prebaked <canvas>es at 1 art px = 1 px.
// A sprite record is { canvas, ax, ay } — (ax, ay) is the pixel that sits on the ground point.
//
// SPRITES (world space: g's transform maps metres → pixels, ideally scale = PPM × integer)
//   treeSprite(kind, size, variant)  kind 'round' | 'pine', size 0..2 (canopy r ≈ 3, 4, 5 m), variant 0..3
//   drawTree(g, x, y, r, seed, kind?) pick + draw a tree for canopy radius r (m) at ground point (x, y);
//                                     kind defaults to a seed-based mix (25 % pines)
//   bushSprite(variant)              variant 0..2 (2 = with pink blossoms)
//   flowerSprite(colourIndex, n)     a little patch of n (1..3) flowers in FLOWERS[colourIndex]
//   lampSprite()                     lamp post (≈ 5 m tall incl. lantern)
//   benchSprite(alongX)              bench seen from the side (path runs east–west) or end-on
//   roofUnitSprite(variant)          rooftop vent/AC box for big flat roofs
//   drawSprite(g, spr, x, y)         blit any sprite with its anchor at world (x, y), snapped to the art grid
//
// PLAYER (screen space)
//   playerSprite(dir, anim, frame, blink)  dir 'down'|'up'|'left'|'right', anim 'idle' (2 frames) |
//                                          'walk' (4 frames); 16×20 px, anchor = feet (8, 19)
//   playerPose(angle, moving, walkT, time, sprint) → { dir, anim, frame, blink } from the game's player state
//   drawPlayer(g, sx, sy, scale, pose)     draw at screen px (sx, sy) = feet, integer `scale`
//
// BUILDINGS (world space, same inputs as the current renderer: footprint rings, lift L in metres,
// roof colour index ci into ROOFS)
//   roofPattern(ctx, ci)                   CanvasPattern of pixel shingles in ROOFS[ci], anchored to world
//   drawRoof(g, rings, L, ci)              shingled roof raised L m north, with dark outline, top-edge
//                                          highlight and an eave/trim band along the south edges
//   drawWalls(g, rings, L, {door})         south-facing walls rasterised column-by-column on the art grid:
//                                          3-tone wall shading by orientation, framed windows per floor,
//                                          plinth, eave shadow and (door=true) a framed door on the widest wall
//   drawBuilding(g, rings, L, ci)          walls + roof (+ door) — the per-building "top layer" part
//   drawBuildingShadow(g, rings, h, sun)   swept drop shadow (opaque fill — wrap in hardLayer for alpha)
//   hardLayer(g, alpha, fn)                run fn(scratch) on a same-size scratch canvas (same transform),
//                                          harden its edges (no anti-aliasing) and composite at `alpha`
//   drawShore(g, path, t)                  pixel shallows + dashed foam along a coastline Path2D (t = seconds)
import { Pix, rng, bayer, PPM, crisp } from './pixel.js';
import { CHARACTERS } from './characters.js';
import { ROOFS, WALLS, WINDOW, TREE, FLOWERS, FLOWER_CENTER, PROPS, PLAYER, SHADOW, OCEAN, shade, outline, mix } from './palette.js';

const SH = SHADOW + '40'; // drop-shadow pixel colour (≈25 % plum)

// compose: drop shadow ellipse (under) + outlined sprite pixels
function bake(p, { shadow, ax, ay }) {
  const c = document.createElement('canvas');
  c.width = p.w; c.height = p.h;
  const g = c.getContext('2d');
  if (shadow) { const s = new Pix(p.w, p.h); s.ellipse(shadow[0], shadow[1], shadow[2], shadow[3], SH); g.drawImage(s.canvas(), 0, 0); }
  g.drawImage(p.canvas(), 0, 0);
  return { canvas: c, ax, ay };
}
const lineBy = (groups) => (hex) => { for (const [set, line] of groups) if (set.has(hex.slice(0, 7))) return line; return outline(hex); };

// ---------------- trees ----------------
const WOOD = { light: shade(PROPS.wood, 0.3), base: PROPS.wood, dark: PROPS.woodDark };
const LEAF = { hi: TREE.light, body: TREE.body, dark: TREE.dark, deep: shade(TREE.dark, -0.4) };
const LEAF_LINE = outline(TREE.dark), WOOD_LINE = outline(PROPS.woodDark);
const leafSet = new Set(Object.values(LEAF)), woodSet = new Set(Object.values(WOOD));
const treeLine = lineBy([[leafSet, LEAF_LINE], [woodSet, WOOD_LINE]]);

function leafTone(L, x, y) {
  const t = L + (bayer(x, y) - 0.5) * 0.32;
  return t > 0.5 ? LEAF.hi : t > 0.02 ? LEAF.body : t > -0.48 ? LEAF.dark : LEAF.deep;
}

function roundTree(R, seed) {
  const r = rng(seed * 7919 + R);
  const trunkH = Math.round(R * 0.45) + 2;
  const W = 2 * R + 6, H = 2 * R + trunkH + 4, cx = W / 2, cy = R + 2, gy = H - 3;
  const p = new Pix(W, H);
  // trunk with a light left edge, dark right edge and little root flares
  const tw = R >= 9 ? 4 : 3, tx = Math.round(cx - tw / 2);
  for (let y = Math.round(cy + R * 0.3); y <= gy; y++)
    for (let i = 0; i < tw; i++) p.set(tx + i, y, i === 0 ? WOOD.light : i === tw - 1 ? WOOD.dark : WOOD.base);
  p.set(tx - 1, gy, WOOD.dark).set(tx + tw, gy, WOOD.dark);
  // canopy: a big back blob, then smaller clusters round the lower rim, drawn back-to-front
  const blobs = [[cx, cy - R * 0.1, R * 0.8]];
  const n = 5 + Math.floor(r() * 2);
  for (let k = 0; k < n; k++) {
    const a = Math.PI * (-0.15 + (1.3 * k) / (n - 1)) + (r() - 0.5) * 0.3; // spread from right, under, to left
    const d = R * (0.42 + r() * 0.12);
    blobs.push([cx + Math.cos(a) * d * 1.05, cy + Math.sin(a) * d * 0.8 - R * 0.05, R * (0.42 + r() * 0.12)]);
  }
  blobs.push([cx - R * 0.25, cy - R * 0.42, R * 0.45]); // top-left crown catches the light
  blobs.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, br] of blobs)
    p.disc(bx, by, br, (x, y, dx, dy) => {
      const local = -(dx * 0.5 + dy * 0.85);
      const glob = -((y - cy) / R) * 0.75 - ((x - cx) / R) * 0.3;
      return leafTone(local * 0.5 + glob * 0.6, x, y);
    });
  // leaf flecks: tiny light ticks scattered on the body tone, dark ticks in the shade
  for (let k = 0; k < R * 2; k++) {
    const x = Math.floor(cx - R + r() * 2 * R), y = Math.floor(cy - R + r() * 2 * R), c = p.get(x, y);
    if (!c) continue;
    const hex = '#' + [c & 255, (c >>> 8) & 255, (c >>> 16) & 255].map((v) => v.toString(16).padStart(2, '0')).join('');
    if (hex === LEAF.body && p.get(x + 1, y)) p.set(x, y, LEAF.hi);
    else if (hex === LEAF.dark && p.get(x + 1, y)) p.set(x, y, LEAF.deep).set(x + 1, y - 1, LEAF.deep);
  }
  p.outline(treeLine);
  return bake(p, { shadow: [cx + 1, gy + 0.5, R * 0.95, R * 0.42], ax: Math.floor(cx), ay: gy });
}

function pineTree(R, seed) {
  const r = rng(seed * 104729 + R);
  const tiers = R >= 9 ? 4 : 3, Ht = Math.round(R * 2.4), trunkH = 3;
  const W = 2 * R + 6, H = Ht + trunkH + 6, cx = W / 2, top = 2, gy = H - 3;
  const p = new Pix(W, H);
  const tw = R >= 9 ? 3 : 2, tx = Math.round(cx - tw / 2);
  for (let y = top + Ht - 2; y <= gy; y++) for (let i = 0; i < tw; i++) p.set(tx + i, y, i === 0 ? WOOD.light : i === tw - 1 ? WOOD.dark : WOOD.base);
  const th = Ht / tiers;
  for (let k = 0; k < tiers; k++) {
    const y0 = top + k * th * 0.8, y1 = top + (k + 1) * th * 0.8 + th * 0.35;
    const hw = R * (0.42 + 0.58 * ((k + 1) / tiers));
    for (let y = Math.floor(y0); y <= Math.floor(y1); y++) {
      const f = (y - y0) / (y1 - y0);
      const w = Math.max(0.6, hw * Math.pow(f, 0.8));
      for (let x = Math.floor(cx - w); x < Math.ceil(cx + w); x++) {
        const dx = (x + 0.5 - cx) / hw;
        const bottom = y === Math.floor(y1);
        if (bottom && (x + k) % 2 && Math.abs(dx) > 0.35) continue; // jagged needle hem
        const L = -dx * 0.75 + (0.35 - f) * 0.9 + (k === 0 ? 0.2 : 0) - (bottom ? 0.5 : 0);
        p.set(x, y, leafTone(L, x, y));
      }
    }
  }
  p.outline(treeLine);
  return bake(p, { shadow: [cx + 1, gy + 0.5, R * 0.8, R * 0.36], ax: Math.floor(cx), ay: gy });
}

const TREE_R = [6, 8, 10];
const treeCache = new Map();
export function treeSprite(kind = 'round', size = 1, variant = 0) {
  const key = `${kind}${size}${variant}`;
  if (!treeCache.has(key)) treeCache.set(key, (kind === 'pine' ? pineTree : roundTree)(TREE_R[size], variant + 1));
  return treeCache.get(key);
}
export function drawTree(g, x, y, r, seed = 0, kind) {
  const h = (Math.imul(seed + 1, 2654435761) >>> 0) / 4294967296;
  kind ||= h < 0.25 ? 'pine' : 'round';
  const size = r < 3.4 ? 0 : r < 4.6 ? 1 : 2;
  drawSprite(g, treeSprite(kind, size, Math.floor(h * 1000) % 4), x, y);
}

// ---------------- bushes, flowers ----------------
const BUSH = { hi: shade(PROPS.bush, 0.45), body: PROPS.bush, dark: shade(PROPS.bush, -0.35) };
export function bushSprite(variant = 0) {
  const key = 'bush' + variant;
  if (treeCache.has(key)) return treeCache.get(key);
  const r = rng(300 + variant), W = 13, H = 10, p = new Pix(W, H);
  const blobs = [[6.5, 4.5, 3.4], [3.8, 6, 2.6], [9.3, 6.1, 2.5]].map(([x, y, s]) => [x + (r() - 0.5), y, s]);
  for (const [bx, by, br] of blobs)
    p.disc(bx, by, br, (x, y, dx, dy) => {
      const t = -(dx * 0.5 + dy * 0.9) * 0.7 - (y - 5) * 0.12 + (bayer(x, y) - 0.5) * 0.35;
      return t > 0.45 ? BUSH.hi : t > -0.25 ? BUSH.body : BUSH.dark;
    });
  if (variant === 2) for (const [x, y] of [[4, 4], [7, 3], [9, 6], [5, 7]]) p.set(x, y, FLOWERS[1]).set(x + 1, y, shade(FLOWERS[1], 0.4));
  p.outline(() => outline(BUSH.dark));
  const s = bake(p, { shadow: [7, 8.6, 6, 1.8], ax: 6, ay: 8 });
  treeCache.set(key, s);
  return s;
}

export function flowerSprite(ci = 0, n = 2) {
  const key = `fl${ci}${n}`;
  if (treeCache.has(key)) return treeCache.get(key);
  const col = FLOWERS[ci], lo = shade(col, -0.25), stem = TREE.dark;
  const W = 11, H = 9, p = new Pix(W, H);
  const spots = [[5, 3], [2, 5], [8, 5]].slice(0, n);
  for (const [x, y] of spots) {
    p.set(x, y + 2, stem).set(x - 1, y + 3, stem).set(x, y + 3, stem).set(x + 1, y + 3, TREE.body); // stem + leaves
    p.set(x, y - 1, col).set(x - 1, y, col).set(x + 1, y, lo).set(x, y + 1, lo).set(x, y, FLOWER_CENTER);
  }
  p.outline((h) => (leafSet.has(h.slice(0, 7)) || h.slice(0, 7) === stem ? LEAF_LINE : outline(lo)));
  const s = bake(p, { ax: 5, ay: 7 });
  treeCache.set(key, s);
  return s;
}

// ---------------- street props ----------------
const METAL = { hi: shade(PROPS.metal, 0.45), base: PROPS.metal, dark: shade(PROPS.metal, -0.35) };
export function lampSprite() {
  if (treeCache.has('lamp')) return treeCache.get('lamp');
  const W = 9, H = 16, p = new Pix(W, H), cx = 4, gy = 14;
  p.rect(cx - 1, gy - 1, 3, 2, METAL.base).set(cx - 1, gy - 1, METAL.hi).set(cx + 1, gy, METAL.dark); // foot
  for (let y = 6; y < gy - 1; y++) { p.set(cx, y, METAL.base); p.set(cx + 1, y, METAL.dark); } // pole
  p.set(cx, 6, METAL.hi);
  // lantern: cap, glowing glass, base
  p.rect(cx - 1, 0, 4, 1, METAL.base).rect(cx - 2, 1, 6, 1, METAL.base).set(cx - 2, 1, METAL.hi);
  p.rect(cx - 2, 2, 6, 3, PROPS.lampLight);
  p.set(cx - 2, 2, '#ffffff').set(cx - 1, 2, '#ffffff').set(cx + 3, 3, PROPS.glow).set(cx + 3, 4, PROPS.glow).set(cx + 2, 4, PROPS.glow);
  p.set(cx, 2, METAL.base).set(cx, 3, METAL.base).set(cx, 4, METAL.base); // glass mullion
  p.rect(cx - 1, 5, 4, 1, METAL.dark);
  p.outline(() => outline(PROPS.metal));
  const s = bake(p, { shadow: [cx + 1.5, gy + 0.5, 3, 1], ax: cx, ay: gy });
  treeCache.set('lamp', s);
  return s;
}

export function benchSprite(alongX = true) {
  const key = 'bench' + alongX;
  if (treeCache.has(key)) return treeCache.get(key);
  const hi = shade(PROPS.wood, 0.35);
  let p, s;
  if (alongX) { // long side faces us: back rail, seat, legs
    p = new Pix(11, 8);
    p.rect(1, 1, 9, 1, hi).rect(1, 2, 9, 1, PROPS.wood); // backrest
    p.set(1, 3, METAL.base).set(9, 3, METAL.base);
    p.rect(1, 4, 9, 1, hi).rect(1, 5, 9, 1, PROPS.woodDark); // seat
    p.set(2, 6, METAL.base).set(8, 6, METAL.base);
    p.outline(() => WOOD_LINE);
    s = bake(p, { shadow: [5.5, 6.6, 5, 1.2], ax: 5, ay: 6 });
  } else { // end-on: seat runs north–south
    p = new Pix(7, 11);
    p.rect(1, 1, 1, 7, PROPS.woodDark); // backrest seen edge-on
    p.rect(2, 1, 3, 7, PROPS.wood);
    for (let y = 1; y < 8; y += 2) p.set(2, y, hi).set(3, y, hi);
    p.set(2, 8, METAL.base).set(4, 8, METAL.base);
    p.outline(() => WOOD_LINE);
    s = bake(p, { shadow: [3.5, 8.8, 3, 1.4], ax: 3, ay: 8 });
  }
  treeCache.set(key, s);
  return s;
}

export function roofUnitSprite(variant = 0) {
  const key = 'ru' + variant;
  if (treeCache.has(key)) return treeCache.get(key);
  const base = WALLS[0], side = WALLS[2], W = variant ? 10 : 8, p = new Pix(W, 8);
  p.rect(1, 1, W - 2, 3, base).rect(1, 4, W - 2, 2, side);
  for (let x = 2; x < W - 2; x += 2) p.set(x, 2, shade(base, -0.15));
  if (variant) { p.disc(W - 4, 2.5, 1.3, shade(side, -0.2)); p.set(W - 4, 2, shade(side, -0.45)); }
  p.outline(() => outline(side));
  const s = bake(p, { shadow: [W / 2 + 1, 6.6, W / 2, 1], ax: Math.floor(W / 2), ay: 6 });
  treeCache.set(key, s);
  return s;
}

export function drawSprite(g, spr, x, y) {
  const m = g.getTransform(), k = m.a / PPM; // device px per art px
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  const sx = Math.round((m.a * x + m.e) / k) * k, sy = Math.round((m.d * y + m.f) / k) * k;
  g.drawImage(spr.canvas, sx - spr.ax * k, sy - spr.ay * k, spr.canvas.width * k, spr.canvas.height * k);
  g.restore();
}

// ---------------- player ----------------
function buildPlayer(dir, anim, frame, blink, PLAYER) {
  const PL = {
    hi: PLAYER.bodyLight, light: mix(PLAYER.bodyLight, PLAYER.body, 0.5), body: PLAYER.body, mid: shade(PLAYER.body, -0.25),
    feet: PLAYER.feet, feetDark: shade(PLAYER.feet, -0.25),
  };
  const plBody = new Set([PL.hi, PL.light, PL.body, PL.mid, PL.feet, PL.feetDark]);
  const plLeaf = new Set([PLAYER.leaf, PLAYER.sprout, shade(PLAYER.leaf, 0.4)]);
  const plLine = lineBy([[plLeaf, outline(PLAYER.sprout)], [plBody, PLAYER.line]]);
  const W = 16, H = 20, p = new Pix(W, H), cx = 8, gy = 19;
  const walk = anim === 'walk';
  const up = walk ? frame % 2 : 0; // body lifts on the passing frames
  const squash = !walk && frame === 1 ? 1 : 0; // idle breathe
  const by = gy - 7 - up + squash * 0.5, rx = 6.4 + squash * 0.5 - up * 0.3, ry = 6 - squash * 0.5 + up * 0.3;
  // feet (behind body bottom)
  const step = walk ? [1, 0, -1, 0][frame] : 0;
  const side = dir === 'left' || dir === 'right';
  const foot = (fx, fy) => { p.rect(fx, fy, 3, 2, PL.feet); p.set(fx, fy + 1, PL.feetDark).set(fx + 1, fy + 1, PL.feetDark); };
  if (side) { foot(cx - 3 + step * 2, gy - 1); foot(cx + 0 - step * 2, gy - 1 - (step ? 0 : 0)); }
  else { foot(cx - 5, gy - 1 - Math.max(0, step)); foot(cx + 2, gy - 1 - Math.max(0, -step)); }
  // body: soft three-tone sphere shading, light from the top-left
  p.ellipse(cx, by, rx, ry, (x, y, dx, dy) => {
    const l = -(dx * 0.55 + dy * 0.8) + (bayer(x, y) - 0.5) * 0.3;
    return l > 0.75 ? PL.hi : l > 0.25 ? PL.light : l > -0.55 ? PL.body : PL.mid;
  });
  // sprout: a stem with two leaves, leaning away from the walking direction
  const lean = dir === 'left' ? 1 : dir === 'right' ? -1 : walk ? [0, 1, 0, -1][frame] % 2 : frame === 1 ? 1 : 0;
  const top = Math.round(by - ry), sx = cx + (dir === 'up' ? 0 : 0);
  p.set(sx, top - 1, PLAYER.sprout).set(sx + (lean > 0 ? 1 : 0), top - 2, PLAYER.sprout);
  const lx = sx + (lean > 0 ? 1 : 0), ly = top - 3;
  p.set(lx - 1, ly, PLAYER.leaf).set(lx - 2, ly, PLAYER.leaf).set(lx - 2, ly - 1, shade(PLAYER.leaf, 0.4));
  p.set(lx + 1, ly, PLAYER.leaf).set(lx + 2, ly, PLAYER.leaf).set(lx + 2, ly - 1, shade(PLAYER.leaf, 0.4)).set(lx, ly, PLAYER.sprout);
  // face
  const ey = Math.round(by) - 1;
  const face = (ox, eyes, blushes, mouth) => {
    for (const ex of eyes) {
      if (blink) p.set(cx + ox + ex, ey + 1, PLAYER.eye);
      else { p.set(cx + ox + ex, ey, PLAYER.eye).set(cx + ox + ex, ey + 1, PLAYER.eye); }
    }
    for (const bx of blushes) p.set(cx + ox + bx, ey + 2, PLAYER.blush).set(cx + ox + bx + 1, ey + 2, PLAYER.blush);
    for (const mx of mouth) p.set(cx + ox + mx, ey + 2, PLAYER.eye);
  };
  if (dir === 'down') face(0, [-3, 2], [-5, 3], [-1, 0]);
  else if (dir === 'left') face(-2, [-2, 2], [-3], [0]);
  else if (dir === 'right') face(2, [-3, 1], [1], [-1]);
  else { p.set(cx - 2, by - 3, PL.hi).set(cx - 3, by - 2, PL.hi); } // back of the head: just a shine
  p.outline(plLine);
  // keep the sprout's stem from merging into the outline
  return bake(p, { shadow: [cx, gy + 0.3, 5.5 - up * 0.8, 1.6], ax: cx, ay: gy });
}

const DIRS = ['down', 'up', 'left', 'right'];
const playerCache = new Map();
// look: a character entry from src/art/characters.js (defaults to the first one)
export function playerSprite(dir = 'down', anim = 'idle', frame = 0, blink = false, look = CHARACTERS[0]) {
  const key = `${look.id}|${dir}${anim}${frame}${blink}`;
  if (!playerCache.has(key)) playerCache.set(key, buildPlayer(dir, anim, frame, blink, { ...PLAYER, ...look.palette }));
  return playerCache.get(key);
}
export const clearPlayerSprites = () => playerCache.clear(); // re-bake after a look changes
export function playerPose(angle, moving, walkT, time, sprint = false) {
  const fx = Math.cos(angle), fy = Math.sin(angle);
  const dir = Math.abs(fx) > Math.abs(fy) * 1.05 ? (fx > 0 ? 'right' : 'left') : fy < 0 ? 'up' : 'down';
  if (moving) return { dir, anim: 'walk', frame: Math.floor(walkT * (sprint ? 12 : 8)) % 4, blink: false };
  return { dir, anim: 'idle', frame: Math.floor(time * 1.6) % 2, blink: time % 3.7 < 0.14 };
}
export function drawPlayer(g, sx, sy, scale, pose, look) {
  const s = playerSprite(pose.dir, pose.anim, pose.frame, pose.blink, look);
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(s.canvas, Math.round(sx - s.ax * scale), Math.round(sy - s.ay * scale), s.canvas.width * scale, s.canvas.height * scale);
  g.restore();
}
export { DIRS as PLAYER_DIRS };

// ---------------- buildings ----------------
const roofTiles = new Map();
function roofTile(ci) {
  if (roofTiles.has(ci)) return roofTiles.get(ci);
  const [roof, rim] = ROOFS[ci], r = rng(500 + ci);
  const hi = shade(roof, 0.4), lo = rim, seam = shade(rim, -0.15), W = 16, H = 12, p = new Pix(W, H, { wrap: true });
  for (let row = 0; row < H / 3; row++) {
    const y = row * 3, off = row % 2 ? 2 : 0;
    for (let x = 0; x < W; x++) {
      const v = (r() - 0.5) * 0.12; // tiny tile-to-tile variation
      const c = v > 0.05 ? shade(roof, 0.12) : roof;
      p.set(x, y, hi); p.set(x, y + 1, c); p.set(x, y + 2, lo);
    }
    for (let x = off; x < W; x += 4) { p.set(x, y + 1, seam); p.set(x, y + 2, seam); p.set(x + 1, y, hi); }
  }
  roofTiles.set(ci, p.canvas());
  return roofTiles.get(ci);
}
export function roofPattern(ctx, ci) {
  const pat = ctx.createPattern(roofTile(ci), 'repeat');
  pat.setTransform(new DOMMatrix().scale(1 / PPM));
  return pat;
}

const ringPath = (rings, dx = 0, dy = 0) => {
  const p = new Path2D();
  for (const r of rings) { p.moveTo(r[0] + dx, r[1] + dy); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] + dx, r[i + 1] + dy); p.closePath(); }
  return p;
};

const patCache = new WeakMap();
export function drawRoof(g, rings, L, ci) {
  const [roof, rim] = ROOFS[ci], px = 1 / PPM;
  let pats = patCache.get(g);
  if (!pats) patCache.set(g, (pats = []));
  pats[ci] ||= roofPattern(g, ci);
  const path = ringPath(rings, 0, -L);
  g.save();
  g.fillStyle = pats[ci]; g.fill(path);
  g.clip(path);
  g.lineJoin = 'miter';
  g.lineWidth = 2 * px;
  // eave / trim: a band in the rim colour just inside the south edges, then a lit fascia line
  g.strokeStyle = shade(rim, -0.2); g.stroke(ringPath(rings, 0, -L - 2 * px));
  g.strokeStyle = rim; g.stroke(ringPath(rings, 0, -L - 1 * px));
  // ridge highlight just inside the north edges
  g.strokeStyle = shade(roof, 0.55); g.stroke(ringPath(rings, 0, -L + 1 * px));
  // the chunky outline (inner pixel only, so roofs keep their exact footprint)
  g.strokeStyle = outline(rim); g.stroke(path);
  g.restore();
}

const WIN = { pane: WINDOW, glass: shade(WINDOW, 0.45), glint: '#ffffff', deep: shade(WINDOW, -0.25) };
const DOOR = { base: PROPS.wood, hi: shade(PROPS.wood, 0.3), dark: PROPS.woodDark, knob: PROPS.laneYellow };

export function drawWalls(g, rings, L, { door = true } = {}) {
  const m = g.getTransform(), k = m.a / PPM; // device px per art px
  const toX = (x) => (m.a * x + m.e) / k, toY = (y) => (m.d * y + m.f) / k;
  const Lp = Math.max(2, Math.round(L * PPM));
  const frameC = WALLS.map((w) => shade(w, -0.42));
  const orient = Math.sign(signedArea(rings[0])) || 1;
  // collect visible (south-facing) edges in art-pixel space
  const edges = [];
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * j], by = r[2 * j + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.05) continue;
      const nx = (orient * (by - ay)) / len, ny = (orient * -(bx - ax)) / len;
      if (ny <= 0.02) continue;
      const shadeI = nx < -0.45 ? 0 : nx > 0.45 ? 2 : ny > 0.8 ? 0 : 1;
      let A = [toX(ax), toY(ay)], B = [toX(bx), toY(by)];
      if (A[0] > B[0]) [A, B] = [B, A];
      edges.push({ A, B, shadeI, w: B[0] - A[0] });
    }
  }
  const doorEdge = door && Lp >= 8 ? edges.reduce((a, e) => (e.shadeI !== 2 && e.w > (a?.w || 6) ? e : a), null) : null;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  const put = (X, Y, h, c) => { g.fillStyle = c; g.fillRect(X * k, Y * k, k, h * k); };
  for (const e of edges) {
    const { A, B, shadeI } = e;
    const wall = WALLS[shadeI], plinth = shade(wall, -0.3), eave = shade(wall, -0.4), corner = outline(wall);
    const X0 = Math.round(A[0]), X1 = Math.round(B[0]);
    const slope = (B[1] - A[1]) / Math.max(1e-6, B[0] - A[0]);
    const windows = Math.abs(slope) < 0.9 && X1 - X0 >= 7 && Lp >= 6;
    const floors = Math.floor((Lp - 1) / 5);
    const nCols = Math.floor((X1 - X0 - 2) / 6), pad = Math.floor((X1 - X0 - nCols * 6 + 1) / 2);
    const dc = doorEdge === e ? X0 + Math.floor((X1 - X0) / 2) : -99;
    for (let X = X0; X < X1; X++) {
      const t0 = (X - A[0]) / (B[0] - A[0]), t1 = (X + 1 - A[0]) / (B[0] - A[0]);
      const y0 = A[1] + Math.max(0, Math.min(1, t0)) * (B[1] - A[1]), y1 = A[1] + Math.max(0, Math.min(1, t1)) * (B[1] - A[1]);
      const yb = Math.round((y0 + y1) / 2), ybMax = Math.round(Math.max(y0, y1)), yTop = Math.round(Math.min(y0, y1)) - Lp;
      // body of the column, then plinth and eave shadow
      put(X, yTop, ybMax - yTop, X1 - X0 >= 4 && (X === X0 || X === X1 - 1) ? corner : wall); // outline only real corners, not stair-steps
      put(X, ybMax - 1, 1, plinth);
      put(X, yTop, 1, eave);
      if (!windows) continue;
      const u = X - X0 - pad, cu = ((u % 6) + 6) % 6, col = Math.floor(u / 6);
      // door: 3 px wide, 5 tall, framed, replaces windows in its column band
      if (Math.abs(X - dc) <= 2) {
        const d = X - dc;
        if (Math.abs(d) === 2) put(X, yb - 7, 6, frameC[shadeI]);
        else {
          put(X, yb - 7, 1, frameC[shadeI]);
          put(X, yb - 6, 5, d === -1 ? DOOR.hi : DOOR.base);
          if (d === 1) put(X, yb - 4, 1, DOOR.knob);
          if (d === 0) put(X, yb - 6, 1, DOOR.dark);
          put(X, yb - 1, 1, DOOR.dark);
        }
        continue;
      }
      if (u < 0 || col >= nCols || cu === 5) continue;
      for (let f = 0; f < floors; f++) {
        const v0 = 1 + f * 5; // sill row height above ground
        if (dc > -99 && f === 0 && Math.abs(X - dc) <= 4) continue;
        const Y = (v) => yb - 1 - v;
        if (cu === 0 || cu === 4) { put(X, Y(v0 + 3), 4, frameC[shadeI]); continue; } // frame sides
        put(X, Y(v0), 1, WALLS[0]); // light sill
        put(X, Y(v0 + 1), 1, cu === 1 ? WIN.deep : WIN.pane);
        put(X, Y(v0 + 2), 1, cu === 1 ? WIN.glint : WIN.glass);
        put(X, Y(v0 + 3), 1, frameC[shadeI]); // lintel
      }
    }
  }
  g.restore();
}

function signedArea(r) { let s = 0; const n = r.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) s += r[2 * j] * r[2 * i + 1] - r[2 * i] * r[2 * j + 1]; return s / 2; }

export function drawBuilding(g, rings, L, ci, opts) {
  drawWalls(g, rings, L, opts);
  drawRoof(g, rings, L, ci);
}

export function drawBuildingShadow(g, rings, h, sun = [0.32, 0.2]) {
  const p = new Path2D();
  const r = rings[0];
  for (let k = 0; k <= 5; k++) {
    const dx = (h * sun[0] * k) / 5, dy = (h * sun[1] * k) / 5;
    p.moveTo(r[0] + dx, r[1] + dy);
    for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] + dx, r[i + 1] + dy);
    p.closePath();
  }
  g.fillStyle = SHADOW; g.fill(p, 'nonzero');
}

let scratch = null;
export function hardLayer(g, alpha, fn) {
  const { width, height } = g.canvas;
  scratch ||= document.createElement('canvas');
  if (scratch.width !== width || scratch.height !== height) { scratch.width = width; scratch.height = height; }
  const s = scratch.getContext('2d', { willReadFrequently: true });
  s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, width, height);
  s.save();
  s.setTransform(g.getTransform());
  fn(s);
  s.restore(); // fn may clip / change state; never let it leak into the next layer
  crisp(s);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.imageSmoothingEnabled = false; g.drawImage(scratch, 0, 0); g.restore();
}

export function drawShore(g, path, t = 0) {
  const px = 1 / PPM;
  g.save();
  g.lineJoin = 'miter'; g.lineCap = 'butt';
  g.strokeStyle = mix(OCEAN, '#ffffff', 0.3); g.lineWidth = 6 * px; g.stroke(path); // shallows
  g.strokeStyle = mix(OCEAN, '#ffffff', 0.55); g.lineWidth = 3 * px; g.stroke(path);
  g.setLineDash([3 * px, 2 * px, 1 * px, 2 * px]); g.lineDashOffset = -Math.floor(t * 3) * px; // creeping foam
  g.strokeStyle = '#ffffff'; g.lineWidth = 2 * px; g.stroke(path);
  g.restore();
}
