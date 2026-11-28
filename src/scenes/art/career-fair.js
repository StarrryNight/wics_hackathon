// Scene illustration: CAREER FAIR - Alumni Centre atrium. Protagonist hands a resume to a recruiter.
// 320x180, integer fillRects only. Static art pre-rendered once; rain, balloon, sweat, blink animate.
import { FACE } from '../hero.js';

const W = 320, H = 180;
const C = {
  stone: '#eadfc4', stoneD: '#d6c8a6', stoneL: '#f5eed8', timber: '#80532f', timberD: '#583820', timberL: '#a5703f',
  navy: '#222f52', navyL: '#34457a', teal: '#2f9a96', tealL: '#52bdb5', tealD: '#217471',
  floor: '#f1e6c9', floorD: '#e2d4b0', floorL: '#faf2da',
  ruby: '#a3263f', rubyL: '#c9475c', emer: '#1f7a54', emerL: '#3fa073', sapph: '#2a4fa0', sappL: '#4f78cc',
  ameth: '#6a3d9a', amethL: '#8e63bd', gold: '#e3ac30', goldL: '#f6d36a', white: '#fbf8ef', ol: '#2a1f2e',
};
const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
const OB = (c, ol, fill, x, y, w, h) => { R(c, ol, x - 1, y - 1, w + 2, h + 2); R(c, fill, x, y, w, h); };

// ---------------------------------------------------------------- people
// stepped arm from shoulder (x0,y0) to hand (x1,y1); outline pass then fill pass
function arm(c, p, x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2 | 0 || 1;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([x0 + Math.round((x1 - x0) * i / n), y0 + Math.round((y1 - y0) * i / n)]);
  for (const [x, y] of pts) R(c, p.outline, x - 3, y - 3, 6, 6);
  for (const [x, y] of pts) R(c, p.top, x - 2, y - 2, 4, 4);
  R(c, p.outline, x1 - 3, y1 - 3, 6, 6); R(c, p.skin, x1 - 2, y1 - 2, 4, 4);
}
function paper(c, x, y, tilt) {
  const o = tilt ? 1 : 0;
  R(c, C.ol, x - 1, y - 1, 8, 11); R(c, C.white, x, y, 6, 9);
  R(c, '#b9c4d6', x + 1, y + 2 + o, 4, 1); R(c, '#b9c4d6', x + 1, y + 4, 3, 1); R(c, '#b9c4d6', x + 1, y + 6, 4, 1);
  R(c, C.teal, x + 1, y + 1, 2, 1);
}

