// Scene illustration: personal-project (dorm room, the gadget lights up green for the first time).
// Contract: see src/scenes/README-scenes.md. 320x180, integer fillRects only.
import { HERO } from '../hero.js';

const W = 320, H = 180;
const C = {
  wall: '#7b709f', wallL: '#8a80b0', wallD: '#5f5688', wallDD: '#4b4472',
  navy: '#2b3160', navyL: '#3e4580', cream: '#efe4cc', creamD: '#cdbf9f', creamDD: '#a89c82',
  wood: '#b8855a', woodD: '#8c5f42', woodL: '#d9a878', woodDD: '#6a4632',
  floor: '#86656b', floorD: '#735459', floorL: '#957378',
  warm: '#ffd98a', warmB: '#ffb85c',
  ink: '#241d38',
};

function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const A = (g, a, fn) => { g.globalAlpha = a; fn(); g.globalAlpha = 1; };
function rr(g, c, x, y, w, h) { R(g, c, x + 1, y, w - 2, h); R(g, c, x, y + 1, w, h - 2); }
function ell(g, c, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const hw = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.0001)) + 0.5);
    R(g, c, cx - hw, cy + dy, hw * 2 + 1, 1);
  }
}
function mix(a, b, k) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
function glow(g, color, cx, cy, rx, ry, steps, a) {
  g.fillStyle = color; g.globalAlpha = a;
  for (let s = 0; s < steps; s++) {
    const f = 1 - s / steps;
    const rxx = Math.round(rx * f), ryy = Math.max(1, Math.round(ry * f));
    for (let dy = -ryy; dy <= ryy; dy++) {
      const hw = Math.floor(rxx * Math.sqrt(1 - (dy * dy) / (ryy * ryy)) + 0.5);
      g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }
  g.globalAlpha = 1;
}
function tree(g, x, baseY, h, c1, c2) {
  for (let i = 0; i < h; i++) {
    const w = 1 + Math.floor((i / h) * 12) + (i % 3 === 2 ? 1 : 0);
    R(g, i % 4 < 2 ? c1 : c2, x - (w >> 1), baseY - h + i, w, 1);
  }
  R(g, '#3a2a2a', x - 1, baseY, 2, 3);
}

// ---------------------------------------------------------------- static layers
let back = null, front = null;

function paintBack() {
  const c = canvas(), g = c.getContext('2d');
  // wall
  R(g, C.wall, 0, 0, W, 88);
  for (let x = 0; x < W; x += 12) R(g, C.wallL, x, 0, 1, 76);
  for (let x = 6; x < W; x += 12) R(g, C.wallD, x, 0, 1, 76);
  A(g, 0.35, () => R(g, C.wallDD, 0, 0, W, 6));
  A(g, 0.2, () => R(g, C.wallDD, 0, 6, W, 4));
  // wainscot
  R(g, C.cream, 0, 74, W, 2);
  R(g, C.navy, 0, 76, W, 10);
  for (let x = 0; x < W; x += 16) R(g, C.navyL, x, 78, 1, 6);
  R(g, C.creamD, 0, 86, W, 2);
  // floor
  R(g, C.floor, 0, 88, W, H - 88);
  for (let y = 90, r = 0; y < H; y += 7, r++) {
    R(g, C.floorD, 0, y, W, 1);
    for (let x = (r % 2) * 22; x < W; x += 44) R(g, C.floorD, x, y, 1, 7);
  }
  for (let y = 91; y < H; y += 14) for (let x = 5; x < W; x += 37) R(g, C.floorL, (x + y) % W, y, 6, 1);
  // rug (calm, low contrast, sits in the bottom area)
  R(g, '#6f6490', 54, 122, 226, 56);
  R(g, '#9488b8', 58, 125, 218, 50);
  R(g, '#7d72a4', 64, 130, 206, 40);
  for (let x = 66; x < 268; x += 10) R(g, '#a99ccb', x, 134, 4, 1);
  for (let x = 71; x < 268; x += 10) R(g, '#a99ccb', x, 160, 4, 1);
  R(g, '#7d72a4', 58, 125, 218, 1);

  // ---- window with rain (left)
  R(g, C.creamDD, 9, 11, 70, 58);
  R(g, C.cream, 10, 12, 68, 54);
  for (let i = 0; i < 8; i++) R(g, i % 2 ? '#5b6a9c' : '#56649a', 13, 15 + i * 6, 62, 6);
  for (let i = 0; i < 8; i++) A(g, 0.5, () => R(g, '#8f92c2', 13, 15 + i * 6 + 3, 62, 3));
  // far cream-stone hall with lit windows
  R(g, '#9d98b4', 46, 38, 26, 25);
  R(g, '#b4aec4', 46, 38, 26, 2);
  R(g, C.navy, 44, 34, 30, 4);
  R(g, C.navy, 54, 28, 10, 6);
  for (let x = 49; x < 70; x += 6) for (let y = 43; y < 60; y += 7) R(g, ((x + y) % 4 === 0) ? C.warm : '#7a7aa6', x, y, 3, 4);
  // evergreens
  tree(g, 22, 61, 30, '#1f3a45', '#27505a');
  tree(g, 35, 62, 22, '#23444e', '#2d5c62');
  tree(g, 64, 63, 36, '#1b3541', '#244a55');
  tree(g, 77 - 4, 63, 20, '#23444e', '#2d5c62');
  R(g, '#2c3a4a', 13, 62, 62, 1);
  // mullions
  R(g, C.cream, 43, 12, 3, 54);
  R(g, C.cream, 10, 38, 68, 3);
  R(g, C.creamD, 45, 12, 1, 54);
  // sill + plant
  R(g, C.cream, 6, 66, 76, 4);
  R(g, C.creamDD, 6, 70, 76, 1);
  R(g, '#d7765f', 14, 60, 9, 6);
  R(g, '#a85846', 14, 64, 9, 2);
  R(g, '#4f9a5a', 15, 55, 2, 5); R(g, '#6ab870', 18, 53, 2, 7); R(g, '#4f9a5a', 21, 56, 2, 4);
  // static glass streaks
  A(g, 0.45, () => { R(g, '#cfd6f5', 20, 20, 1, 9); R(g, '#cfd6f5', 55, 22, 1, 12); R(g, '#cfd6f5', 66, 43, 1, 8); R(g, '#cfd6f5', 30, 44, 1, 6); });
  R(g, '#e3e8ff', 20, 29, 1, 1); R(g, '#e3e8ff', 55, 34, 1, 1);
  A(g, 0.5, () => { R(g, '#fff', 15, 17, 2, 1); R(g, '#fff', 14, 18, 1, 5); });

  // ---- sketches pinned on the wall (right)
  const sheet = (x, y, w, h, tilt) => {
    R(g, C.wallDD, x + 1, y + 1, w, h);
    R(g, C.cream, x, y, w, h);
    R(g, C.creamD, x, y + h - 1, w, 1);
    return tilt;
  };
  sheet(214, 24, 30, 28);
  R(g, C.navy, 218, 30, 12, 9); R(g, C.cream, 219, 31, 10, 7); R(g, C.navy, 223, 26, 1, 4); R(g, C.navy, 222, 25, 3, 1);
  R(g, '#3f9a96', 221, 33, 5, 2);
  R(g, C.navy, 232, 33, 8, 1); R(g, C.navy, 238, 32, 1, 3); R(g, C.navy, 218, 43, 20, 1); R(g, C.navy, 218, 46, 14, 1);
  sheet(248, 32, 28, 28);
  R(g, C.navy, 252, 38, 8, 8); R(g, C.cream, 253, 39, 6, 6);
  R(g, '#d7765f', 253, 39, 6, 1); R(g, '#d7765f', 253, 44, 6, 1);
  R(g, C.navy, 262, 41, 9, 1); R(g, C.navy, 269, 40, 1, 3); R(g, C.navy, 252, 50, 18, 1); R(g, C.navy, 252, 53, 12, 1);
  // crossed out
  R(g, '#d7765f', 251, 37, 1, 1); R(g, '#d7765f', 252, 38, 1, 1);
  sheet(280, 22, 28, 26);
  R(g, C.navy, 284, 28, 10, 1); R(g, C.navy, 289, 28, 1, 8); R(g, C.navy, 284, 36, 10, 1);
  R(g, '#e8b94a', 296, 29, 8, 8); R(g, C.cream, 297, 30, 6, 6); R(g, '#e8b94a', 299, 32, 2, 2);
  R(g, C.navy, 284, 41, 18, 1);
  // sticky notes + pins
  R(g, '#f2a0c0', 246, 24, 7, 7); R(g, '#d885a5', 246, 30, 7, 1); R(g, C.navy, 248, 26, 4, 1);
  R(g, '#f6dc6a', 280, 52, 7, 7); R(g, '#d8bb4c', 280, 58, 7, 1); R(g, C.navy, 282, 54, 3, 1);
  R(g, '#9fe0c0', 214, 56, 7, 7); R(g, '#7bbfa0', 214, 62, 7, 1); R(g, C.navy, 216, 58, 3, 1);
  for (const [px, py, pc] of [[228, 25, '#d7765f'], [262, 33, '#3f9a96'], [293, 23, '#e8b94a'], [249, 25, '#fff']]) R(g, pc, px, py, 2, 2);

  // ---- pennant garland (club props)
  for (let x = 96; x <= 206; x++) {
    const u = (x - 96) / 110;
    R(g, C.navy, x, 22 + Math.round(4 * Math.sin(Math.PI * u)), 1, 1);
  }
  const pc = ['#d7765f', '#e8b94a', '#3f9a96', C.cream, '#9d8ac4', '#d7765f'];
  for (let i = 0, x = 101; x < 204; x += 16, i++) {
    const u = (x - 96) / 110, y = 22 + Math.round(4 * Math.sin(Math.PI * u)) + 1;
    for (let k = 0; k < 8; k++) R(g, pc[i % pc.length], x + (k >> 1), y + k, 8 - k, 1);
  }

  // ---- bed (left)
  R(g, C.woodDD, 82, 82, 6, 48);
  R(g, C.wood, 83, 82, 4, 46);
  R(g, C.woodL, 83, 82, 1, 46);
  // pillow
  rr(g, C.ink, 8, 77, 34, 14); rr(g, C.cream, 9, 78, 32, 12);
  R(g, C.creamD, 10, 87, 30, 2); R(g, C.creamDD, 14, 83, 12, 1); R(g, C.creamD, 28, 81, 8, 1);
  // plush duck
  R(g, C.ink, 46, 80, 10, 9); R(g, '#f4d95a', 47, 81, 8, 7); R(g, '#e9a63a', 52, 84, 4, 2); R(g, C.ink, 49, 83, 1, 1);
  // quilt
  const qc = ['#d7665a', '#e8b94a', '#3f9a96', C.cream, '#e58fb0', '#4b5192'];
  R(g, C.ink, 0, 88, 86, 42);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 11; i++) {
    const col = qc[(i * 5 + j * 7 + ((i * j) % 4)) % 6];
    const px = i * 8 - (j % 2) * 4, py = 90 + j * 6;
    R(g, col, px, py, 8, 6);
    R(g, mix(col, '#2b2450', 0.3), px, py + 5, 8, 1);
    R(g, mix(col, '#2b2450', 0.3), px + 7, py, 1, 6);
    R(g, mix(col, '#ffffff', 0.22), px + 1, py, 3, 1);
  }
  R(g, '#3a3366', 0, 126, 86, 4);
  R(g, '#5a5090', 0, 125, 86, 1);
  // rumples
  A(g, 0.38, () => {
    R(g, '#2b2450', 6, 100, 10, 1); R(g, '#2b2450', 15, 101, 8, 1); R(g, '#2b2450', 40, 96, 14, 1);
    R(g, '#2b2450', 52, 97, 6, 1); R(g, '#2b2450', 24, 112, 16, 1); R(g, '#2b2450', 38, 113, 8, 1);
    R(g, '#2b2450', 62, 108, 12, 1); R(g, '#2b2450', 3, 116, 8, 1); R(g, '#2b2450', 56, 119, 18, 1);
    R(g, '#2b2450', 12, 92, 1, 4); R(g, '#2b2450', 70, 92, 1, 5);
  });
  A(g, 0.3, () => {
    R(g, '#fff', 7, 99, 8, 1); R(g, '#fff', 41, 95, 12, 1); R(g, '#fff', 25, 111, 14, 1); R(g, '#fff', 63, 107, 10, 1);
    R(g, '#fff', 57, 118, 14, 1); R(g, '#fff', 4, 115, 6, 1);
  });
  // floor corner of the quilt hanging down
  R(g, '#3a3366', 0, 130, 86, 2); A(g, 0.3, () => R(g, C.wallDD, 0, 132, 90, 3));

  // chair behind the hero (teal/navy back)
  rr(g, C.ink, 148, 70, 54, 26); rr(g, C.navyL, 149, 71, 52, 25);
  R(g, C.navy, 149, 88, 52, 8); R(g, '#5b63a5', 151, 72, 48, 1);

  // lavender vignette
  A(g, 0.25, () => { R(g, C.wallDD, 0, 0, 4, 130); R(g, C.wallDD, 316, 0, 4, 130); });
  A(g, 0.12, () => { R(g, C.wallDD, 0, 0, 10, 130); R(g, C.wallDD, 310, 0, 10, 130); });

  // fairy light wire (bulbs animate in the dynamic layer)
  for (let x = 0; x < W; x++) {
    const u = (x % 107) / 107;
    R(g, C.ink, x, 5 + Math.round(8 * Math.sin(Math.PI * u)), 1, 1);
  }
  return c;
}

