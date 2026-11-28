// Scene illustration: FINAL EXAM · IKB Library reading room (320x180 pixel art).
// Contract: see src/scenes/README-scenes.md
import { FACE, heroFor } from '../hero.js';

const W = 320, H = 180;
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const P = (g, x, y, c) => R(g, x, y, 1, 1, c);
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
function line(g, x0, y0, x1, y1, c) {
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    P(g, x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}
function mk() { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
// rect-union with a 1px outline
function shape(g, rects, fill, outline) {
  for (const r of rects) R(g, r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2, outline);
  for (const r of rects) R(g, r[0], r[1], r[2], r[3], fill);
}
function disc(cx, cy, r) {
  const o = [];
  for (let dy = -r; dy <= r; dy++) { const hw = Math.round(Math.sqrt(r * r - dy * dy + r)); o.push([cx - hw, cy + dy, 2 * hw + 1, 1]); }
  return o;
}
function ell(g, cx, cy, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy++) { const hw = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.5))); R(g, cx - hw, cy + dy, hw * 2 + 1, 1, c); }
}

// ------------------------------------------------------------------ people
// Chibi student, front-facing. (hx = head centre x, hy = head top y). Draws chair back, hair back,
// torso, head, face and front hair; arms are drawn separately by the caller.
function drawHero(g, hx, hy, pal, o = {}) {
  const ol = pal.outline;
  const style = pal.hairStyle;
  // chair back
  if (o.chair !== false) {
    shape(g, [[hx - 13, hy + 22, 26, 30]], '#7a4e2c', '#2c1b10');
    R(g, hx - 12, hy + 23, 24, 1, '#9a6a3e');
  }
  // back hair
  if (style === 'long') shape(g, [[hx - 11, hy + 3, 22, 24], [hx - 10, hy + 1, 20, 3]], pal.hair, ol);
  if (style === 'curly') shape(g, [...disc(hx - 10, hy + 9, 4), ...disc(hx + 10, hy + 9, 4), ...disc(hx - 8, hy + 3, 5), ...disc(hx + 8, hy + 3, 5), ...disc(hx, hy, 7)], pal.hair, ol);
  if (style === 'topknot') { shape(g, disc(hx, hy - 4, 4), pal.hair, ol); R(g, hx - 2, hy - 6, 2, 2, pal.hairLight); }
  // torso
  const tb = o.torso || 36;
  shape(g, [[hx - 8, hy + 19, 16, tb], [hx - 7, hy + 18, 14, 1]], pal.top, ol);
  R(g, hx + 4, hy + 19, 4, tb, pal.topShade);
  if (pal.inner !== pal.top) { R(g, hx - 2, hy + 19, 4, tb, pal.inner); R(g, hx - 2, hy + 19, 1, tb, '#00000014'); }
  else { R(g, hx - 5, hy + 18, 10, 3, pal.topShade); R(g, hx - 1, hy + 21, 1, 5, '#e8e0d0'); R(g, hx + 2, hy + 21, 1, 5, '#e8e0d0'); }
  R(g, hx - 3, hy + 17, 6, 3, pal.skinShade); // neck
  // head
  shape(g, [[hx - 8, hy + 1, 16, 1], [hx - 9, hy + 2, 18, 15], [hx - 8, hy + 17, 16, 1]], pal.skin, ol);
  R(g, hx + 5, hy + 8, 3, 9, pal.skin === '#8a5a3c' ? pal.skinShade : pal.skin);
  // face
  const blink = o.blink, e = o.eyes || 'down';
  const ey = hy + 11;
  if (e === 'closed' || blink) { R(g, hx - 6, ey + 1, 3, 1, FACE.eye); R(g, hx + 3, ey + 1, 3, 1, FACE.eye); }
  else if (e === 'wide') { R(g, hx - 6, ey - 1, 3, 4, FACE.eye); R(g, hx + 3, ey - 1, 3, 4, FACE.eye); P(g, hx - 6, ey - 1, '#fff'); P(g, hx + 3, ey - 1, '#fff'); }
  else { // looking down at the page
    R(g, hx - 6, ey, 3, 3, FACE.eye); R(g, hx + 3, ey, 3, 3, FACE.eye);
    R(g, hx - 6, ey - 1, 3, 1, ol); R(g, hx + 3, ey - 1, 3, 1, ol);
    P(g, hx - 5, ey + 1, '#ffffffcc'); P(g, hx + 4, ey + 1, '#ffffffcc');
  }
  if (o.worry !== false) { // worried brows (inner ends up)
    R(g, hx - 7, hy + 9, 2, 1, ol); R(g, hx - 5, hy + 8, 2, 1, ol);
    R(g, hx + 5, hy + 9, 2, 1, ol); R(g, hx + 3, hy + 8, 2, 1, ol);
  }
  R(g, hx - 8, hy + 13, 2, 1, FACE.blush); R(g, hx + 6, hy + 13, 2, 1, FACE.blush);
  if (o.mouth === 'o') { R(g, hx - 1, hy + 15, 2, 2, '#7a2f3a'); }
  else if (o.mouth === 'flat') { R(g, hx - 1, hy + 15, 3, 1, ol); }
  else { P(g, hx - 2, hy + 15, ol); P(g, hx - 1, hy + 16, ol); P(g, hx, hy + 15, ol); P(g, hx + 1, hy + 16, ol); P(g, hx + 2, hy + 15, ol); }
  // front hair
  const hl = pal.hairLight;
  if (style === 'long') {
    shape(g, [[hx - 9, hy + 1, 18, 7], [hx - 8, hy, 16, 1], [hx - 10, hy + 5, 3, 13], [hx + 7, hy + 5, 3, 13]], pal.hair, ol);
    R(g, hx - 5, hy + 2, 5, 1, hl); R(g, hx + 2, hy + 3, 3, 1, hl);
    for (let i = 0; i < 4; i++) P(g, hx - 6 + i * 4, hy + 7, ol);
  } else if (style === 'messy') {
    shape(g, [[hx - 9, hy + 1, 18, 6], [hx - 8, hy, 16, 1], [hx - 10, hy + 5, 2, 6], [hx + 8, hy + 5, 2, 6],
      [hx - 9, hy + 7, 4, 2], [hx - 3, hy + 7, 2, 1], [hx, hy + 7, 5, 2], [hx + 6, hy + 7, 2, 1],
      [hx - 6, hy - 2, 3, 2], [hx, hy - 3, 3, 3], [hx + 5, hy - 1, 3, 2]], pal.hair, ol);
    R(g, hx - 5, hy + 2, 4, 1, hl); R(g, hx + 1, hy + 1, 3, 1, hl);
  } else if (style === 'curly') {
    shape(g, [...disc(hx - 6, hy + 4, 3), ...disc(hx, hy + 3, 3), ...disc(hx + 6, hy + 4, 3), [hx - 9, hy + 3, 18, 3], ...disc(hx - 9, hy + 7, 2), ...disc(hx + 9, hy + 7, 2)], pal.hair, ol);
    R(g, hx - 5, hy + 1, 3, 1, hl); R(g, hx + 2, hy, 3, 1, hl); P(g, hx - 8, hy + 4, hl);
  } else if (style === 'side') {
    shape(g, [[hx - 9, hy + 1, 18, 6], [hx - 8, hy, 16, 1], [hx - 4, hy - 2, 8, 2], [hx - 10, hy + 5, 2, 9], [hx + 8, hy + 5, 2, 6], [hx - 9, hy + 7, 10, 2], [hx - 4, hy + 9, 4, 1]], pal.hair, ol);
    R(g, hx - 5, hy + 1, 5, 1, hl); R(g, hx + 2, hy + 1, 1, 4, pal.hairLight); R(g, hx + 3, hy + 3, 3, 1, hl);
  } else { // topknot
    shape(g, [[hx - 9, hy + 1, 18, 6], [hx - 8, hy, 16, 1], [hx - 10, hy + 5, 2, 9], [hx + 8, hy + 5, 2, 9], [hx - 9, hy + 7, 18, 1]], pal.hair, ol);
    R(g, hx - 5, hy + 2, 5, 1, hl); R(g, hx + 2, hy + 3, 3, 1, hl);
    R(g, hx - 3, hy - 1, 6, 2, '#f2c14e'); // hair tie
  }
}