// generic chibi. x = centre, y = feet. dir: +1 reaches right, -1 left. o: {reach:[hx,hy] abs, glasses, tie, lanyard, t, idle:[hx,hy] abs}
function person(c, x, y, p, o = {}) {
  const O = p.outline, t = o.t || 0;
  const hs = p.hairStyle;
  R(c, 'rgba(60,40,60,0.22)', x - 10, y - 1, 20, 3);
  // back hair
  if (hs === 'long') OB(c, O, p.hair, x - 10, y - 34, 20, 20);
  if (hs === 'curly') { OB(c, O, p.hair, x - 11, y - 36, 22, 17); OB(c, O, p.hair, x - 8, y - 39, 7, 4); OB(c, O, p.hair, x + 1, y - 39, 7, 4); OB(c, O, p.hair, x - 13, y - 31, 3, 9); OB(c, O, p.hair, x + 10, y - 31, 3, 9); }
  if (hs === 'topknot') { OB(c, O, p.hair, x - 4, y - 42, 8, 8); R(c, p.hairLight, x - 3, y - 41, 3, 2); R(c, p.top, x - 5, y - 35, 10, 2); }
  // legs + shoes
  OB(c, O, p.bottom, x - 5, y - 8, 10, 6); R(c, p.bottomShade, x, y - 8, 1, 5);
  OB(c, O, p.shoes, x - 6, y - 4, 5, 4); OB(c, O, p.shoes, x + 1, y - 4, 5, 4);
  // idle arm (behind torso)
  const idle = o.idle;
  if (idle) arm(c, p, x - 5 * (o.dir || 1), y - 15, idle[0], idle[1]);
  else { OB(c, O, p.top, x - 9, y - 16, 3, 8); R(c, p.skin, x - 9, y - 9, 3, 2); OB(c, O, p.top, x + 6, y - 16, 3, 8); R(c, p.skin, x + 6, y - 9, 3, 2); }
  // torso
  OB(c, O, p.top, x - 6, y - 18, 12, 11);
  R(c, p.topShade, x + 3, y - 17, 3, 10); R(c, p.topShade, x - 6, y - 9, 12, 2);
  if (p.inner !== p.top) { R(c, p.inner, x - 3, y - 18, 6, 4); R(c, p.inner, x - 1, y - 14, 2, 3); }
  else { R(c, p.topShade, x - 2, y - 18, 4, 2); }
  if (o.tie) { R(c, o.tie, x - 1, y - 16, 2, 7); }
  if (o.lanyard) { R(c, o.lanyard, x - 3, y - 18, 1, 6); R(c, o.lanyard, x + 2, y - 18, 1, 6); OB(c, O, C.white, x - 2, y - 12, 4, 4); R(c, C.gold, x - 1, y - 11, 2, 1); }
  // reaching arm
  if (o.reach) arm(c, p, x + 5 * o.dir, y - 15, o.reach[0], o.reach[1]);
  // head
  OB(c, O, p.skin, x - 8, y - 33, 16, 15);
  R(c, p.skinShade, x - 8, y - 20, 16, 2);
  // face
  const blink = (t % 4.2) < 0.13;
  for (const ex of [x - 5, x + 3]) {
    if (blink) R(c, FACE.eye, ex, y - 26, 2, 1);
    else { R(c, FACE.eye, ex, y - 28, 2, 3); R(c, '#fff', ex, y - 28, 1, 1); }
  }
  R(c, FACE.blush, x - 7, y - 23, 2, 1); R(c, FACE.blush, x + 5, y - 23, 2, 1);
  R(c, o.mouth || '#8a3b3b', x - 1, y - 22, 2, 1);
  if (o.smile) { R(c, '#8a3b3b', x - 2, y - 23, 1, 1); R(c, '#8a3b3b', x + 1, y - 23, 1, 1); }
  if (o.glasses) { const g = '#2a2a46'; for (const ex of [x - 7, x + 1]) { R(c, g, ex, y - 30, 6, 1); R(c, g, ex, y - 25, 6, 1); R(c, g, ex, y - 30, 1, 6); R(c, g, ex + 5, y - 30, 1, 6); } R(c, g, x - 1, y - 28, 2, 1); }
  // front hair
  const hl = p.hairLight;
  if (hs === 'long') { R(c, p.hair, x - 9, y - 34, 18, 7); R(c, p.hair, x - 9, y - 27, 2, 7); R(c, p.hair, x + 7, y - 27, 2, 7); R(c, hl, x - 6, y - 33, 5, 1); R(c, hl, x + 1, y - 32, 3, 1); R(c, O, x - 9, y - 27, 1, 1); }
  if (hs === 'messy') { OB(c, O, p.hair, x - 9, y - 35, 18, 7); OB(c, O, p.hair, x - 6, y - 38, 4, 3); OB(c, O, p.hair, x + 1, y - 38, 6, 3); R(c, p.hair, x - 9, y - 30, 3, 8); R(c, p.hair, x + 6, y - 30, 3, 6); R(c, p.hair, x - 8, y - 29, 7, 1); R(c, p.hair, x + 2, y - 29, 3, 1); R(c, hl, x - 4, y - 34, 4, 1); R(c, hl, x + 2, y - 36, 3, 1); }
  if (hs === 'curly') { R(c, p.hair, x - 9, y - 35, 18, 6); R(c, p.hair, x - 9, y - 30, 3, 8); R(c, p.hair, x + 6, y - 30, 3, 8); R(c, p.hair, x - 6, y - 29, 3, 1); R(c, p.hair, x + 1, y - 29, 3, 1); R(c, hl, x - 6, y - 36, 3, 1); R(c, hl, x + 2, y - 37, 3, 1); R(c, hl, x - 10, y - 33, 1, 2); }
  if (hs === 'side') { OB(c, O, p.hair, x - 9, y - 35, 18, 7); R(c, p.hair, x - 9, y - 30, 3, 7); R(c, p.hair, x + 6, y - 30, 3, 5); R(c, p.hair, x - 8, y - 29, 8, 2); R(c, p.hair, x - 2, y - 29, 3, 1); R(c, hl, x - 5, y - 34, 6, 1); R(c, hl, x + 3, y - 33, 3, 1); R(c, p.skinShade, x - 1, y - 33, 1, 3); }
  if (hs === 'topknot') { R(c, p.hair, x - 9, y - 35, 18, 7); R(c, p.hair, x - 9, y - 30, 2, 7); R(c, p.hair, x + 7, y - 30, 2, 7); R(c, p.hair, x - 8, y - 29, 16, 2); R(c, p.hair, x - 8, y - 27, 2, 1); R(c, p.hair, x + 6, y - 27, 2, 1); R(c, hl, x - 5, y - 34, 4, 1); }
}