const BULBS = [];
for (let x = 10; x < W; x += 15) {
  const u = (x % 107) / 107;
  BULBS.push([x, 6 + Math.round(8 * Math.sin(Math.PI * u))]);
}
const BULB_COL = [C.warm, '#ff9a7a', C.warm, '#fff0b8', C.warmB];

function paintFront() {
  const c = canvas(), g = c.getContext('2d');
  // under-desk interior shadow + floor shadow
  R(g, C.wallDD, 104, 108, 202, 24);
  A(g, 0.28, () => R(g, C.ink, 104, 108, 202, 24));
  A(g, 0.35, () => { R(g, C.wallDD, 100, 132, 214, 4); R(g, C.wallDD, 106, 136, 200, 2); });
  // desk legs
  R(g, C.woodDD, 98, 104, 7, 28); R(g, C.wood, 99, 104, 5, 28); R(g, C.woodL, 99, 104, 1, 28);
  R(g, C.woodDD, 306, 104, 7, 28); R(g, C.wood, 307, 104, 5, 28); R(g, C.woodL, 307, 104, 1, 28);
  // back stretcher
  R(g, C.woodD, 105, 118, 200, 2);
  // desk top (3/4: top surface then front apron)
  R(g, C.woodDD, 94, 91, 222, 18);
  R(g, C.wood, 95, 92, 220, 12);
  for (let x = 98; x < 312; x += 23) R(g, C.woodD, x, 94 + (x % 3) * 3, 8, 1);
  R(g, C.woodL, 95, 92, 220, 1);
  R(g, C.woodD, 95, 104, 220, 4);
  R(g, C.woodDD, 95, 108, 220, 1);
  R(g, C.woodL, 95, 104, 220, 1);
  // drawer handle
  R(g, C.creamD, 196, 105, 8, 2);

  // laptop (lid back toward us, stickers)
  R(g, C.ink, 108, 76, 42, 25);
  R(g, '#4a4f86', 109, 77, 40, 23);
  R(g, '#3b4075', 109, 77, 40, 2);
  R(g, '#e8b94a', 114, 82, 6, 6); R(g, '#d7665a', 122, 85, 7, 5); R(g, '#3f9a96', 132, 81, 6, 7);
  R(g, C.cream, 140, 86, 5, 5); R(g, '#9d8ac4', 116, 91, 8, 4); R(g, '#e58fb0', 130, 92, 6, 4);
  R(g, C.cream, 128, 78, 2, 2);
  R(g, '#5c6199', 109, 77, 1, 23);
  R(g, C.ink, 105, 100, 48, 5);
  R(g, '#a79fc4', 106, 100, 46, 3);
  R(g, '#cfc8e4', 106, 100, 46, 1);
  // laptop screen glow bleeds on the desk (cool)
  A(g, 0.15, () => R(g, '#9fc8ff', 110, 103, 38, 1));

  // loose wires from gadget to laptop + a dangling loop
  const wire = (pts, col) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= n; k++) R(g, col, Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), 1, 1);
    }
  };
  wire([[153, 101], [156, 99], [159, 99]], '#d7665a');
  wire([[152, 103], [156, 102], [160, 102], [163, 101]], '#e8b94a');
  wire([[150, 102], [154, 99], [158, 101], [161, 100]], '#4aa6e0');
  wire([[188, 100], [194, 99], [198, 101], [201, 103], [203, 108], [203, 112], [201, 114]], '#e8b94a');
  wire([[188, 102], [193, 103], [196, 102]], '#d7665a');
  R(g, '#d7665a', 200, 114, 3, 2); R(g, C.ink, 200, 116, 3, 1);
  // alligator clip on laptop
  R(g, '#9fa6c8', 150, 98, 3, 3);

  // soldering iron on its stand
  R(g, C.ink, 206, 98, 10, 5); R(g, '#555b88', 207, 98, 8, 3);
  R(g, '#8a90b8', 209, 93, 1, 5); R(g, '#3a3f6b', 210, 90, 2, 8);
  R(g, '#d7665a', 211, 90, 1, 8);
  // sketch pile + pencil
  R(g, C.ink, 220, 98, 27, 7); R(g, C.cream, 221, 97, 25, 6); R(g, C.creamD, 221, 102, 25, 1);
  R(g, C.cream, 224, 94, 20, 5); R(g, C.navy, 227, 96, 12, 1); R(g, C.navy, 230, 98, 8, 1);
  R(g, '#e8b94a', 230, 94, 14, 2); R(g, '#d7665a', 243, 94, 2, 2); R(g, C.ink, 229, 94, 1, 2);
  // crumpled paper ball
  rr(g, C.ink, 251, 98, 9, 7); rr(g, C.cream, 252, 98, 7, 6); R(g, C.creamD, 254, 101, 3, 1); R(g, C.creamDD, 253, 99, 1, 2);
  // mug
  R(g, C.ink, 268, 93, 12, 11); R(g, '#d7765f', 269, 94, 10, 9); R(g, '#e89a84', 269, 94, 2, 9); R(g, '#a85846', 269, 102, 10, 1);
  R(g, C.ink, 279, 96, 3, 5); R(g, C.ink, 280, 97, 1, 3);
  R(g, '#6a4632', 270, 94, 8, 1);
  // plant
  R(g, C.ink, 293, 96, 11, 9); R(g, '#8fb0a8', 294, 97, 9, 7); R(g, '#6e8f87', 294, 102, 9, 2);
  R(g, '#4f9a5a', 295, 88, 2, 9); R(g, '#6ab870', 298, 85, 2, 12); R(g, '#4f9a5a', 301, 89, 2, 8); R(g, '#6ab870', 292, 92, 3, 2);
  // tape roll + screwdriver near laptop
  R(g, '#e8b94a', 160, 95, 1, 1);
  R(g, C.ink, 256, 92, 10, 3); R(g, '#4aa6e0', 257, 93, 3, 1); R(g, '#c9c3e0', 260, 93, 5, 1);

  // recycling bin under the desk with the two failed versions
  // failed v1: scorched box, bent antenna, burnt wires
  R(g, C.ink, 232, 106, 17, 13); R(g, '#7a6b5a', 233, 107, 15, 11);
  R(g, '#2f2a30', 233, 107, 15, 4); R(g, '#1c1820', 236, 108, 5, 2);
  R(g, '#a89270', 233, 112, 15, 6); R(g, C.ink, 238, 114, 4, 1);
  R(g, C.ink, 244, 100, 1, 8); R(g, C.ink, 244, 100, 4, 1); R(g, C.ink, 247, 100, 1, 3);
  R(g, '#d7665a', 235, 104, 1, 4); R(g, '#d7665a', 236, 103, 2, 1);
  // failed v2: cracked, tilted, dead red LED, dangling wire
  R(g, C.ink, 246, 110, 16, 11); R(g, '#8fa0bf', 247, 111, 14, 9); R(g, '#6a7a9a', 247, 117, 14, 3);
  R(g, C.ink, 252, 111, 1, 3); R(g, C.ink, 253, 114, 2, 1); R(g, C.ink, 255, 115, 1, 3);
  R(g, '#5a2a30', 258, 112, 2, 2); R(g, '#e8b94a', 249, 112, 2, 1);
  R(g, '#4aa6e0', 261, 113, 1, 6); R(g, '#4aa6e0', 262, 118, 1, 4);
  // bin body
  R(g, C.ink, 230, 118, 34, 15);
  R(g, '#6fa0c8', 231, 119, 32, 13);
  R(g, '#5a88b0', 231, 128, 32, 4);
  for (let x = 235; x < 262; x += 6) R(g, '#8abbe0', x, 120, 1, 11);
  R(g, '#7ad09a', 231, 124, 32, 2); R(g, '#4aa876', 231, 126, 32, 1);
  R(g, C.ink, 228, 116, 38, 3); R(g, '#90c4e8', 229, 117, 36, 1);
  // crumpled paper by the bin
  rr(g, C.ink, 268, 128, 8, 6); rr(g, C.cream, 269, 128, 6, 5); R(g, C.creamD, 271, 130, 2, 1);
  rr(g, C.ink, 222, 130, 7, 5); rr(g, C.cream, 223, 130, 5, 4);
  return c;
}