function drawArm(g, x, y1, y2, pal) { // vertical sleeve with outline
  shape(g, [[x, y1, 4, y2 - y1]], pal.top, pal.outline);
  R(g, x + 3, y1, 1, y2 - y1, pal.topShade);
}

// Proctor: tall, tired-stern adult with round glasses, lanyard and a clipboard. Walks in place.
function drawProctor(g, x, y, t) {
  const step = Math.floor(t * 2.5) % 2, bob = step;
  const ol = '#1d1a26';
  ell(g, x, y + 1, 9, 2, '#00000040');
  // legs
  const l1 = step ? 3 : 0, l2 = step ? 0 : 3;
  shape(g, [[x - 5, y - 11, 4, 10 - l1], [x + 1, y - 11, 4, 10 - l2]], '#2b3047', ol);
  R(g, x - 5, y - 2 - l1, 4, 2, '#1a1620'); R(g, x + 1, y - 2 - l2, 4, 2, '#1a1620');
  // body (burgundy cardigan, cream shirt)
  const by = y - 35 - bob;
  shape(g, [[x - 7, by + 1, 14, 24], [x - 6, by, 12, 1]], '#8c3b4c', ol);
  R(g, x + 3, by + 1, 4, 24, '#6f2c3c');
  R(g, x - 2, by + 1, 4, 20, '#efe6d2'); R(g, x - 1, by + 4, 2, 10, '#2f6f6a'); // shirt+tie
  R(g, x - 1, by + 3, 2, 1, '#1d4f4b');
  R(g, x - 3, by + 1, 6, 1, '#ffffff');
  R(g, x - 4, by + 1, 1, 14, '#f2c14e'); R(g, x + 3, by + 1, 1, 14, '#f2c14e'); // lanyard
  R(g, x - 3, by + 14, 5, 5, '#e8e4dc'); R(g, x - 2, by + 15, 3, 1, '#7a7a8a'); // id card
  // clipboard in the near arm
  shape(g, [[x + 6, by + 6, 7, 11]], '#7a4e2c', ol);
  R(g, x + 7, by + 8, 5, 8, '#f4f1ea'); R(g, x + 8, by + 9, 3, 1, '#9a9aa8'); R(g, x + 8, by + 11, 3, 1, '#9a9aa8'); R(g, x + 8, by + 13, 2, 1, '#9a9aa8');
  R(g, x + 8, by + 5, 3, 2, '#b8b4a8');
  R(g, x + 5, by + 12, 3, 4, '#e8c4a0'); // hand
  // head
  const hy = by - 14;
  shape(g, [[x - 6, hy + 1, 12, 12], [x - 5, hy, 10, 1], [x - 5, hy + 13, 10, 1]], '#e8c4a0', ol);
  shape(g, [[x - 6, hy, 12, 4], [x - 5, hy - 1, 10, 1], [x - 7, hy + 2, 2, 6], [x + 5, hy + 2, 2, 6]], '#b9b5bd', ol); // grey hair
  R(g, x - 4, hy + 1, 4, 1, '#dcd8e0');
  // glasses, eyes glancing toward the hero (left)
  R(g, x - 5, hy + 6, 4, 3, '#2b2540'); R(g, x + 1, hy + 6, 4, 3, '#2b2540');
  R(g, x - 4, hy + 7, 2, 1, '#cfe3f2'); R(g, x + 2, hy + 7, 2, 1, '#cfe3f2');
  P(g, x - 4, hy + 7, '#1b1620'); P(g, x + 2, hy + 7, '#1b1620');
  P(g, x - 1, hy + 7, '#2b2540'); P(g, x, hy + 7, '#2b2540');
  R(g, x - 5, hy + 4, 4, 1, '#7a7480'); R(g, x + 1, hy + 4, 4, 1, '#7a7480'); // stern brows
  R(g, x - 1, hy + 11, 3, 1, '#9a5a5a');
  P(g, x + 1, hy + 9, '#d3a37e');
}