function drawHero(c, x, y, hero, t) {
  const bob = Math.round(Math.sin(t * 2.4));
  person(c, x, y, hero, { dir: 1, t, smile: true, reach: [x + 22, y - 22 + bob] });
  paper(c, x + 20, y - 33 + bob, 1);
  R(c, hero.skin, x + 20, y - 25 + bob, 4, 3); // fingers over paper
}

const RECRUITER = { hairStyle: 'side', skin: '#e9b995', skinShade: '#cf9a76', hair: '#b9b4c4', hairLight: '#d8d4e2',
  top: '#222f52', topShade: '#18223d', inner: '#f4f1ea', bottom: '#3a3f55', bottomShade: '#2a2e40', shoes: '#4a2f24', outline: '#14182b' };
const ATT = { hairStyle: 'messy', skin: '#d9a57e', skinShade: '#bd8761', hair: '#2b2b3e', hairLight: '#444460',
  top: '#d98a2b', topShade: '#b36c1c', inner: '#d98a2b', bottom: '#4b5a78', bottomShade: '#38445d', shoes: '#f0eee8', outline: '#2a1a14' };
const BOOTH_A = { hairStyle: 'long', skin: '#f0c39c', skinShade: '#d6a37d', hair: '#8a3a2a', hairLight: '#a85a40',
  top: '#6a3d9a', topShade: '#4e2c75', inner: '#6a3d9a', bottom: '#222', bottomShade: '#111', shoes: '#222', outline: '#2a1a28' };
const BOOTH_B = { hairStyle: 'curly', skin: '#8a5a3c', skinShade: '#6e4630', hair: '#1c1418', hairLight: '#33262a',
  top: '#1f7a54', topShade: '#165a3e', inner: '#1f7a54', bottom: '#222', bottomShade: '#111', shoes: '#222', outline: '#1a1210' };

// ---------------------------------------------------------------- static background
const BANNERS = [[22, 12, C.ruby, C.rubyL], [112, 14, C.sapph, C.sappL], [226, 14, C.emer, C.emerL], [296, 12, C.ameth, C.amethL]];
let bgCache = null, glassBoxes = [];

