// Scene illustration: HACKATHON · ICICS. Protagonist throws both arms up as the demo finally loads;
// a teammate wakes with cheek still on the table; other teams recede in rows of desks.
// Contract: see src/scenes/README-scenes.md

const W = 320, H = 180;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// outlined, corner-notched block
const OR = (g, x, y, w, h, c, o) => { R(g, x - 1, y, w + 2, h, o); R(g, x, y - 1, w, h + 2, o); R(g, x, y, w, h, c); };
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
// dithered radial glow
function glow(g, cx, cy, rx, ry, col, k = 1) {
  g.fillStyle = col;
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (d < 1 && (1 - d) * k * 1.6 > bayer(x, y)) g.fillRect(x, y, 1, 1);
  }
}
function tree(g, x, base, hgt, c) { for (let r = 0; r < hgt; r++) { const w = 1 + 2 * (r >> 1); R(g, x - (w >> 1), base - hgt + r, w, 1, c); } R(g, x, base, 1, 2, c); }

const CX = 160, TOP = 52;          // hero head centre / top
const TABLE_Y = 94;
const WIN = [10, 88, 166, 244];

// monitors of other teams (static layout shared by static + animated passes)
const MONS = [];
const ROWS = [
  { s: 1, y: 52, xs: [18, 62, 108, 134, 190, 214, 258, 300] },
  { s: 2, y: 70, xs: [30, 96, 224, 292] },
  { s: 3, y: 90, xs: [12, 292] },
];
const MCOLS = ['#4fe3ff', '#ff6fb5', '#8dff9a', '#ffc65a', '#4fe3ff', '#b69cff'];
const HAIRS = ['#0c0a18', '#3a2438', '#5a3a2a', '#1a2038', '#6a3a4a', '#2a1a2a'];
const HOODS = ['#7a2f5a', '#2f5a7a', '#5a3f8a', '#8a5a2f', '#2f6a5a', '#7a3a3a'];

function desk(g, cx, deskY, s, i) {
  const mw = 5 * s + 2, mh = 4 * s + 1, dw = 12 * s + 6, dh = 2 * s + 1;
  const mx = cx - (mw >> 1), my = deskY - mh;
  const col = MCOLS[i % MCOLS.length];
  glow(g, cx, deskY + 2, dw, 4 * s, '#2f2a66', 0.8);
  OR(g, cx - (dw >> 1), deskY, dw, dh, '#3a3070', '#120f28');
  R(g, cx - (dw >> 1), deskY, dw, 1, '#5a4f9a');
  OR(g, mx, my, mw, mh, '#08142a', '#120f28');
  R(g, mx + 1, my + 1, mw - 2, mh - 2, col);
  for (let k = 0; k < s * 2; k++) { const lw = 2 + ((k * 5 + i * 3) % (mw - 4)); R(g, mx + 1, my + 2 + k * 2, Math.min(lw, mw - 2), 1, '#0b1a33'); }
  R(g, cx - 1, deskY - 1, 3, 1, '#120f28');
  MONS.push({ x: mx + 1, y: my + 1, w: mw - 2, h: mh - 2, col });
  // person from behind
  if ((i + s) % 4 !== 3) {
    const hs = 3 * s + 1, hx = cx - (hs >> 1) + ((i % 3) - 1), hy = my + mh - (hs >> 1) + s;
    const hood = HOODS[i % HOODS.length];
    OR(g, cx - 3 * s - 1, hy + hs, 6 * s + 2, 3 * s, hood, '#0c0a18');
    OR(g, hx, hy, hs, hs, HAIRS[(i * 2) % HAIRS.length], '#0c0a18');
    R(g, hx + 1, hy + 1, 1, 1, '#4a3a6a');
    R(g, hx, hy + hs - 1, hs, 1, '#0c0a18');
    if (i % 3 === 0) R(g, hx - 1, hy + (hs >> 1), 1, 2, '#ff6fb5'), R(g, hx + hs, hy + (hs >> 1), 1, 2, '#ff6fb5'); // headphones
  } else { // empty desk: cans + sleeping-bag roll
    R(g, cx - 4 * s, deskY - 2 * s, 2 * s, 2 * s, '#ff5fa0'); R(g, cx + 3 * s, deskY - s - 1, 2 * s, s + 1, '#9be15a');
  }
}