// ------------------------------------------------------------------ static scene layers
const WINS = [{ x: 14 }, { x: 62 }, { x: 218 }, { x: 266 }];
const WTOP = 6, WSPR = 26, WBOT = 58;
const inGlass = (w, x, y) => {
  if (x < w.x || x >= w.x + 40 || y < WTOP || y >= WBOT) return false;
  if (y >= WSPR) return true;
  const dx = x + 0.5 - (w.x + 20), dy = y + 0.5 - WSPR; return dx * dx + dy * dy < 400;
};
const inFrame = (w, x, y) => {
  if (x < w.x - 3 || x >= w.x + 43 || y > 60) return false;
  if (y >= WSPR) return true;
  const dx = x + 0.5 - (w.x + 20), dy = y + 0.5 - WSPR; return dx * dx + dy * dy < 23.2 * 23.2;
};
const glassMullion = (w, x, y) => (x === w.x + 19 || x === w.x + 20) || y === 38 || y === 39 || y === 26;

const DESK = { x: 88, y: 88, w: 144, h: 36 };
const GLASS = ['#3c5276', '#46607f', '#546f8e', '#637e9b', '#7189a5', '#8097b0'];

function paintBg(g, hero) {
  // wall
  for (let y = 0; y < 76; y++) for (let x = 0; x < 320; x += 1) {
    const r = Math.floor(y / 12), off = (r % 2) * 12, bx = Math.floor((x + off) / 24);
    const joint = (y % 12 === 0) || ((x + off) % 24 === 0);
    const tone = hash(r * 97 + bx * 13);
    let c = tone < 0.33 ? '#d8cdb0' : tone < 0.66 ? '#d3c7a8' : '#ddd3b8';
    if (joint) c = '#bcae8d';
    else if ((y % 12 === 1) || ((x + off) % 24 === 1)) c = '#e6dcc3';
    P(g, x, y, c);
  }
  // navy wainscot + rail
  R(g, 0, 65, 320, 11, '#25375a'); R(g, 0, 65, 320, 1, '#d9ceb0'); R(g, 0, 66, 320, 1, '#17243e');
  for (let x = 4; x < 320; x += 20) { R(g, x, 69, 14, 5, '#2d4470'); R(g, x, 69, 14, 1, '#3b5688'); }
  R(g, 0, 76, 320, 2, '#1a1c2c');
  // windows
  for (const w of WINS) {
    for (let y = 0; y < 64; y++) for (let x = w.x - 4; x < w.x + 44; x++) {
      if (inGlass(w, x, y)) {
        const i = Math.max(0, Math.min(5, Math.floor((y - WTOP) / 52 * 6 + (bay(x, y) - 0.5) * 0.9)));
        P(g, x, y, GLASS[i]);
      } else if (inFrame(w, x, y)) P(g, x, y, '#ece3cc');
    }
    // evergreens outside (far, then near)
    const tree = (cx, base, h, hw, c, c2) => {
      for (let y = base - h; y <= base; y++) {
        const tier = (y - (base - h)) / h, tw = Math.max(1, Math.round(hw * (0.15 + tier) * (0.8 + 0.2 * ((y - (base - h)) % 5) / 4)));
        for (let x = cx - tw; x <= cx + tw; x++) if (inGlass(w, x, y) && !glassMullion(w, x, y)) P(g, x, y, (x - cx > tw * 0.2) ? c2 : c);
      }
    };
    tree(w.x + 8, 54, 22, 7, '#4f7378', '#456a6e'); tree(w.x + 30, 54, 26, 8, '#4f7378', '#456a6e');
    tree(w.x + 19, 58, 20, 7, '#4f7378', '#456a6e');
    tree(w.x + 4, 58, 24, 8, '#2b4b47', '#233f3b'); tree(w.x + 35, 58, 28, 9, '#2b4b47', '#233f3b'); tree(w.x + 21, 58, 15, 6, '#2b4b47', '#233f3b');
    for (let y = 44; y < 58; y++) for (let x = w.x; x < w.x + 40; x++) if (inGlass(w, x, y) && bay(x, y) < (y - 44) / 40) P(g, x, y, '#9fb2c6');
    // mullions
    for (let y = 0; y < 64; y++) for (let x = w.x; x < w.x + 40; x++) if (inGlass(w, x, y) && glassMullion(w, x, y)) P(g, x, y, '#cfc19f');
    // sill
    R(g, w.x - 5, 60, 50, 4, '#efe6cf'); R(g, w.x - 5, 63, 50, 1, '#b3a583'); R(g, w.x - 5, 60, 50, 1, '#fffaf0');
    // static droplets
    for (let i = 0; i < 9; i++) {
      const dx = w.x + 3 + Math.floor(hash(w.x * 31 + i) * 34), dy = 12 + Math.floor(hash(w.x * 17 + i * 5) * 44);
      if (inGlass(w, dx, dy) && !glassMullion(w, dx, dy)) { P(g, dx, dy, '#b9cde0'); P(g, dx, dy + 1, '#8fa8c2'); }
    }
  }
  // wall clock (face; hands are animated)
  const cx = 160, cy = 25;
  for (let y = cy - 15; y <= cy + 15; y++) for (let x = cx - 15; x <= cx + 15; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= 15) P(g, x, y, d > 14 ? '#17243e' : d > 12 ? '#2e4a7c' : d > 11 ? '#c9a24a' : '#f6efdc');
  }
  R(g, cx - 13, cy + 15, 27, 2, '#00000022');
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, c = i === 0 ? '#c8332f' : '#25375a';
    const l = i % 3 === 0 ? 3 : 1;
    for (let k = 0; k <= l; k++) P(g, Math.round(cx + Math.sin(a) * (10 - k)), Math.round(cy - Math.cos(a) * (10 - k)), c);
  }
  // bookshelf (left of clock)
  R(g, 106, 40, 38, 22, '#4a2e1a'); R(g, 107, 41, 36, 20, '#2f1d12');
  R(g, 106, 50, 38, 2, '#6b4528'); R(g, 106, 60, 38, 2, '#6b4528'); R(g, 106, 38, 38, 2, '#8a5a34');
  const bk = ['#c8433a', '#3f6b9a', '#f2c14e', '#3fa7a0', '#8d6bc4', '#e98a2b', '#6aa35a', '#d96a8c', '#f4f1ea'];
  for (let row = 0; row < 2; row++) {
    let x = 108;
    for (let i = 0; x < 141; i++) {
      const bw = 2 + Math.floor(hash(row * 50 + i) * 3), bh = 7 + Math.floor(hash(row * 70 + i * 3) * 3);
      const by = (row ? 60 : 50) - bh, c = bk[Math.floor(hash(row * 11 + i * 7) * bk.length)];
      R(g, x, by, bw, bh, c); R(g, x, by, 1, bh, '#ffffff30'); R(g, x + bw - 1, by, 1, bh, '#00000030');
      x += bw;
    }
  }
  // club pennant bunting (right of clock)
  const pc = ['#e0675b', '#f2c14e', '#3fa7a0', '#8d6bc4', '#6aa35a', '#e0675b'];
  for (let i = 0; i < 6; i++) {
    const x0 = 182 + i * 6, yy = 11 + Math.round(3 * Math.sin((i + 0.5) / 6 * Math.PI));
    R(g, x0, yy - 1, 6, 1, '#4a3a2a');
    for (let k = 0; k < 6; k++) R(g, x0 + Math.floor(k / 2), yy + k, 6 - Math.floor(k / 2) * 2, 1, pc[i]);
    P(g, x0 + 1, yy + 1, '#ffffff66');
  }
  P(g, 181, 11, '#4a3a2a'); P(g, 219, 12, '#4a3a2a');
  // floor
  for (let y = 78; y < H; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor((y - 78) / 7), seam = (y - 78) % 7 === 0;
    const bx = Math.floor((x + (row % 3) * 37) / 64), tone = hash(row * 31 + bx * 7);
    let c = tone < 0.33 ? '#85603f' : tone < 0.66 ? '#7d5938' : '#8d6845';
    if (seam) c = '#5e3f27'; else if ((x + (row % 3) * 37) % 64 === 0) c = '#5e3f27';
    else if ((y - 78) % 7 === 1) c = '#98714c';
    P(g, x, y, c);
  }
  // runner carpet in the aisle
  R(g, 234, 78, 30, 102, '#1f2e52'); R(g, 235, 78, 28, 102, '#2c4372');
  R(g, 237, 78, 1, 102, '#c9b78a'); R(g, 261, 78, 1, 102, '#c9b78a'); R(g, 239, 78, 1, 102, '#486496'); R(g, 259, 78, 1, 102, '#486496');
  for (let y = 84; y < H; y += 12) { for (let k = 0; k < 4; k++) { R(g, 249 - k, y + k, 1 + 2 * k, 1, '#5f7fb4'); R(g, 249 - 3 + k, y + 4 + k, 7 - 2 * k, 1, '#5f7fb4'); } P(g, 249, y + 4, '#c9b78a'); }
  // cool daylight patches from the windows
  for (const w of WINS) {
    const dir = w.x < 160 ? 1 : -1;
    for (let half = 0; half < 2; half++) {
      const x0 = w.x + 1 + half * 20, ww = 18;
      for (let y = 79; y < 124; y++) {
        const sh = Math.floor((y - 79) * 0.35) * dir;
        for (let x = x0; x < x0 + ww; x++) {
          const lv = (y - 79) / 45; if (bay(x, y) < 1 - lv * 1.1) P(g, x + sh, y, '#b7cdea30');
        }
      }
    }
  }
  // desks' shadows on floor + side desk chairs
  R(g, 4, 126, 76, 7, '#00000040'); R(g, 86, 128, 148, 8, '#00000040'); R(g, 268, 126, 52, 7, '#00000040');
}