function banner(c, x, w, col, hi, len) {
  R(c, C.timberD, x - 1, 8, w + 2, 2);
  R(c, col, x, 10, w, len);
  for (let i = 0; i < w; i += 2) R(c, col, x + i, 10 + len, 2, 3 - (i % 4));
  R(c, hi, x + 1, 10, 1, len); R(c, C.gold, x, 14, w, 1); R(c, C.gold, x, 15 + 0, 0, 0);
  const m = x + (w >> 1);
  R(c, C.goldL, m - 1, 22, 3, 3); R(c, C.goldL, m - 3, 25, 7, 1); R(c, C.goldL, m - 1, 26, 3, 3);
}
function tree(c, x, y, s) { // evergreen, base at y
  for (let i = 0; i < 4; i++) { const w = (4 - i) * 3 * s + 2 * s; R(c, '#22513f', x - (w >> 1), y - 10 * s + i * 3 * s - 0, w, 4 * s); R(c, '#2f6b52', x - (w >> 1), y - 10 * s + i * 3 * s, w >> 1, 2 * s); }
  R(c, '#4a3322', x - 1, y - 2, 2, 3);
}

function buildBG() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  glassBoxes = [];
  // wall + floor
  R(c, C.stone, 0, 0, W, 74);
  R(c, C.floor, 0, 74, W, H - 74);
  // floor tiles
  for (let y = 80, k = 0; y < H; y += 12 + k * 3, k++) R(c, C.floorD, 0, y, W, 1);
  for (let x = -40; x < W + 40; x += 30) for (let y = 74, k = 0; y < H; y += 12 + k * 3, k++) {
    if (y + 12 + k * 3 > H) break; const off = (k % 2) * 15; R(c, C.floorD, x + off + (k * 2), y, 1, 12 + k * 3);
  }
  // glass pane region (sky) y 10..58
  const panes = [[10, 94], [104, 94], [198, 94], [292, 20]];
  R(c, C.timberD, 0, 0, W, 10);
  R(c, C.timber, 0, 2, W, 6); R(c, C.timberL, 0, 2, W, 1);
  for (let x = 4; x < W; x += 40) { R(c, C.timberD, x, 8, 3, 3); }
  R(c, '#5e6f86', 0, 10, W, 50);
  for (let y = 10; y < 60; y += 6) R(c, y < 30 ? '#6d7f97' : '#8497ab', 0, y, W, 3 + (y > 40 ? 3 : 0));
  R(c, '#a9bbc9', 0, 44, W, 14);
  // far hill + evergreens
  R(c, '#44614f', 0, 46, W, 12);
  for (let x = 6; x < W; x += 17) tree(c, x + ((x * 7) % 5), 58, 1 + ((x / 17 | 0) % 2));
  for (let x = 14; x < W; x += 31) tree(c, x + ((x * 3) % 7), 59, 2);
  // glass sheen
  for (let x = 20; x < W; x += 56) { R(c, 'rgba(255,255,255,0.10)', x, 11, 5, 48); R(c, 'rgba(255,255,255,0.07)', x + 7, 11, 2, 48); }
  // mullions (timber posts) and transom
  for (const mx of [0, 100, 160, 220, 316]) { R(c, C.timberD, mx, 10, 4, 52); R(c, C.timber, mx, 10, 2, 52); }
  for (const mx of [50, 130, 190, 270]) { R(c, C.timber, mx, 10, 2, 50); R(c, C.timberD, mx + 2, 10, 1, 50); }
  R(c, C.timberD, 0, 34, W, 2); R(c, C.timber, 0, 34, W, 1);
  // sill + wainscot
  R(c, C.timberD, 0, 60, W, 3); R(c, C.timberL, 0, 60, W, 1);
  R(c, C.stoneD, 0, 63, W, 2);
  for (let x = 0; x < W; x += 16) R(c, C.stoneD, x, 65, 1, 9);
  R(c, C.stoneD, 0, 72, W, 2); R(c, C.stoneL, 0, 65, W, 1);
  // glass area for rain: whole strip y11..59
  glassBoxes = [[4, 11, 312, 48]];
  // banners hang in front of the glass
  for (const [x, w, col, hi] of BANNERS) banner(c, x, w + 12, col, hi, 36);
  // booths (left + right)
  booth(c, 6, 0, C.ruby, C.rubyL, BOOTH_A);
  booth(c, 252, 1, C.sapph, C.sappL, BOOTH_B);
  // popup banner stand behind table (right of recruiter)
  OB(c, C.ol, C.ameth, 204, 46, 30, 56); R(c, C.amethL, 205, 47, 3, 54); R(c, C.gold, 204, 54, 30, 2); R(c, C.gold, 204, 94, 30, 2);
  R(c, C.goldL, 217, 66, 5, 5); R(c, C.goldL, 215, 71, 9, 2); R(c, C.goldL, 217, 73, 5, 5); R(c, C.goldL, 219, 62, 1, 4);
  R(c, C.navy, 200, 100, 38, 3);
  // table
  R(c, 'rgba(70,50,60,0.18)', 108, 128, 150, 5);
  R(c, C.ol, 110, 100, 144, 31);
  R(c, C.tealL, 111, 101, 142, 2); R(c, C.teal, 111, 103, 142, 10);  // top
  R(c, C.tealD, 111, 113, 142, 17); R(c, C.teal, 111, 113, 142, 2);
  R(c, C.navy, 111, 123, 142, 3); R(c, C.gold, 111, 122, 142, 1);
  for (let x = 118; x < 250; x += 14) R(c, C.tealL, x, 116, 1, 5); // cloth pleats
  for (let x = 124; x < 250; x += 14) R(c, C.tealD, x, 116, 1, 5);
  // table props
  fan(c, 164, 100); pens(c, 206, 98); stack(c, 232, 101);
  // plant + boxes left
  plant(c, 22, 126);
  // light shafts on floor (warm)
  for (let i = 0; i < 4; i++) { const bx = 24 + i * 78; for (let k = 0; k < 40; k++) R(c, 'rgba(255,228,150,0.11)', bx + k, 78 + k * 2, 30, 2); }
  // warm light glow top + soft vignette at bottom (quiet area)
  R(c, 'rgba(255,214,140,0.10)', 0, 10, W, 50);
  for (let y = 138; y < H; y++) R(c, `rgba(34,47,82,${Math.min(0.28, (y - 138) * 0.0065).toFixed(3)})`, 0, y, W, 1);
  return cv;
}