function drawBack(g) {
  MONS.length = 0;
  R(g, 0, 0, W, H, '#120f28');
  // wall: indigo-lit cream stone
  R(g, 0, 0, W, 40, '#37315f');
  for (let r = 0; r < 7; r++) {
    R(g, 0, r * 6 + 5, W, 1, '#2a2552');
    for (let x = (r % 2) * 12; x < W; x += 24) R(g, x, r * 6, 1, 6, '#2a2552');
  }
  for (let i = 0; i < 90; i++) R(g, (i * 37) % W, (i * 13) % 36, 2, 1, '#41396d');
  // windows
  for (const wx of WIN) {
    const ww = 62, wy = 4, wh = 25;
    R(g, wx - 2, wy - 2, ww + 4, wh + 4, '#a79bb5'); R(g, wx - 2, wy - 2, ww + 4, 1, '#d9cdb0');
    const bands = [['#1c1a45', 0, 9], ['#2c2358', 9, 4], ['#4a2b6a', 13, 4], ['#8a3a7c', 16, 3], ['#e0607f', 19, 2], ['#ff9fb4', 21, 3], ['#ffd6b0', 24, 1]];
    for (const [c, a, b] of bands) R(g, wx, wy + a, ww, b, c);
    for (let x = 2; x < ww; x += 9 + ((x * 3) % 5)) tree(g, wx + x, wy + 25, 3 + ((x * 7) % 5), '#0e1230');
    R(g, wx, wy + 24, ww, 1, '#ffd6b0'); R(g, wx, wy + 25, ww, 1, '#0a0e26');
    for (let k = 0; k < 8; k++) R(g, wx + ((k * 29 + wx) % 60), wy + (k * 5) % 9, 1, 1, '#c9d6ff'); // last stars
    R(g, wx + 30, wy, 2, wh, '#a79bb5'); R(g, wx, wy + 11, ww, 2, '#a79bb5');
    R(g, wx + 3, wy + 2, 1, 5, '#6b6a9a'); R(g, wx + 4, wy + 1, 1, 2, '#6b6a9a');
  }
  // navy wainscot + cream trim
  R(g, 0, 31, W, 9, '#1d2860'); R(g, 0, 30, W, 1, '#d9cdb0'); R(g, 0, 40, W, 1, '#0c0a1e');
  for (let x = 0; x < W; x += 20) R(g, x, 33, 1, 7, '#16204c');
  // club bunting
  const cols = ['#ff5fa0', '#ffc65a', '#5ee6ff', '#9be15a', '#b69cff', '#ff8a4a'];
  for (let x = 0; x < W; x += 9) {
    const sag = Math.round(Math.sin(x / W * Math.PI * 4) * 1.5) + 31;
    R(g, x, sag, 10, 1, '#d9cdb0');
    const c = cols[(x / 9) % 6 | 0];
    R(g, x + 1, sag + 1, 6, 1, c); R(g, x + 2, sag + 2, 4, 1, c); R(g, x + 3, sag + 3, 2, 1, c); R(g, x + 3, sag + 4, 1, 1, c);
  }
  // floor
  R(g, 0, 41, W, H - 41, '#1a1638');
  for (let y = 41, d = 6; y < H; y += d, d += 2) { R(g, 0, y, W, 1, '#221d46'); }
  // central pool of laptop light on floor/wall behind hero
  glow(g, CX, 64, 90, 52, '#2f2a68', 1);
  glow(g, CX, 70, 60, 36, '#44408a', 0.9);
  glow(g, CX, 76, 34, 24, '#5a58a8', 0.8);
  // rows of desks, back to front
  let n = 0;
  for (const row of ROWS) for (const x of row.xs) desk(g, x, row.y, row.s, n++);
  // aisle chairs / cable runs
  R(g, 0, 96, 14, 2, '#0c0a1e');
  // pink dawn spill on floor from windows (dither)
  for (let x = 0; x < W; x++) for (let y = 41; y < 49; y++) if ((1 - (y - 41) / 8) * 0.35 > bayer(x, y)) R(g, x, y, 1, 1, '#7a3a78');
}