// foreground: desks + everything resting on them (drawn over the seated people)
function paintFg(g) {
  const desk = (x, y, w, h, topc, frontc) => {
    R(g, x - 1, y - 1, w + 2, h + 2, '#2c1b10');
    R(g, x, y, w, h - 10, topc);
    for (let i = 0; i < 6; i++) { const ly = y + 4 + i * 6; if (ly < y + h - 12) for (let k = 0; k < w; k += 18) R(g, x + ((k * 7 + i * 11) % 14) + k, ly, 10 + (i * 3) % 7, 1, '#00000018'); }
    R(g, x, y, w, 1, '#ddb27a');
    R(g, x, y + h - 10, w, 1, '#d9a468');
    R(g, x, y + h - 9, w, 9, frontc); R(g, x, y + h - 9, w, 1, '#a9764a'); R(g, x, y + h - 2, w, 2, '#5a3a22');
    R(g, x + 3, y + h, 5, 12, '#3b2515'); R(g, x + w - 8, y + h, 5, 12, '#3b2515');
  };
  desk(DESK.x, DESK.y, DESK.w, DESK.h, '#bb844e', '#8a5a34');
  desk(4, 92, 74, 36, '#b57e4a', '#855632');
  desk(270, 94, 54, 36, '#b57e4a', '#855632');

  // --- hero desk ---
  // green reading lamp (left)
  ell(g, 112, 100, 8, 3, '#00000040');
  R(g, 106, 97, 13, 4, '#9a7a2a'); R(g, 107, 97, 11, 1, '#e0c060'); R(g, 106, 100, 13, 1, '#6b5016');
  R(g, 111, 82, 3, 16, '#b8923a'); R(g, 111, 82, 1, 16, '#e8cf7a');
  shape(g, [[100, 72, 24, 8], [101, 71, 22, 1], [102, 80, 20, 1]], '#2f7a52', '#14301f');
  R(g, 102, 72, 20, 1, '#6fcf96'); R(g, 102, 73, 8, 1, '#4fae78'); R(g, 104, 78, 18, 2, '#1f5a3c');
  R(g, 103, 81, 18, 2, '#ffd27a'); R(g, 106, 83, 12, 1, '#ffe9b0');
  // coffee mug
  R(g, 126, 100, 8, 8, '#f1ece0'); R(g, 125, 99, 10, 1, '#2c1b10'); R(g, 125, 108, 10, 1, '#2c1b10'); R(g, 125, 100, 1, 8, '#2c1b10'); R(g, 134, 100, 1, 8, '#2c1b10');
  R(g, 127, 101, 6, 2, '#5a3420'); R(g, 133, 102, 3, 4, '#f1ece0'); R(g, 136, 103, 1, 2, '#2c1b10'); R(g, 127, 105, 6, 2, '#3f6b9a');
  // exam booklet (open): blue cover edge, cream pages, nearly blank
  R(g, 133, 95, 54, 28, '#14233f'); R(g, 134, 96, 52, 26, '#345a9a'); R(g, 134, 121, 52, 1, '#26437a');
  R(g, 136, 97, 24, 22, '#f4ecd4'); R(g, 161, 97, 24, 22, '#f8f1dc'); R(g, 160, 97, 1, 22, '#c9bd9a'); R(g, 159, 97, 1, 22, '#e6dcc0'); R(g, 161, 97, 1, 22, '#e6dcc0');
  for (let i = 0; i < 6; i++) { R(g, 137, 102 + i * 3, 22, 1, '#cfe0ee'); R(g, 162, 102 + i * 3, 22, 1, '#cfe0ee'); }
  R(g, 138, 99, 10, 2, '#b9c9de'); R(g, 163, 99, 6, 2, '#b9c9de'); // name boxes
  // scribbled answers on left page (a couple of crossed out)
  const ink = '#4a4a62';
  R(g, 138, 101, 14, 1, ink); R(g, 138, 104, 10, 1, ink); R(g, 150, 104, 4, 1, ink); R(g, 138, 107, 5, 1, ink); R(g, 144, 110, 2, 1, ink);
  line(g, 136, 105, 149, 103, '#7a3a3a');
  // eraser smudge
  for (let y = 106; y < 112; y++) for (let x = 146; x < 158; x++) if (bay(x, y) < 0.45) P(g, x, y, '#cfc7b0');
  // right page: just a single lonely line
  R(g, 164, 101, 5, 1, ink); R(g, 170, 101, 1, 1, ink);
  // eraser crumb mountain + worn eraser
  R(g, 193, 119, 13, 1, '#00000030');
  const pc = ['#e8a3a8', '#f4c4c4', '#d58a92'];
  for (let k = 0; k < 6; k++) { const w2 = 11 - k * 2; R(g, 194 + k, 118 - k, w2, 1, pc[k % 3 === 2 ? 1 : 0]); }
  R(g, 197, 117, 2, 1, pc[2]); R(g, 201, 116, 2, 1, pc[2]); P(g, 199, 114, pc[1]); R(g, 195, 118, 3, 1, pc[2]);
  P(g, 191, 118, pc[0]); P(g, 189, 120, pc[1]); P(g, 207, 117, pc[0]); P(g, 209, 119, pc[2]); P(g, 192, 113, pc[1]); P(g, 188, 116, pc[0]); P(g, 210, 115, pc[1]);
  shape(g, [[208, 105, 9, 5]], '#f2eee8', '#2c1b10'); R(g, 211, 105, 3, 5, '#3b6bb5'); R(g, 215, 105, 2, 5, '#e8a3a8'); P(g, 217, 105, '#f2eee8');
  // water bottle with club stickers
  shape(g, [[217, 92, 8, 14], [219, 89, 4, 3]], '#3fa7a0', '#14302e'); R(g, 217, 92, 2, 14, '#6fd0c8'); R(g, 219, 88, 4, 2, '#2c4372');
  R(g, 220, 95, 3, 3, '#f2c14e'); R(g, 219, 99, 2, 2, '#e0675b'); R(g, 222, 100, 2, 3, '#8d6bc4'); P(g, 221, 96, '#ffffff'); R(g, 218, 103, 3, 1, '#f4f1ea');
  // student ID + calculator
  R(g, 92, 108, 10, 7, '#f4f1ea'); R(g, 92, 108, 10, 2, '#2c4372'); R(g, 93, 111, 4, 3, '#d9a37c'); R(g, 98, 111, 3, 1, '#9a9aa8'); R(g, 98, 113, 3, 1, '#9a9aa8');
  R(g, 91, 107, 12, 1, '#00000030');

  // --- left desk (frantic writer) ---
  R(g, 14, 92, 1, 1, '#000');
  ell(g, 15, 105, 6, 2, '#00000040'); R(g, 11, 102, 8, 3, '#9a7a2a'); R(g, 14, 90, 3, 12, '#b8923a');
  shape(g, [[8, 83, 18, 7], [9, 82, 16, 1]], '#2f7a52', '#14301f'); R(g, 10, 83, 14, 1, '#6fcf96'); R(g, 10, 88, 14, 2, '#ffd27a'); R(g, 8, 87, 18, 1, '#1f5a3c');
  R(g, 31, 102, 34, 20, '#14233f'); R(g, 32, 103, 32, 18, '#345a9a');
  R(g, 33, 104, 14, 16, '#f4ecd4'); R(g, 48, 104, 15, 16, '#f8f1dc'); R(g, 47, 104, 1, 16, '#c9bd9a');
  for (let i = 0; i < 5; i++) { R(g, 34, 106 + i * 3, 12 - (i % 3), 1, ink); R(g, 49, 106 + i * 3, 13 - (i * 2) % 5, 1, ink); }
  shape(g, [[66, 100, 9, 6]], '#f2c14e', '#2c1b10'); R(g, 67, 101, 7, 1, '#fde08a'); R(g, 69, 103, 3, 1, '#e98a2b'); // pencil case
  // --- right desk (sleeper) ---
  shape(g, [[283, 107, 18, 14]], '#f4ecd4', '#14233f'); R(g, 283, 107, 18, 2, '#345a9a'); R(g, 285, 111, 12, 1, '#cfe0ee'); R(g, 285, 114, 9, 1, '#cfe0ee');
  shape(g, [[307, 96, 8, 12]], '#e0675b', '#3a1a1a'); R(g, 308, 98, 6, 2, '#ffffff'); R(g, 308, 102, 6, 1, '#f2c14e'); // club tote of notes / thermos
  R(g, 308, 97, 1, 10, '#f09088');
}