function booth(c, x, flip, col, hi, npc) {
  const y0 = 64;
  OB(c, C.ol, C.navy, x, y0 - 22, 48, 12);
  R(c, C.gold, x, y0 - 18, 48, 1);
  person(c, x + 24, y0 + 2, npc, { dir: 1, t: 1, smile: true });
  OB(c, C.ol, col, x - 2, y0 + 2, 52, 20); R(c, hi, x - 2, y0 + 2, 52, 2); R(c, C.gold, x - 2, y0 + 8, 52, 1);
  R(c, C.goldL, x + 21, y0 + 12, 6, 6); R(c, col, x + 23, y0 + 14, 2, 2);
  R(c, C.ol, x + 2, y0 - 1, 12, 4); R(c, C.white, x + 3, y0 - 1, 4, 3); R(c, '#f2a65a', x + 7, y0 - 1, 3, 3); R(c, C.teal, x + 10, y0 - 1, 3, 3);
  OB(c, C.ol, '#ddeff2', x + 36, y0 - 3, 8, 5); for (let i = 0; i < 4; i++) R(c, [C.ruby, C.gold, C.teal, C.sapph][i], x + 37 + i * 2, y0 - 7 + (i % 2), 1, 5);
}
function fan(c, x, y) {
  const cols = [C.gold, C.white, C.rubyL, C.emerL];
  for (let i = 0; i < 4; i++) { const bx = x + i * 6, by = y - 8 - (i % 2); R(c, C.ol, bx - 1, by - 1, 8, 10); R(c, cols[i], bx, by, 6, 8); R(c, 'rgba(34,47,82,0.4)', bx, by + 5, 6, 1); R(c, 'rgba(34,47,82,0.4)', bx + 1, by + 2, 3, 1); }
}
function pens(c, x, y) { // bowl of giveaway pens
  const cols = [C.ruby, C.gold, C.sappL, C.emerL, C.amethL, '#f08a4a', C.white];
  for (let i = 0; i < 9; i++) { const px = x + 1 + i; R(c, C.ol, px, y - 7 - (i * 5 % 4), 1, 8); R(c, cols[i % 7], px, y - 6 - (i * 5 % 4), 1, 6); }
  R(c, C.ol, x - 1, y - 1, 13, 7); R(c, '#cfe9ee', x, y, 11, 5); R(c, C.white, x + 1, y + 1, 2, 1); R(c, '#9cc5cf', x, y + 4, 11, 1);
}
function stack(c, x, y) { // resume stack / placard
  R(c, C.ol, x, y - 6, 14, 8); R(c, C.white, x + 1, y - 5, 12, 2); R(c, '#e3e7ef', x + 1, y - 3, 12, 2); R(c, C.white, x + 2, y - 7, 10, 2); R(c, C.ol, x + 2, y - 8, 10, 1);
}
function plant(c, x, y) {
  R(c, 'rgba(70,50,60,0.2)', x - 9, y - 1, 18, 3);
  OB(c, C.ol, C.navy, x - 6, y - 10, 12, 10); R(c, C.navyL, x - 6, y - 10, 12, 2);
  for (const [dx, dy, w, h] of [[-8, -24, 5, 14], [-3, -30, 5, 20], [2, -26, 5, 16], [6, -21, 4, 11], [-11, -17, 4, 8]]) { OB(c, C.ol, '#2f8a4f', x + dx, y + dy, w, h); R(c, '#58b46c', x + dx, y + dy, 1, h); }
}