function drawFront(g) {
  // table
  const tx = 12, tw = 296;
  R(g, tx, TABLE_Y, tw, 32, '#4d3b63');
  R(g, tx, TABLE_Y, tw, 1, '#8a74a8');
  for (let i = 0; i < 40; i++) R(g, tx + 4 + (i * 53) % (tw - 8), TABLE_Y + 3 + (i * 11) % 26, 6 + (i % 5) * 3, 1, '#44335a');
  R(g, tx, TABLE_Y + 32, tw, 2, '#6a5688'); R(g, tx, TABLE_Y + 34, tw, 6, '#2f2349'); R(g, tx, TABLE_Y + 40, tw, 1, '#1a1230');
  R(g, 22, TABLE_Y + 41, 6, 20, '#241a3c'); R(g, 292, TABLE_Y + 41, 6, 20, '#241a3c');
  glow(g, CX, 114, 62, 18, '#5a7f96', 0.9);
  glow(g, CX, 114, 36, 11, '#8fd8ea', 0.9);
  // mug (near sleeper)
  OR(g, 104, 104, 7, 7, '#e9e2d0', '#2a1d3a'); R(g, 105, 105, 5, 1, '#6b3a2a'); R(g, 111, 106, 2, 3, '#e9e2d0'); R(g, 113, 106, 1, 3, '#2a1d3a');
  // sticky notes + scribbles
  R(g, 32, 109, 9, 9, '#ff9fc0'); R(g, 34, 112, 5, 1, '#b04a78'); R(g, 34, 114, 4, 1, '#b04a78');
  R(g, 44, 112, 8, 8, '#ffe27a'); R(g, 46, 115, 4, 1, '#b08a2a'); R(g, 46, 117, 3, 1, '#b08a2a');
  // laptop
  OR(g, 138, 98, 44, 23, '#1a1a2e', '#0c0a1e');
  R(g, 140, 100, 40, 19, '#b6f4ff');
  R(g, 140, 100, 40, 3, '#5ee6ff'); R(g, 142, 101, 2, 1, '#fff'); R(g, 146, 101, 2, 1, '#fff'); R(g, 150, 101, 2, 1, '#fff');
  R(g, 142, 105, 10, 2, '#1f8fb0'); R(g, 142, 108, 8, 1, '#7ac8dc'); R(g, 142, 110, 10, 1, '#7ac8dc'); R(g, 142, 112, 7, 1, '#7ac8dc');
  R(g, 168, 105, 10, 8, '#ff8fb0'); R(g, 169, 106, 8, 2, '#ffd0e0');
  // big check badge
  OR(g, 153, 104, 14, 11, '#2fd08a', '#127a56');
  for (const [x, y] of [[156, 109], [157, 110], [158, 111], [159, 110], [160, 109], [161, 108], [162, 107], [163, 106]]) R(g, x, y, 2, 1, '#fff');
  R(g, 142, 116, 36, 2, '#1f8fb0');   // progress bar, full
  R(g, 142, 116, 36, 1, '#fff');
  OR(g, 133, 121, 54, 5, '#aab0c8', '#0c0a1e'); R(g, 134, 121, 52, 1, '#e6ecff');
  for (let x = 136; x < 184; x += 3) { R(g, x, 123, 2, 1, '#5a6080'); }
  R(g, 156, 124, 8, 1, '#7a8098');
  // crust on a napkin, untouched
  R(g, 191, 118, 17, 8, '#efe6f4'); R(g, 191, 118, 17, 1, '#fff'); R(g, 191, 125, 17, 1, '#b8a8c8');
  R(g, 193, 120, 12, 4, '#8a5a28'); R(g, 194, 119, 10, 4, '#c98a3e'); R(g, 195, 119, 7, 1, '#f0bd6a'); R(g, 194, 123, 2, 1, '#8a5a28'); R(g, 201, 120, 2, 1, '#f0bd6a');
  // pizza box stack (all empty)
  R(g, 213, 119, 52, 2, '#241a3c');
  R(g, 218, 86, 44, 10, '#8a6238'); R(g, 219, 87, 42, 8, '#d9c19a');
  R(g, 224, 89, 6, 3, '#c08a40'); R(g, 238, 90, 8, 3, '#c08a40'); R(g, 252, 88, 5, 3, '#c9964a');
  OR(g, 214, 96, 50, 6, '#e4d2ae', '#6a4a28');
  R(g, 220, 97, 9, 3, '#c9964a'); R(g, 238, 98, 12, 3, '#c08a40'); R(g, 254, 97, 5, 2, '#c9964a');
  for (const [x, y] of [[232, 97], [246, 99], [226, 101], [258, 100], [242, 97]]) R(g, x, y, 1, 1, '#a06a28');
  for (let b = 0; b < 3; b++) {
    const y = 102 + b * 6, ox = (b === 1) ? 1 : 0;
    OR(g, 214 + ox, y, 50, 6, '#c79a5e', '#6a4a28');
    R(g, 215 + ox, y, 48, 1, '#dcb678'); R(g, 215 + ox, y + 4, 48, 1, '#a87a44');
    R(g, 226 + ox, y + 2, 10, 1, '#c8433a'); R(g, 244 + ox, y + 2, 6, 1, '#4a8fc0');
  }
  // energy-drink cans
  const cans = [[270, '#ff5fa0', '#ffd0e0'], [278, '#9be15a', '#e6ffc0'], [286, '#4aa3ff', '#cfe6ff']];
  cans.forEach(([x, c, hl], i) => { const y = 106 + (i === 1 ? 2 : 0) + (i === 2 ? 1 : 0); OR(g, x, y, 5, 10, c, '#1a1230'); R(g, x, y, 5, 1, '#d9d9e6'); R(g, x + 1, y + 3, 1, 5, hl); R(g, x, y + 5, 5, 1, '#1a1230'); });
  R(g, 291, 116, 4, 4, '#ff5fa0'); R(g, 291, 116, 4, 1, '#d9d9e6'); // knocked-over can
}