// overlay: slate daylight tint + bottom calm vignette (drawn over everything but light pools)
function paintOv(g) {
  R(g, 0, 0, W, H, 'rgba(70,98,150,0.13)');
  for (let y = 126; y < H; y++) {
    const a = Math.min(0.5, 0.06 + (y - 126) / 54 * 0.45);
    for (let x = 0; x < W; x++) if (bay(x, y) < a) P(g, x, y, 'rgba(16,20,38,0.5)');
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, W - 1 - x) / 28; if (d < 1 && bay(x, y) > d * 1.2) P(g, x, y, 'rgba(16,20,38,0.22)');
  }
}

function pool(cx, cy, rx, ry, k) {
  const [c, g] = mk();
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (bay(x, y) - 0.5) * 0.18;
    if (d >= 1) continue;
    const lv = d < 0.4 ? 3 : d < 0.7 ? 2 : 1;
    P(g, x, y, `rgba(255,${190 + lv * 8},96,${(0.15 * lv * k).toFixed(3)})`);
  }
  return c;
}

const cache = {};
function build(hero) {
  const [bg, gb] = mk(), [fg, gf] = mk(), [ov, go] = mk();
  paintBg(gb, hero); paintFg(gf); paintOv(go);
  return { bg, fg, ov, poolHi: pool(138, 106, 62, 20, 1), poolLo: pool(138, 106, 58, 18, 0.8),
    side: (() => { const [c, g] = mk(); g.drawImage(pool(18, 108, 28, 12, 1), 0, 0); return c; })() };
}