// ---------------------------------------------------------------- tote bag attendee
function attendee(c, x, y, t) {
  const sway = Math.round(Math.sin(t * 2)), strain = Math.round(Math.sin(t * 5)) ;
  R(c, 'rgba(60,40,60,0.22)', x - 14, y - 1, 28, 3);
  person(c, x, y, ATT, { dir: 1, t, mouth: '#6a2b2b', idle: [x - 11, y - 8], reach: [x + 11, y - 8] });
  // sweat + frown brows
  R(c, ATT.outline, x - 6, y - 29, 3, 1); R(c, ATT.outline, x + 3, y - 29, 3, 1);
  const sy = ((t * 8) | 0) % 8; R(c, '#9fd6f0', x + 9, y - 33 + sy, 1, 2); R(c, '#cdeeff', x + 9, y - 33 + sy, 1, 1);
  // overstuffed tote in front of body (items kept to the sides so the face stays readable)
  const bx = x - 13, by = y - 13;
  OB(c, C.ol, '#c9b48a', bx - 4, by - 14, 4, 26); R(c, C.ruby, bx - 4, by - 14, 4, 2); // poster tube
  OB(c, C.ol, C.sappL, bx + 22, by - 14 + strain, 5, 8); R(c, C.white, bx + 23, by - 16 + strain, 3, 2); // bottle
  for (let i = 0; i < 4; i++) { R(c, C.ol, bx + 1 + i * 2, by - 11 - (i * 3 % 4), 1, 8); R(c, [C.ruby, C.emerL, C.goldL, C.amethL][i], bx + 1 + i * 2, by - 10 - (i * 3 % 4), 1, 6); }
  const by2 = Math.abs(Math.round(Math.sin(t * 3) * 5)); // stress ball bouncing out
  OB(c, C.ol, '#f08a4a', bx + 28, by - 4 - by2, 5, 5); R(c, '#f7b27e', bx + 29, by - 3 - by2, 2, 1);
  OB(c, C.ol, C.gold, bx + 2, by - 3, 22, 6); R(c, C.goldL, bx + 2, by - 3, 22, 1);       // t-shirt spilling
  OB(c, C.ol, C.gold, bx - 2, by + 0, 5, 7); OB(c, C.ol, C.gold, bx + 23, by + 0, 5, 7);
  // bag body
  OB(c, C.ol, '#e9d9a8', bx - 1, by + 3, 28, 19); R(c, '#cfba85', bx + 22, by + 4, 4, 17); R(c, '#cfba85', bx, by + 19, 26, 2);
  R(c, C.teal, bx + 2, by + 8, 20, 5); R(c, C.goldL, bx + 9, by + 9, 6, 3);
  R(c, '#fff3cd', bx + 1, by + 4, 2, 10);
  R(c, C.ol, bx + 4, by - 3, 1, 6); R(c, C.ol, bx + 21, by - 3, 1, 6); // stretched handles
  // balloon on string
  const ox = x + 24 + sway, oy = y - 60;
  for (let i = 0; i <= 20; i++) R(c, '#6a6a7a', Math.round(x + 11 + (ox - x - 11) * i / 20 + Math.sin(i / 3 + t * 3)), Math.round(y - 10 + (oy + 12 - y + 10) * i / 20), 1, 1);
  OB(c, C.ol, C.rubyL, ox - 4, oy, 9, 12); R(c, '#ee93a2', ox - 3, oy + 1, 2, 4); R(c, C.ol, ox - 1, oy + 12, 3, 1);
}
function floorLoot(c, t) { // dropped pen & lanyard trail
  R(c, C.ol, 258, 136, 8, 3); R(c, C.ruby, 259, 137, 6, 1); R(c, C.white, 258, 137, 1, 1);
  R(c, C.ol, 310, 134, 5, 5); R(c, '#f08a4a', 311, 135, 3, 3);
}