// ---------- characters ----------
function drawHair(g, st, cx, top, h, o, pass) {
  const x0 = cx - 8;
  if (pass === 'back') {
    if (st === 'long') OR(g, x0 - 2, top - 1, 20, 21, h.hair, o);
    if (st === 'curly') { OR(g, x0 - 4, top - 2, 24, 9, h.hair, o); OR(g, x0 - 5, top + 3, 6, 11, h.hair, o); OR(g, x0 + 15, top + 3, 6, 11, h.hair, o); }
    if (st === 'topknot') { OR(g, cx - 3, top - 9, 7, 7, h.hair, o); R(g, cx - 2, top - 8, 2, 1, h.hairLight); }
    return;
  }
  if (st === 'long') {
    OR(g, x0 - 1, top - 2, 18, 7, h.hair, o); R(g, x0, top + 5, 16, 1, h.hair);
    R(g, x0 - 1, top + 5, 2, 12, h.hair); R(g, x0 + 15, top + 5, 2, 12, h.hair); R(g, x0 + 3, top - 1, 5, 1, h.hairLight); R(g, x0 + 12, top, 2, 2, h.hairLight);
  } else if (st === 'messy') {
    OR(g, x0 - 1, top - 2, 18, 6, h.hair, o);
    OR(g, x0 + 2, top - 5, 3, 3, h.hair, o); OR(g, x0 + 7, top - 6, 4, 4, h.hair, o); OR(g, x0 + 13, top - 4, 3, 3, h.hair, o);
    R(g, x0, top + 4, 11, 2, h.hair); R(g, x0 + 11, top + 4, 3, 1, h.hair); R(g, x0 - 1, top + 4, 2, 6, h.hair); R(g, x0 + 15, top + 4, 2, 5, h.hair);
    R(g, x0 + 4, top - 2, 4, 1, h.hairLight); R(g, x0 + 2, top + 1, 5, 1, h.hairLight);
  } else if (st === 'curly') {
    OR(g, x0 - 2, top - 3, 20, 9, h.hair, o);
    OR(g, x0, top - 7, 5, 5, h.hair, o); OR(g, x0 + 6, top - 8, 6, 6, h.hair, o); OR(g, x0 + 13, top - 7, 5, 5, h.hair, o);
    R(g, x0 - 2, top + 6, 3, 8, h.hair); R(g, x0 + 15, top + 6, 3, 8, h.hair);
    for (const [x, y] of [[3, -6], [9, -7], [14, -5], [1, 2], [16, 1], [6, -2], [12, -1], [-1, 8], [17, 9]]) R(g, x0 + x, top + y, 2, 1, h.hairLight);
  } else if (st === 'side') {
    OR(g, x0 - 1, top - 2, 18, 7, h.hair, o);
    R(g, x0, top + 5, 11, 1, h.hair); R(g, x0 + 11, top + 5, 4, 2, h.hair); R(g, x0 - 1, top + 5, 2, 6, h.hair); R(g, x0 + 15, top + 5, 2, 6, h.hair);
    R(g, x0 + 5, top - 2, 1, 4, h.hairLight); R(g, x0 + 7, top - 1, 6, 1, h.hairLight); R(g, x0 + 2, top + 1, 3, 1, h.hairLight);
  } else { // topknot
    OR(g, x0 - 1, top - 2, 18, 6, h.hair, o); R(g, x0, top + 4, 16, 1, h.hair);
    R(g, x0 - 1, top + 4, 2, 7, h.hair); R(g, x0 + 15, top + 4, 2, 7, h.hair);
    R(g, cx - 3, top - 3, 7, 1, h.top); R(g, x0 + 3, top - 1, 5, 1, h.hairLight);
  }
}