const NPC_WRITER = { hairStyle: 'side', skin: '#d9a37c', skinShade: '#bd8560', hair: '#3b6cc4', hairLight: '#5b8be0', top: '#f2c14e', topShade: '#d19a2a', inner: '#f2c14e', bottom: '#333', bottomShade: '#222', shoes: '#fff', outline: '#241a1a' };
const NPC_SLEEPER = { hairStyle: 'topknot', skin: '#f2c9a8', skinShade: '#dba98a', hair: '#e8903a', hairLight: '#f4b068', top: '#3fa7a0', topShade: '#2a8a84', inner: '#3fa7a0', bottom: '#333', bottomShade: '#222', shoes: '#fff', outline: '#2a1a14' };

export default {
  id: 'final-exam',
  draw(ctx, { w = W, h = H, t = 0, hero }) {
    const pal = hero && hero.skin ? hero : heroFor(hero && hero.id);
    const key = pal.id || 'x';
    const L = cache[key] || (cache[key] = build(pal));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(L.bg, 0, 0);
    // clock hands
    const hands = () => {
      const cx = 160, cy = 25;
      const m = 57.5 / 60 * Math.PI * 2, hh = (11.96 / 12) * Math.PI * 2, s = Math.floor(t * 2) / 2 * (Math.PI / 30);
      line(ctx, cx, cy, cx + Math.round(Math.sin(hh) * 6), cy - Math.round(Math.cos(hh) * 6), '#17243e');
      line(ctx, cx + 1, cy, cx + 1 + Math.round(Math.sin(hh) * 6), cy - Math.round(Math.cos(hh) * 6), '#17243e');
      line(ctx, cx, cy, cx + Math.round(Math.sin(m) * 10), cy - Math.round(Math.cos(m) * 10), '#17243e');
      line(ctx, cx, cy, cx + Math.round(Math.sin(s) * 11), cy - Math.round(Math.cos(s) * 11), '#d8332f');
      R(ctx, cx - 1, cy - 1, 3, 3, '#17243e'); P(ctx, cx, cy, '#d8332f');
    };
    // proctor paces the aisle
    drawProctor(ctx, 249, 120, t);
    // NPCs
    const wr = Math.floor(t * 12);
    drawHero(ctx, 41, 62, NPC_WRITER, { chair: true, torso: 30, eyes: 'wide', mouth: 'o', blink: false, worry: true });
    const sb = Math.floor(t / 1.1) % 2;
    drawHero(ctx, 292, 80 + sb, NPC_SLEEPER, { chair: false, torso: 10, eyes: 'closed', mouth: 'o', worry: false });
    // protagonist
    const blink = (t % 3.7) < 0.13;
    const hx = 160, hy = 55;
    drawHero(ctx, hx, hy, pal, { eyes: 'down', blink, mouth: 'wobble', torso: 40 });
    // sweat drop
    const sd = Math.floor(t * 1.5) % 4;
    R(ctx, hx + 11, hy + 6 + sd, 2, 3, '#bfe3f7'); P(ctx, hx + 11, hy + 6 + sd, '#ffffff'); P(ctx, hx + 12, hy + 8 + sd, '#7fb5dd');
    ctx.drawImage(L.fg, 0, 0);
    // coffee steam
    const sp = Math.floor(t * 2) % 2;
    R(ctx, 129 + sp, 95, 1, 2, '#ffffff66'); R(ctx, 131 - sp, 92, 1, 2, '#ffffff44');
    // arms + gripped pencil (protagonist)
    const tr = (Math.floor(t * 7) % 3 === 0) ? 1 : 0;
    drawArm(ctx, hx - 13, hy + 20, 90, pal);
    shape(ctx, [[hx - 12, 89, 5, 6]], pal.top, pal.outline);
    shape(ctx, [[hx - 12, 95, 6, 5]], pal.skin, pal.outline); R(ctx, hx - 11, 99, 4, 1, pal.skinShade);
    // pencil
    const tipx = hx + 4 - tr, tipy = 108, topx = hx + 12, topy = 90;
    for (let i = 0; i <= 18; i++) {
      const s = i / 18, x = Math.round(topx + (tipx - topx) * s), y = Math.round(topy + (tipy - topy) * s);
      const c = s < 0.08 ? '#e8a3a8' : s < 0.14 ? '#b8b8c8' : s < 0.8 ? (i % 2 ? '#f2c230' : '#e0ac1c') : s < 0.93 ? '#e8c9a0' : '#3a3a48';
      R(ctx, x, y, 2, 1, c);
    }
    // writing hand (grips pencil)
    drawArm(ctx, hx + 9, hy + 20, 88, pal);
    shape(ctx, [[hx + 6, 88, 5, 5], [hx + 5, 92, 5, 4]], pal.top, pal.outline);
    R(ctx, hx + 9, 88, 1, 5, pal.topShade);
    shape(ctx, [[hx + 2, 94, 7, 6]], pal.skin, pal.outline);
    R(ctx, hx + 3, 96, 5, 1, pal.skinShade); P(ctx, hx + 1, 98 + tr, pal.skin); R(ctx, hx + 2, 99, 6, 1, pal.skinShade);
    P(ctx, hx + 7, 93, '#f2c230');
    // writer NPC arm scribbling
    const wx = Math.floor(Math.sin(wr * 2.1) * 2);
    drawArm(ctx, 28, 82, 100, NPC_WRITER); drawArm(ctx, 53, 82, 100, NPC_WRITER);
    shape(ctx, [[50 + wx, 100, 6, 4]], NPC_WRITER.skin, NPC_WRITER.outline);
    line(ctx, 59 + wx, 103, 53 + wx, 108 + (wr % 2), '#f2c230');
    R(ctx, 58 + (wr % 3), 98, 2, 1, '#ffffff99'); R(ctx, 61 - (wr % 2), 101, 3, 1, '#ffffff77'); // motion
    // sleeper NPC folded arms
    shape(ctx, [[279, 93 + sb, 26, 9]], NPC_SLEEPER.top, NPC_SLEEPER.outline); R(ctx, 280, 99 + sb, 24, 2, NPC_SLEEPER.topShade);
    R(ctx, 280, 94 + sb, 24, 1, '#ffffff22');
    shape(ctx, [[279, 98 + sb, 4, 4], [301, 98 + sb, 4, 4]], NPC_SLEEPER.skin, NPC_SLEEPER.outline);
    ctx.drawImage(L.ov, 0, 0);
    // rain on the arched windows
    for (let wi = 0; wi < WINS.length; wi++) {
      const win = WINS[wi];
      for (let i = 0; i < 14; i++) {
        const sx = win.x + 2 + Math.floor(hash(wi * 100 + i) * 36);
        const sp2 = 34 + hash(wi * 50 + i * 3) * 30;
        const y = Math.floor((t * sp2 + hash(wi * 7 + i * 13) * 80) % 70) - 6;
        for (let k = 0; k < 4; k++) if (inGlass(win, sx, y + k) && !glassMullion(win, sx, y + k)) P(ctx, sx, y + k, k < 2 ? '#c9dcef99' : '#e8f2fcbb');
      }
      for (let i = 0; i < 4; i++) { // slow beads
        const sx = win.x + 4 + Math.floor(hash(wi * 91 + i * 7) * 32);
        const y = Math.floor((t * (3 + i) + hash(wi * 13 + i * 5) * 60) % 64) - 4;
        for (let k = 0; k < 7; k++) if (inGlass(win, sx, y - k) && !glassMullion(win, sx, y - k)) P(ctx, sx, y - k, k ? '#9db6cf66' : '#f0f8ffcc');
      }
    }
    // lamp light (flicker)
    const fl = hash(Math.floor(t * 9)) > 0.86;
    ctx.drawImage(fl ? L.poolLo : L.poolHi, 0, 0);
    if (!fl) { R(ctx, 103, 81, 18, 2, '#ffe39a'); }
    ctx.drawImage(L.side, 0, 0);
    hands();
  },
};