// ---------------------------------------------------------------- the protagonist
// (x = centre, y = top of head). `k` = how much green gadget light falls on them.
function drawHero(g, x, y, hero, t, k, pose) {
  const O = hero.outline;
  const G = '#b8ffc8';
  const skin = mix(hero.skin, G, k * 0.4), skinS = mix(hero.skinShade, G, k * 0.35);
  const top = mix(hero.top, G, k * 0.35), topS = mix(hero.topShade, G, k * 0.25), inner = mix(hero.inner, G, k * 0.4);
  const hair = mix(hero.hair, '#6fe0a0', k * 0.18), hairL = mix(hero.hairLight, '#a8ffc0', k * 0.55);
  const rim = mix(hero.skin, '#e6ffe8', 0.6 * k + 0.2);
  const part = (px, py, w, h, c) => { rr(g, O, px - 1, py - 1, w + 2, h + 2); rr(g, c, px, py, w, h); };
  const style = hero.hairStyle;
  const bl = pose.blink;

  // body: hunched torso (arms are drawn separately, over the desk)
  part(x - 11, y + 17, 22, 18, top);
  R(g, topS, x - 11, y + 29, 22, 6);
  R(g, topS, x - 11, y + 17, 3, 12);
  R(g, mix(top, '#ffffff', 0.18), x + 8, y + 18, 2, 10);
  R(g, inner, x - 3, y + 17, 6, 18);
  R(g, mix(inner, '#000000', 0.15), x - 3, y + 17, 1, 18);
  if (hero.id === 'lavender') { R(g, '#efe9fa', x - 3, y + 23, 1, 5); R(g, '#efe9fa', x + 2, y + 23, 1, 5); }
  R(g, skinS, x - 3, y + 16, 6, 2);

  // back hair
  if (style === 'long') { part(x - 11, y - 1, 22, 24, hair); R(g, hairL, x - 9, y + 12, 1, 8); }
  if (style === 'curly') {
    part(x - 14, y - 3, 8, 13, hair); part(x + 6, y - 3, 8, 13, hair); part(x - 9, y - 7, 18, 9, hair);
    part(x - 13, y + 8, 5, 6, hair); part(x + 8, y + 8, 5, 6, hair);
  }
  if (style === 'topknot') { part(x - 4, y - 9, 8, 8, hair); R(g, hairL, x - 3, y - 8, 3, 2); }

  // head
  part(x - 9, y + 1, 18, 16, skin);
  R(g, skinS, x - 8, y + 16, 16, 1);
  R(g, skin, x - 10, y + 8, 1, 4); R(g, O, x - 11, y + 8, 1, 4); R(g, O, x + 10, y + 8, 1, 4); R(g, skin, x + 9, y + 8, 1, 4);

  // hair front
  if (style === 'long') {
    R(g, hair, x - 9, y + 1, 18, 7); R(g, hairL, x - 7, y + 2, 5, 1); R(g, hairL, x + 1, y + 3, 5, 1);
    R(g, hair, x - 10, y + 8, 3, 11); R(g, hair, x + 7, y + 8, 3, 11);
    R(g, skin, x - 2, y + 7, 2, 1); R(g, skin, x + 4, y + 7, 1, 1);
    R(g, O, x - 9, y + 8, 18, 1);
    R(g, hair, x - 9, y + 8, 18, 0);
  }
  if (style === 'messy') {
    part(x - 10, y - 2, 20, 8, hair);
    for (const [sx, sy, sw, sh] of [[-8, -5, 3, 3], [-3, -6, 3, 4], [2, -5, 3, 3], [6, -4, 3, 3]]) part(x + sx, y + sy, sw, sh, hair);
    R(g, hair, x - 10, y + 1, 20, 5);
    R(g, hair, x - 9, y + 6, 12, 2); R(g, hair, x - 9, y + 8, 5, 1); R(g, hair, x + 3, y + 6, 4, 1); R(g, hair, x + 7, y + 6, 2, 3);
    R(g, hair, x - 10, y + 6, 2, 4); R(g, hair, x + 8, y + 6, 2, 4);
    R(g, hairL, x - 6, y - 1, 6, 1); R(g, hairL, x - 3, y + 2, 7, 1); R(g, hairL, x + 3, y, 3, 1);
  }
  if (style === 'curly') {
    part(x - 11, y - 3, 22, 8, hair);
    for (let i = 0; i < 5; i++) part(x - 9 + i * 4, y + 3 + (i % 2), 4, 3, hair);
    R(g, hair, x - 10, y + 1, 20, 3);
    R(g, hair, x - 10, y + 5, 2, 5); R(g, hair, x + 8, y + 5, 2, 5);
    for (const [px, py] of [[-8, -2], [-3, -4], [3, -2], [7, 1], [-6, 3], [1, 4], [-10, 5], [9, 6]]) R(g, hairL, x + px, y + py, 2, 1);
  }
  if (style === 'side') {
    part(x - 10, y - 2, 20, 8, hair);
    R(g, hair, x - 10, y + 1, 20, 5);
    R(g, hair, x - 9, y + 6, 14, 1); R(g, hair, x - 9, y + 7, 8, 1); R(g, hair, x + 5, y + 6, 4, 2); R(g, hair, x + 7, y + 8, 2, 1);
    R(g, hair, x - 10, y + 6, 2, 4); R(g, hair, x + 8, y + 6, 2, 4);
    R(g, hairL, x - 6, y - 1, 8, 1); R(g, hairL, x - 2, y + 2, 7, 1);
    R(g, O, x - 1, y - 2, 1, 3);
    R(g, hair, x - 6, y - 3, 2, 1); R(g, hair, x + 3, y - 3, 3, 1);
  }
  if (style === 'topknot') {
    part(x - 10, y - 2, 20, 8, hair);
    R(g, hair, x - 10, y + 1, 20, 5);
    R(g, hair, x - 9, y + 6, 18, 1); R(g, hair, x - 9, y + 7, 4, 1); R(g, hair, x + 5, y + 7, 4, 1);
    R(g, hair, x - 10, y + 6, 2, 4); R(g, hair, x + 8, y + 6, 2, 4);
    R(g, hairL, x - 6, y - 1, 7, 1); R(g, hairL, x - 2, y + 3, 6, 1);
    R(g, '#d7665a', x - 5, y - 3, 10, 2); R(g, O, x - 5, y - 4, 10, 1);
    R(g, hair, x - 4, y - 9, 8, 6);
  }

  // face (eyes look down at the gadget, brows up, big grin)
  const ey = y + 9 + pose.look;
  if (bl) { R(g, O, x - 6, ey + 1, 3, 1); R(g, O, x + 3, ey + 1, 3, 1); }
  else {
    R(g, O, x - 6, ey, 3, 4); R(g, O, x + 3, ey, 3, 4);
    R(g, '#eafff0', x - 5, ey, 1, 1); R(g, '#eafff0', x + 4, ey, 1, 1);
    R(g, '#8affb0', x - 5, ey + 2, 1, 1); R(g, '#8affb0', x + 4, ey + 2, 1, 1);
  }
  R(g, hair, x - 7, y + 6 + (style === 'long' ? 3 : 0) - 0, 0, 0);
  R(g, mix(hair, O, 0.4), x - 7, ey - 2, 4, 1); R(g, mix(hair, O, 0.4), x + 3, ey - 2, 4, 1);
  R(g, '#f29a9a', x - 8, y + 12, 2, 2); R(g, '#f29a9a', x + 6, y + 12, 2, 2);
  R(g, '#5a2a30', x - 3, y + 13, 6, 3); R(g, '#f2f2e8', x - 3, y + 13, 6, 1); R(g, '#e8757f', x - 1, y + 15, 3, 1);
  R(g, O, x - 4, y + 12, 1, 1); R(g, O, x + 4, y + 12, 1, 1);
  // green rim light on cheeks/chin/nose
  R(g, rim, x - 7, y + 14, 2, 1); R(g, rim, x + 5, y + 14, 2, 1); R(g, rim, x, y + 11, 1, 1); R(g, rim, x - 2, y + 16, 5, 1);
}