// protagonist: arms thrown up, mouth open, eyes squeezed shut with joy
function drawHero(g, cx, top, hero, t) {
  const o = hero.outline, x0 = cx - 8;
  const bounce = Math.floor(t * 5) % 2;     // fists pump 1px
  drawHair(g, hero.hairStyle, cx, top, hero, o, 'back');
  // torso (continues behind the table)
  OR(g, cx - 8, top + 14, 16, 32, hero.top, o);
  R(g, cx + 3, top + 15, 5, 31, hero.topShade);
  R(g, cx - 3, top + 14, 6, 3, hero.inner); R(g, cx - 2, top + 14, 4, 1, hero.skinShade);
  R(g, cx - 8, top + 24, 16, 1, hero.topShade);
  // arms up in a V
  for (const sgn of [-1, 1]) {
    const sx = cx + sgn * 8, sy = top + 18, ex = cx + sgn * (17 + bounce), ey = top - 9 - bounce;
    const pts = []; for (let i = 0; i <= 12; i++) pts.push([Math.round(sx + (ex - sx) * i / 12), Math.round(sy + (ey - sy) * i / 12)]);
    for (const [x, y] of pts) R(g, x - 3, y - 3, 6, 6, o);
    for (const [x, y] of pts.slice(0, 10)) R(g, x - 2, y - 2, 4, 4, hero.top);
    for (const [x, y] of pts.slice(0, 10)) R(g, x + (sgn > 0 ? 1 : -2), y - 2, 1, 4, hero.topShade);
    for (const [x, y] of pts.slice(8, 10)) R(g, x - 2, y - 2, 4, 4, hero.inner === hero.top ? hero.topShade : hero.inner); // cuff
    OR(g, ex - 2, ey - 2, 5, 5, hero.skin, o); R(g, ex - 2, ey + 2, 5, 1, hero.skinShade); R(g, ex - 1 + (sgn < 0 ? 1 : 0), ey - 1, 1, 1, '#fff3e0');
  }
  // head
  OR(g, x0, top, 16, 14, hero.skin, o); R(g, x0, top + 13, 16, 1, hero.skinShade); R(g, x0 + 14, top + 5, 2, 8, hero.skinShade);
  R(g, cx - 2, top + 14, 4, 1, o);
  drawHair(g, hero.hairStyle, cx, top, hero, o, 'front');
  const eye = '#1b1620';
  for (const ex of [x0 + 3, x0 + 10]) { R(g, ex, top + 8, 1, 1, eye); R(g, ex + 1, top + 7, 1, 1, eye); R(g, ex + 2, top + 8, 1, 1, eye); }
  R(g, cx - 2, top + 10, 4, 3, '#5a1e2a'); R(g, cx - 1, top + 12, 2, 1, '#e0707a'); R(g, cx - 2, top + 10, 4, 1, '#fff');
  R(g, x0 + 1, top + 10, 2, 1, '#f29a9a'); R(g, x0 + 13, top + 10, 2, 1, '#f29a9a');
  // cyan laptop light from the front-below
  g.globalAlpha = 0.2; R(g, x0 + 2, top + 12, 12, 2, '#5ee6ff'); R(g, cx - 8, top + 30, 16, 16, '#5ee6ff'); g.globalAlpha = 1;
  
}