// ---------------------------------------------------------------- frame
function rain(c, t) {
  for (let i = 0; i < 70; i++) {
    const x = (i * 47 + 9) % 312 + 4;
    let skip = false;
    for (const [bx, bw] of BANNERS) if (x >= bx - 1 && x <= bx + bw + 12) skip = true;
    if (x >= 204 && x < 234) skip = skip; // popup stand sits below the glass
    if (skip) continue;
    const y = 11 + ((i * 29 + Math.floor(t * (38 + (i % 4) * 9))) % 48);
    R(c, 'rgba(225,238,250,0.75)', x, y, 1, 3);
    R(c, 'rgba(225,238,250,0.45)', x - 1, y + 3, 1, 1);
  }
  // static streaks / droplets on glass
  for (let i = 0; i < 16; i++) { const x = (i * 71 + 17) % 300 + 8, y = 14 + (i * 13) % 34; R(c, 'rgba(255,255,255,0.35)', x, y, 1, 4 + (i % 3) * 2); R(c, 'rgba(255,255,255,0.55)', x, y + 4 + (i % 3) * 2, 1, 1); }
}
function motes(c, t) {
  for (let i = 0; i < 12; i++) {
    const x = (i * 83 + Math.floor(t * 4 * (1 + (i % 3) * 0.3))) % 300 + 10;
    const y = 76 + (i * 31) % 50 + Math.round(Math.sin(t * 1.5 + i) * 2);
    R(c, 'rgba(255,244,200,0.7)', x, y, 1, 1);
  }
}

export default {
  id: 'career-fair',
  draw(ctx, { w = W, h = H, t = 0, hero }) {
    ctx.imageSmoothingEnabled = false;
    if (!bgCache) bgCache = buildBG();
    ctx.drawImage(bgCache, 0, 0, W, H, 0, 0, w, h);
    rain(ctx, t);
    // background attendee with overloaded tote, then recruiter, then hero in front
    attendee(ctx, 284, 128, t);
    floorLoot(ctx, t);
    // recruiter (behind table): drawn then table front re-covers lower body
    person(ctx, 152, 104, RECRUITER, { dir: -1, t: t + 1, glasses: true, tie: C.ruby, lanyard: C.gold, smile: true, reach: [128, 97] });
    // re-cover recruiter legs with table top (static region)
    ctx.drawImage(bgCache, 110, 100, 144, 31, 110, 100, 144, 31);
    // items on table over recruiter body edge already part of bg
    const hx = 98;
    drawHero(ctx, hx, 129, hero, t);
    motes(ctx, t);
  },
};