function drawArm(g, hero, k, x0, y0, x1, y1, hx) {
  const O = hero.outline, G = '#b8ffc8';
  const top = mix(hero.top, G, k * 0.3), skin = mix(hero.skin, G, k * 0.45);
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const px = Math.round(x0 + ((x1 - x0) * i) / n), py = Math.round(y0 + ((y1 - y0) * i) / n);
    R(g, O, px - 3, py - 1, 7, 4);
  }
  for (let i = 0; i <= n; i++) {
    const px = Math.round(x0 + ((x1 - x0) * i) / n), py = Math.round(y0 + ((y1 - y0) * i) / n);
    R(g, top, px - 2, py, 5, 2);
  }
  R(g, O, hx - 2, y1 - 1, 5, 5); R(g, skin, hx - 1, y1, 3, 3); R(g, mix(skin, '#ffffff', 0.35), hx - 1, y1, 3, 1);
}

// ---------------------------------------------------------------- gadget (dynamic: lights pulse)
function drawGadget(g, t, cx, by) {
  const p = 0.5 + 0.5 * Math.sin(t * 5);
  // cardboard / tape body
  R(g, C.ink, cx - 13, by - 14, 26, 15);
  R(g, '#c9a273', cx - 12, by - 13, 24, 13);
  R(g, '#e2bf90', cx - 12, by - 13, 24, 3);
  R(g, '#a58057', cx - 12, by - 3, 24, 3);
  R(g, '#f1e8c8', cx - 12, by - 9, 4, 3); R(g, '#f1e8c8', cx + 7, by - 5, 5, 3);
  // screen
  R(g, C.ink, cx - 8, by - 12, 16, 9);
  R(g, mix('#3fd070', '#d8ffd8', p * 0.5), cx - 7, by - 11, 14, 7);
  R(g, '#e8ffe8', cx - 7, by - 11, 14, 1);
  R(g, '#1c6a3a', cx - 5, by - 7, 2, 1); R(g, '#1c6a3a', cx - 4, by - 6, 2, 1); R(g, '#1c6a3a', cx - 2, by - 7, 1, 1);
  R(g, '#1c6a3a', cx - 1, by - 8, 1, 1); R(g, '#1c6a3a', cx, by - 9, 1, 1); R(g, '#1c6a3a', cx + 1, by - 10, 2, 1);
  // LEDs
  const on = (i) => ((t * 6 + i) | 0) % 3 !== 0;
  for (let i = 0; i < 3; i++) R(g, on(i) ? '#b8ffc8' : '#2f8f5a', cx - 11 + i * 3, by - 2, 2, 1);
  R(g, '#e8ffe8', cx + 8, by - 3, 2, 2);
  // antenna with bulb
  R(g, C.ink, cx + 6, by - 20, 1, 7); R(g, C.ink, cx + 5, by - 22, 3, 3);
  R(g, mix('#5fe08a', '#e8ffe8', p), cx + 6, by - 21, 1, 1);
  // toy propeller / tape bit sticking out left
  R(g, '#d7665a', cx - 15, by - 8, 3, 2); R(g, C.ink, cx - 16, by - 9, 1, 4);
}