// teammate waking: cheek still stuck on folded arms
function drawSleeper(g, cx, t) {
  const o = '#1a1230', skin = '#e8b48f', sh = '#cc9470', hood = '#e0a53a', hoodS = '#b07a22', hair = '#3a2a55', hairL = '#5a4a80';
  const lift = Math.sin(t * 1.4) > 0.55 ? -1 : 0; // groggy head-bob
  OR(g, cx - 19, 80, 38, 17, hood, o); R(g, cx + 6, 81, 12, 16, hoodS);   // hunched back
  OR(g, cx - 22, 96, 44, 6, hood, o); R(g, cx - 21, 100, 42, 1, hoodS);   // folded arms on table
  OR(g, cx - 26, 97, 5, 4, skin, o); OR(g, cx + 21, 97, 5, 4, skin, o);
  const hx = cx - 9, hy = 84 + lift;
  OR(g, hx, hy, 18, 14, skin, o); R(g, hx, hy + 13, 18, 1, sh);
  OR(g, hx - 1, hy - 2, 20, 6, hair, o); R(g, hx + 2, hy - 1, 6, 1, hairL);
  R(g, hx - 1, hy + 4, 3, 5, hair); R(g, hx + 16, hy + 4, 3, 4, hair);
  OR(g, hx + 8, hy - 5, 4, 4, '#ffe27a', o); R(g, hx + 9, hy - 3, 2, 1, '#b08a2a');   // sticky note on hair
  R(g, hx + 3, hy + 7, 4, 1, o); R(g, hx + 3, hy + 8, 1, 1, o);      // squished shut eye
  R(g, hx + 10, hy + 6, 4, 3, '#fff'); R(g, hx + 11, hy + 6, 2, 2, o); R(g, hx + 10, hy + 5, 4, 1, o); R(g, hx + 10, hy + 6, 4, 1, sh); // one bleary eye cracks open
  R(g, hx + 1, hy + 8, 3, 1, '#e8708a'); R(g, hx + 1, hy + 10, 3, 1, '#e8708a'); R(g, hx + 1, hy + 12, 3, 1, '#e8708a'); // keyboard-key imprint
  R(g, hx + 6, hy + 10, 6, 2, '#5a1e2a'); R(g, hx + 7, hy + 11, 3, 1, '#e0707a');
  R(g, hx + 5, hy + 12, 1, 4, '#bfeaf6'); R(g, hx + 4, hy + 16, 4, 2, '#bfeaf6'); // drool
  R(g, hx + 13, hy + 10, 2, 1, '#f29a9a');
}