// ---------------------------------------------------------------- scene
export default {
  id: 'personal-project',
  draw(ctx, { w = W, h = H, t = 0, hero = HERO } = {}) {
    if (!back) { back = paintBack(); front = paintFront(); }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(back, 0, 0);

    // rain on the window glass
    for (let i = 0; i < 16; i++) {
      const x = 14 + ((i * 29) % 60);
      const y = 16 + Math.floor((t * (34 + (i % 4) * 8) + i * 11) % 46);
      A(ctx, 0.75, () => { R(ctx, '#c4cdf2', x, y, 1, 3); });
    }
    A(ctx, 0.5, () => { for (let i = 0; i < 4; i++) R(ctx, '#e3e8ff', 18 + ((i * 17) % 50), 16 + Math.floor((t * 9 + i * 14) % 46), 1, 2); });

    // fairy lights (warm twinkle) + warm wash
    BULBS.forEach(([x, y], i) => {
      const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7);
      A(ctx, 0.08 + 0.1 * tw, () => ell(ctx, C.warmB, x, y + 1, 7, 6));
      R(ctx, C.ink, x, y + 1, 1, 1);
      R(ctx, BULB_COL[i % BULB_COL.length], x - 1, y + 2, 2, 3);
      R(ctx, '#fff6d0', x - 1, y + 2, 1, 1);
    });

    // gadget glow spills over the wall + chair
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    const gx = 175, gy = 94;
    glow(ctx, '#2fe070', gx, gy - 12, 112, 66, 7, 0.06 + 0.02 * pulse);
    glow(ctx, '#7dffa6', gx, gy - 10, 56, 34, 5, 0.06 + 0.02 * pulse);

    // protagonist
    const k = 0.62 + 0.14 * pulse;
    const cyc = t % 3.4;
    const bounce = Math.sin(t * 6) > 0.8 ? -1 : 0;
    ctx.save(); ctx.translate(175, 40 + bounce * 2); ctx.scale(2, 2);
    drawHero(ctx, 0, 0, hero, t, k, { blink: cyc > 3.2 && cyc < 3.34, look: 1 });
    ctx.restore();

    // desk and everything on it
    ctx.drawImage(front, 0, 0);

    // green light on the desk surface
    glow(ctx, '#6dff9a', gx, 100, 70, 10, 5, 0.14 + 0.04 * pulse);
    glow(ctx, '#d8ffe0', gx, 99, 30, 5, 3, 0.12 + 0.05 * pulse);

    // arms + hands cupping the gadget
    ctx.save(); ctx.translate(175, 40); ctx.scale(2, 2);
    drawArm(ctx, hero, k, -8, 19, -8, 24, -8);
    drawArm(ctx, hero, k, 8, 19, 8, 24, 8);
    ctx.restore();

    drawGadget(ctx, t, 175, 102);

    // sparks drifting up
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.9 + i * 0.37) % 1;
      const sx = 165 + ((i * 7) % 22) + Math.round(Math.sin(t * 3 + i) * 2);
      const sy = 86 - Math.floor(ph * 22);
      A(ctx, 1 - ph, () => R(ctx, i % 2 ? '#e8ffe8' : '#7dffa6', sx, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1));
    }
    // starburst ticks around the gadget
    const burst = Math.sin(t * 5) > 0;
    A(ctx, 0.9, () => {
      const col = burst ? '#e8ffe8' : '#7dffa6';
      R(ctx, col, 148, 82, 3, 1); R(ctx, col, 200, 82, 3, 1);
      R(ctx, col, 152, 76, 1, 3); R(ctx, col, 198, 76, 1, 3);
      R(ctx, col, 143, 92, 2, 1); R(ctx, col, 206, 92, 2, 1);
    });

    // iron tip glow + mug steam + sad little smoke from failed v1
    R(ctx, Math.sin(t * 3) > 0 ? '#ff9a4a' : '#e8603a', 210, 89, 2, 1);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.5 + i * 0.33) % 1;
      A(ctx, 0.5 * (1 - ph), () => R(ctx, '#efe9fa', 272 + Math.round(Math.sin(t * 2 + i * 2) * 1) + i * 2, 90 - Math.floor(ph * 10), 1, 2));
      A(ctx, 0.45 * (1 - ph), () => R(ctx, '#9a90b0', 238 + Math.round(Math.sin(t * 1.5 + i) * 1), 103 - Math.floor(ph * 8), 2, 2));
    }

    // soft lavender room shade over the lower area to keep it calm for dialogue
    A(ctx, 0.18, () => R(ctx, C.wallDD, 0, 132, W, H - 132));
    if (w !== W || h !== H) { /* fixed 320x180 art */ }
  },
};