// ---------- scene ----------
let layers = null;
function build() {
  const [bc, bg] = mk(W, H); drawBack(bg);
  const [fc, fg] = mk(W, H); drawFront(fg);
  const [vc, vg] = mk(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = Math.abs(x - W / 2) / (W / 2), dy = y / H;
    const v = Math.max(0, dx * dx * 0.8 - 0.5) + Math.max(0, dy - 0.8) * 1.2 + (y < 6 ? 0.2 : 0);
    if (v > bayer(x, y) * 1.4 + 0.08) R(vg, x, y, 1, 1, '#0a0818');
  }
  layers = { bc, fc, vc };
}

const CONF = ['#ff5fa0', '#ffe27a', '#5ee6ff', '#9be15a', '#b69cff', '#fff'];
export default {
  id: 'hackathon',
  draw(ctx, { w = W, h = H, t = 0, hero }) {
    ctx.imageSmoothingEnabled = false;
    if (!layers) build();
    ctx.drawImage(layers.bc, 0, 0);
    // rain on windows + far monitor cursors
    for (const wx of WIN) for (let k = 0; k < 7; k++) {
      const sp = 14 + (k * 7) % 11, y = Math.floor(t * sp + k * 9) % 34 - 5, x = wx + 2 + ((k * 17 + wx) % 58);
      const yy = 4 + y; if (yy > 3 && yy < 28) { R(ctx, x, yy, 1, 3, '#7f95d8'); R(ctx, x, yy + 3, 1, 1, '#4a5a98'); }
      R(ctx, wx + 6 + ((k * 23) % 50), 6 + ((k * 11) % 18), 1, 1, '#8aa0e0'); // beaded drops
    }
    MONS.forEach((m, i) => { const ph = Math.floor(t * 4 + i * 1.7) % 4; if (ph === 0) R(ctx, m.x, m.y + ((i * 2) % m.h), m.w, 1, '#08142a'); if (ph === 2 && m.w > 8) R(ctx, m.x + m.w - 2, m.y + m.h - 2, 1, 1, '#fff'); });
    drawHero(ctx, CX, TOP, hero, t);
    ctx.drawImage(layers.fc, 0, 0);
    drawSleeper(ctx, 66, t);
    // laptop sparkle / pulse, steam, confetti
    const pulse = Math.floor(t * 3) % 2;
    R(ctx, 153 + pulse * 13, 104, 1, 1, '#fff'); R(ctx, 166 - pulse * 12, 114, 1, 1, '#fff');
    for (const [x, y, p] of [[132, 96, 0], [188, 98, 1], [150, 92, 2], [172, 91, 3]]) if (Math.floor(t * 2 + p) % 4 === 0) { R(ctx, x, y, 1, 3, '#cff6ff'); R(ctx, x - 1, y + 1, 3, 1, '#cff6ff'); }
    for (let i = 0; i < 3; i++) R(ctx, 107 + ((Math.floor(t * 3) + i) % 2), 100 - i * 3 - (Math.floor(t * 2 + i) % 2), 1, 2, '#c9c0e0');
    for (let i = 0; i < 16; i++) {
      const sp = 9 + (i * 5) % 8, x = (i * 53 + Math.floor(Math.sin(t * 2 + i) * 2)) % 310 + 5, y = Math.floor(t * sp + i * 17) % 96 + 6;
      R(ctx, x, y, 2, 1, CONF[i % 6]);
    }
    ctx.drawImage(layers.vc, 0, 0);
  },
};
