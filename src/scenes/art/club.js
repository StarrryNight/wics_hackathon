// Scene illustration: CLUB · AMS NEST — a sunny rainy-day atrium club fair; the protagonist reaches for a
// flyer from an over-enthusiastic club member. Contract: src/scenes/README-scenes.md
// 320×180, integer fillRects only. Static backdrop pre-rendered once; small loops use `t`.

const W = 320, H = 180;
const C = {
  ol: '#1b1620', navy: '#27345f', navyD: '#1c2548', navyL: '#3d4f8a',
  red: '#d6403a', redD: '#a82e2e', redL: '#ee6a58',
  sun: '#f6c936', sunD: '#d9a41f', sunL: '#fde88a',
  sky: '#5bb3e6', skyL: '#a9dcf5', skyD: '#3d8fc4',
  cream: '#f1e6cb', creamD: '#dccfae', creamDD: '#c4b48c',
  card: '#c9a06a', cardD: '#a98048', cardL: '#dcb985',
  tape: '#efe3c0', wood: '#b98a56', white: '#fffaf0',
  floor: '#e6cf9f', floorD: '#d9be8a', floorL: '#f2dfb2', shadow: '#c3a574',
};

const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
function disc(c, cx, cy, r, col) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r + r * 0.6 - dy * dy));
    R(c, cx - dx, cy + dy, dx * 2 + 1, 1, col);
  }
}
const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; return (n >>> 0) / 4294967296; };

// ---------------------------------------------------------------- backdrop (pre-rendered)
const WIN_X = [4, 84, 164, 244];
let bgCache = null;

function buildBackdrop() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');

  // wall: cream stone blocks
  R(c, 0, 0, W, 92, C.cream);
  for (let y = 48, row = 0; y < 92; y += 8, row++) {
    R(c, 0, y, W, 1, C.creamD);
    for (let x = (row % 2) * 16; x < W; x += 32) R(c, x, y, 1, 8, C.creamD);
  }
  // navy header beam
  R(c, 0, 0, W, 3, C.navy); R(c, 0, 3, W, 1, C.navyD);

  // windows: sunny sky, evergreens, clouds
  for (const wx of WIN_X) {
    const wy = 4, ww = 72, wh = 42;
    R(c, wx, wy, ww, 14, C.sky); R(c, wx, wy + 14, ww, 14, C.skyL); R(c, wx, wy + 28, ww, 14, '#cdeaf8');
    for (let x = 0; x < ww; x += 2) { R(c, wx + x, wy + 13 + ((x >> 1) & 1), 2, 1, C.skyL); R(c, wx + x, wy + 27 + ((x >> 1) & 1), 2, 1, '#cdeaf8'); }
    // sun glow + clouds
    if (wx === 164) { disc(c, wx + 52, wy + 12, 6, C.sunL); disc(c, wx + 52, wy + 12, 4, '#fff6c8'); }
    const cl = (x, y, a) => { R(c, wx + x, y, 14 + a, 3, C.white); R(c, wx + x + 3, y - 2, 8, 2, C.white); R(c, wx + x + 2, y + 3, 11 + a, 1, '#dbe9f3'); };
    cl(wx === 4 ? 10 : 36, wy + 12, 2); cl(wx === 84 ? 6 : 30, wy + 24, 4);
    // far dim trees then near evergreens
    for (let i = 0; i < 9; i++) {
      const tx = wx + 3 + i * 8, th = 10 + Math.floor(hash(i + wx) * 8);
      for (let k = 0; k < th; k += 2) R(c, tx + 3 - Math.floor(k / 3), wy + wh - th + k, 3 + Math.floor(k / 3) * 2, 2, '#4f8a74');
    }
    for (let i = 0; i < 6; i++) {
      const tx = wx + 2 + i * 12 + (hash(i + wx * 3) * 4 | 0), th = 18 + Math.floor(hash(i * 7 + wx) * 10);
      R(c, tx + 4, wy + wh - 3, 2, 3, '#4a3426');
      for (let k = 0; k < th; k += 3) {
        const half = 1 + Math.floor(k * 0.42);
        R(c, tx + 5 - half, wy + wh - th + k - 2, half * 2, 3, '#2d5a47');
        R(c, tx + 5 - half, wy + wh - th + k - 2, Math.max(1, half - 1), 1, '#3f7a5c');
      }
    }
    // lawn strip
    R(c, wx, wy + wh - 3, ww, 3, '#5f9a62');
    // static rain droplets on the glass
    for (let i = 0; i < 16; i++) {
      const dx = wx + 2 + Math.floor(hash(i * 5 + wx) * 68), dy = wy + 2 + Math.floor(hash(i * 11 + wx) * 36);
      R(c, dx, dy, 1, 1, '#f4fbff'); if (i % 3 === 0) R(c, dx, dy + 1, 1, 2, '#bfe3f5');
    }
    // frame + mullions
    R(c, wx - 1, wy - 1, ww + 2, 1, C.creamDD); R(c, wx - 1, wy - 1, 1, wh + 2, C.creamDD); R(c, wx + ww, wy - 1, 1, wh + 2, C.creamDD);
    R(c, wx + 35, wy, 2, wh, C.navy); R(c, wx, wy + 20, ww, 2, C.navy);
    R(c, wx - 2, wy + wh, ww + 4, 3, C.creamD); R(c, wx - 2, wy + wh + 2, ww + 4, 1, C.creamDD); // sill
  }

  // floor
  R(c, 0, 92, W, 88, C.floor);
  for (let y = 92; y < H; y += 11) {
    R(c, 0, y, W, 1, C.floorD);
    for (let x = ((y / 11) & 1) * 14; x < W; x += 28) R(c, x, y, 1, 11, C.floorD);
  }
  // calm the bottom: soft darker bands
  R(c, 0, 128, W, 52, '#ddc392'); R(c, 0, 128, W, 1, C.floorD);
  for (let y = 129; y < H; y += 11) { R(c, 0, y, W, 1, '#d2b583'); }
  // sunbeams on floor (parallelograms from each window)
  for (const wx of WIN_X) {
    for (let y = 92; y < 128; y++) {
      const x0 = wx + 6 + Math.floor((y - 92) * 0.95);
      R(c, x0, y, 24, 1, C.floorL);
      if ((y - 92) % 12 < 2) R(c, x0 + 11, y, 2, 1, '#f8e9c0'); // mullion shadow lines handled lightly
    }
  }
  // baseboard
  R(c, 0, 88, W, 4, C.navy); R(c, 0, 88, W, 1, C.navyL);

  // ---- stairs (broad, with glass railings)
  const sx = 90, sw = 74;
  R(c, sx, 64, sw, 4, C.floorL); // landing
  for (let i = 0; i < 4; i++) {
    const ty = 92 - 6 * (i + 1);
    R(c, sx, ty + 2, sw, 4, C.creamD);          // riser
    R(c, sx, ty + 5, sw, 1, C.creamDD);
    R(c, sx, ty, sw, 2, C.floorL);              // tread
    R(c, sx, ty, sw, 1, C.navy);                // nosing strip
    if (i === 3) R(c, sx, ty + 1, sw, 1, '#fff1c4');
  }
  R(c, sx, 68, sw, 2, C.creamD);
  R(c, sx, 68, 3, 24, C.creamDD); R(c, sx + sw - 3, 68, 3, 24, C.creamDD);
  // glass railings (sides + landing run)
  const glass = (x, y, w, h) => {
    R(c, x, y, w, h, '#bfe6f6'); R(c, x, y, w, 1, '#e8f7ff');
    for (let k = 0; k < h; k += 5) { R(c, x + 2 + k, y + 2 + ((k) % h > h - 4 ? 0 : 0), 1, 3, '#f4fcff'); }
  };
  glass(sx + 4, 54, sw - 8, 10);
  R(c, sx + 4, 53, sw - 8, 2, C.navy);
  for (const px of [sx + 2, sx + 26, sx + 48, sx + sw - 4]) R(c, px, 53, 2, 12, C.navy);
  glass(sx - 4, 64, 3, 28); R(c, sx - 5, 62, 2, 30, C.navy);
  glass(sx + sw + 1, 64, 3, 28); R(c, sx + sw + 3, 62, 2, 30, C.navy);

  // ---- ASTRONOMY booth (x 6..84)
  R(c, 8, 52, 74, 34, C.navy);
  R(c, 8, 52, 74, 2, C.navyL); R(c, 8, 52, 2, 34, C.navyL);
  for (let i = 0; i < 26; i++) { const s = hash(i + 99); R(c, 11 + Math.floor(s * 68), 55 + Math.floor(hash(i + 7) * 28), 1, 1, i % 4 === 0 ? C.sun : '#dfe6ff'); }
  // cardboard planet (sunflower) on a stick
  R(c, 45, 80, 3, 6, C.wood);
  disc(c, 46, 70, 13, C.sunD); disc(c, 45, 69, 12, C.sun);
  for (let y = 59; y < 82; y += 4) R(c, 34, y, 24, 1, '#e2ae28');
  for (let y = 61; y < 82; y += 4) { /* corrugation shading */ R(c, 50, y, 8, 1, C.sunD); }
  disc(c, 40, 66, 2, C.sunD); disc(c, 51, 74, 2, C.sunD); R(c, 49, 63, 3, 1, C.sunD);
  // red ring (band crossing in front, tilted)
  for (let dx = -20; dx <= 20; dx++) {
    const y = 72 + Math.floor(dx * 0.28);
    R(c, 46 + dx, y, 1, 3, C.red); R(c, 46 + dx, y + 3, 1, 1, C.redD); R(c, 46 + dx, y, 1, 1, C.redL);
  }
  R(c, 62, 62, 1, 1, C.cardD); // bit of tape on planet
  R(c, 36, 63, 6, 3, C.tape); R(c, 37, 64, 4, 1, '#e0d2a8');
  // astro table with starry cloth
  R(c, 6, 84, 80, 3, C.wood); R(c, 6, 84, 80, 1, '#d4a46c');
  R(c, 8, 87, 76, 17, C.navy); R(c, 8, 87, 76, 1, C.navyL);
  for (let i = 0; i < 9; i++) { const sx2 = 12 + i * 8, sy2 = 91 + ((i * 5) % 9); R(c, sx2, sy2, 1, 3, C.sun); R(c, sx2 - 1, sy2 + 1, 3, 1, C.sun); }
  // table-top bits: toilet-roll rocket, tiny telescope
  R(c, 14, 74, 6, 10, C.cream); R(c, 14, 74, 6, 1, C.creamD); R(c, 14, 78, 6, 2, C.red); R(c, 15, 71, 4, 3, C.red); R(c, 16, 69, 2, 2, C.red); R(c, 12, 80, 2, 4, C.sky); R(c, 20, 80, 2, 4, C.sky);
  R(c, 62, 80, 14, 3, '#d9d2c0'); R(c, 62, 80, 14, 1, '#fff'); R(c, 74, 79, 3, 5, C.navyL);
  R(c, 66, 83, 1, 1, C.wood); R(c, 64, 83, 2, 1, C.wood);
  R(c, 6, 104, 82, 2, C.shadow);

  // ---- DANCE booth (x 172..236)
  R(c, 172, 50, 64, 36, C.red); R(c, 172, 50, 64, 2, C.redL); R(c, 172, 50, 2, 36, C.redL);
  for (let i = 0; i < 7; i++) { R(c, 176 + i * 9, 52, 3, 14 + (i % 3) * 5, i % 2 ? C.sun : C.sky); R(c, 176 + i * 9, 52 + 14 + (i % 3) * 5, 3, 1, C.cream); } // streamers
  // hanging vinyl records
  for (const [dx, dy] of [[222, 62], [190, 72]]) { disc(c, dx, dy, 6, '#22202c'); disc(c, dx, dy, 2, C.sun); R(c, dx, dy, 1, 1, '#22202c'); R(c, dx - 4, dy - 3, 3, 1, '#4a4660'); }
  R(c, 170, 84, 68, 3, C.wood); R(c, 170, 84, 68, 1, '#d4a46c');
  R(c, 172, 87, 64, 17, C.sun); R(c, 172, 87, 64, 1, C.sunL);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) disc(c, 177 + i * 8 + (j * 4), 92 + j * 7, 1, C.red);
  // flyer stack + water bottle
  R(c, 224, 81, 9, 3, C.white); R(c, 224, 82, 9, 1, C.skyL); R(c, 225, 78, 8, 3, C.sky);
  R(c, 170, 104, 70, 2, C.shadow);

  // ---- MAGAZINE booth (x 240..318)
  R(c, 242, 50, 74, 36, C.sky); R(c, 242, 50, 74, 2, C.skyL); R(c, 242, 50, 2, 36, C.skyL);
  // clothesline + zines + collage cutouts
  R(c, 242, 58, 74, 1, C.navy);
  const zc = [C.red, C.sun, C.cream, '#f08fb0', C.navy, '#7fd1a2'];
  for (let i = 0; i < 6; i++) { const zx = 246 + i * 12; R(c, zx, 58, 1, 2, C.wood); R(c, zx - 3, 60, 8, 11, zc[i]); R(c, zx - 3, 60, 8, 1, '#ffffff55'); R(c, zx - 2, 63, 6, 1, i % 2 ? C.navy : C.white); R(c, zx - 1, 66, 4, 3, i % 3 ? C.white : C.sky); R(c, zx - 3, 70, 8, 1, '#00000022'); }
  R(c, 242, 74, 26, 10, C.sunL); R(c, 244, 76, 10, 6, '#f08fb0'); R(c, 256, 77, 8, 5, C.red); // collage
  R(c, 240, 84, 78, 3, C.wood); R(c, 240, 84, 78, 1, '#d4a46c');
  R(c, 242, 87, 74, 17, C.red); R(c, 242, 87, 74, 1, C.redL);
  for (let i = 0; i < 12; i++) R(c, 246 + i * 6, 93 + (i % 2) * 5, 3, 3, C.sun);
  // zine stacks on table
  const stack = (x, y, cols) => cols.forEach((col, k) => { R(c, x - (k % 2), y - k * 3, 20 + (k % 2) * 2, 3, col); R(c, x - (k % 2), y - k * 3, 20 + (k % 2) * 2, 1, '#ffffff66'); });
  stack(246, 84, [C.cream, C.red, C.sun, C.sky]);
  stack(300, 84, [C.navy, '#f08fb0', C.cream]);
  R(c, 240, 104, 80, 2, C.shadow);

  return cv;
}

// ---------------------------------------------------------------- chibi people
function parts(c, list, ol) {
  for (const p of list) R(c, p[0] - 1, p[1] - 1, p[2] + 2, p[3] + 2, ol);
  for (const p of list) R(c, p[0], p[1], p[2], p[3], p[4]);
}

// arm kinds: 'down' | 'reach' | 'up'. side: -1 = screen-left shoulder, +1 = screen-right.
function armParts(p, cx, fy, side, kind, wob) {
  const out = [], sy = fy - 17;
  const x = side < 0 ? cx - 8 : cx + 5;
  if (kind === 'down') { out.push([x, sy, 3, 7, p.top], [x, sy + 7, 3, 2, p.skin]); }
  else if (kind === 'up') { out.push([x, sy - 8, 3, 9, p.top], [x, sy - 11, 3, 3, p.skin]); }
  else { // reach horizontally outward
    const len = 9 + wob;
    if (side > 0) { out.push([x, sy + 1, len, 3, p.top], [x + len, sy + 1, 3, 3, p.skin]); }
    else { out.push([x - len + 3, sy + 1, len, 3, p.top], [x - len, sy + 1, 3, 3, p.skin]); }
  }
  return out;
}

function drawChibi(c, cx, fy, p, o = {}) {
  const dir = o.dir || 0, blink = !!o.blink;
  const y0 = fy - 31, x0 = cx - 7;
  R(c, cx - 8, fy - 2, 16, 3, C.shadow);
  const back = [], front = [];
  // legs / shoes / body / head
  back.push([cx - 4, fy - 9, 3, 6, p.bottom], [cx + 1, fy - 9, 3, 6, p.bottom],
    [cx - 5, fy - 3, 5, 3, p.shoes], [cx, fy - 3, 5, 3, p.shoes]);
  back.push([cx - 5, fy - 18, 10, 10, p.top], [cx + 2, fy - 18, 3, 10, p.topShade],
    [cx - 5, fy - 10, 10, 2, p.bottom]);
  if (p.inner !== p.top) back.push([cx - 1 + (dir > 0 ? 1 : 0), fy - 17, 2, 8, p.inner]);
  const arms = [...armParts(p, cx, fy, -1, o.armL || 'down', o.wobL || 0), ...armParts(p, cx, fy, 1, o.armR || 'down', o.wobR || 0)];
  back.push([cx - 3, fy - 20, 6, 3, p.skinShade]); // neck
  const head = [[x0, y0, 14, 13, p.skin], [x0 + 11, y0 + 5, 3, 8, p.skinShade]];
  const hair = [], hl = [];
  const hs = p.hairStyle, h = p.hair, hL = p.hairLight;
  if (hs === 'long') {
    hair.push([x0 - 1, y0 - 1, 16, 6, h], [x0 - 1, y0 + 4, 3, 12, h], [x0 + 12, y0 + 4, 3, 12, h], [x0, y0 + 4, 14, 3, h]);
    hl.push([x0 + 3, y0, 6, 1, hL], [x0 + 2, y0 + 5, 3, 1, hL]);
  } else if (hs === 'messy') {
    hair.push([x0, y0 - 1, 14, 5, h], [x0 + 1, y0 - 3, 3, 2, h], [x0 + 5, y0 - 4, 3, 3, h], [x0 + 10, y0 - 3, 3, 2, h],
      [x0, y0 + 4, 8, 2, h], [x0 + 1, y0 + 6, 3, 1, h], [x0 - 1, y0 + 2, 2, 6, h], [x0 + 13, y0 + 2, 2, 6, h], [x0 + 11, y0 + 4, 3, 2, h]);
    hl.push([x0 + 4, y0, 4, 1, hL], [x0 + 6, y0 - 3, 1, 1, hL]);
  } else if (hs === 'curly') {
    hair.push([x0 - 3, y0 - 4, 20, 10, h], [x0 - 3, y0 + 5, 4, 8, h], [x0 + 13, y0 + 5, 4, 8, h],
      [x0, y0 - 6, 4, 2, h], [x0 + 5, y0 - 7, 5, 3, h], [x0 + 11, y0 - 6, 4, 2, h]);
    hl.push([x0, y0 - 3, 2, 1, hL], [x0 + 6, y0 - 5, 3, 1, hL], [x0 + 12, y0 - 3, 2, 1, hL], [x0 + 3, y0 + 1, 2, 1, hL], [x0 + 9, y0 + 1, 2, 1, hL], [x0 - 2, y0 + 6, 1, 2, hL], [x0 + 15, y0 + 8, 1, 2, hL]);
  } else if (hs === 'side') {
    hair.push([x0 - 1, y0 - 2, 16, 6, h], [x0 + 2, y0 - 3, 10, 1, h], [x0 - 1, y0 + 3, 2, 6, h], [x0 + 13, y0 + 3, 2, 6, h], [x0, y0 + 4, 9, 2, h]);
    hl.push([x0 + 3, y0 - 1, 5, 1, hL], [x0 + 9, y0 + 1, 1, 3, hL]);
  } else { // topknot
    hair.push([x0, y0 - 1, 14, 5, h], [x0 - 1, y0 + 1, 2, 6, h], [x0 + 13, y0 + 1, 2, 6, h], [x0 + 1, y0 + 4, 12, 1, h],
      [cx - 2, y0 - 3, 4, 3, h], [cx - 3, y0 - 8, 6, 6, h], [cx - 4, y0 - 7, 8, 4, h]);
    hl.push([cx - 2, y0 - 7, 2, 1, hL], [cx - 3, y0 - 6, 1, 1, hL], [x0 + 3, y0, 6, 1, hL]);
    hl.push([cx - 3, y0 - 3, 6, 1, p.top]);
  }
  const all = [...arms.slice(0, 0), ...back, ...head, ...hair];
  // arms behind-body outline pass: draw outlines for everything first
  parts(c, [...arms, ...all], p.outline || C.ol);
  for (const q of arms) R(c, q[0], q[1], q[2], q[3], q[4]); // re-fill arms over body outline
  for (const q of hl) R(c, q[0], q[1], q[2], q[3], q[4]);
  // face
  const ey = y0 + 7, ex = dir;
  if (blink) { R(c, cx - 4 + ex, ey + 1, 2, 1, FACE_EYE); R(c, cx + 2 + ex, ey + 1, 2, 1, FACE_EYE); }
  else {
    R(c, cx - 4 + ex, ey, 2, 3, FACE_EYE); R(c, cx + 2 + ex, ey, 2, 3, FACE_EYE);
    R(c, cx - 4 + ex, ey, 1, 1, '#fff'); R(c, cx + 2 + ex, ey, 1, 1, '#fff');
  }
  R(c, cx - 6 + ex, ey + 3, 2, 1, FACE_BLUSH); R(c, cx + 4 + ex, ey + 3, 2, 1, FACE_BLUSH);
  if (o.mouth === 'open') { R(c, cx - 2 + ex, ey + 4, 4, 3, FACE_EYE); R(c, cx - 1 + ex, ey + 5, 2, 2, C.red); }
  else if (o.mouth === 'o') { R(c, cx - 1 + ex, ey + 4, 2, 2, FACE_EYE); }
  else { R(c, cx - 1 + ex, ey + 4, 3, 1, FACE_EYE); R(c, cx - 2 + ex, ey + 3, 1, 1, FACE_EYE); R(c, cx + 2 + ex, ey + 3, 1, 1, FACE_EYE); }
}
const FACE_EYE = '#1b1620', FACE_BLUSH = '#f29a9a';

export function drawHero(c, cx, fy, hero, t) {
  const blink = (t % 3.7) > 3.55;
  const wob = ((t * 1.6) % 1) < 0.5 ? 0 : 1;
  drawChibi(c, cx, fy, hero, { dir: 1, blink, armR: 'reach', wobR: wob, armL: 'down', mouth: 'o' });
}

const MEMBER = {
  hairStyle: 'topknot', skin: '#f0c39c', skinShade: '#d6a37d', hair: '#3a2a3a', hairLight: '#5a4258',
  top: '#f6c936', topShade: '#d9a41f', inner: '#d6403a', bottom: '#27345f', bottomShade: '#1c2548', shoes: '#fffaf0', outline: '#2a1d1a',
};

function drawMember(c, cx, fy, t) {
  const hop = (t % 0.6) < 0.3 ? 0 : -1;
  drawChibi(c, cx, fy + hop, MEMBER, { dir: -1, armL: 'reach', wobL: 0, armR: ((t * 2) % 1 < 0.5 ? 'up' : 'up'), mouth: 'open', blink: (t % 4.1) > 3.95 });
  // lanyard + badge, cap-less; sparkle bits
  R(c, cx - 3, fy + hop - 18, 1, 6, C.sky); R(c, cx + 2, fy + hop - 18, 1, 6, C.sky); R(c, cx - 2, fy + hop - 12, 4, 4, C.white); R(c, cx - 1, fy + hop - 11, 2, 1, C.red);
  // waving hand motion lines
  const a = Math.floor(t * 4) % 2;
  R(c, cx + 9 + a, fy + hop - 32, 1, 3, '#ffffff'); R(c, cx + 2 - a, fy + hop - 34 + a, 1, 2, '#ffffff');
}

function drawFlyer(c, x, y, t) {
  const f = (t % 1.2) < 0.6 ? 0 : 1;
  R(c, x - 1, y - 1 + f * 0, 11, 14, C.ol);
  R(c, x, y, 9, 12, C.sun); R(c, x, y, 9, 3, C.red);
  R(c, x + 1, y + 4, 4, 4, C.sky); R(c, x + 6, y + 4, 2, 1, C.navy); R(c, x + 6, y + 6, 2, 1, C.navy);
  R(c, x + 1, y + 9, 7, 1, C.navy); R(c, x + 1, y + 10, 4, 1, C.navy);
  // paper-grab ruffle
  R(c, x + 8, y + 1, 1, 1, C.sunL);
}

function drawMascot(c, mx, fy, t) {
  const sway = Math.round(Math.sin(t * 2.2) * 1.2);
  const bob = (t % 1.1) < 0.55 ? 0 : 1;
  const ol = C.ol;
  // legs & shoes
  parts(c, [[mx - 7, fy - 8, 5, 6, C.navyD], [mx + 3, fy - 8, 5, 6, C.navyD], [mx - 9, fy - 3, 7, 3, '#fffaf0'], [mx + 3, fy - 3, 7, 3, '#fffaf0']], ol);
  R(c, mx - 12, fy - 2, 26, 3, C.shadow);
  R(c, mx - 9, fy - 3, 7, 3, '#fffaf0'); R(c, mx + 3, fy - 3, 7, 3, '#fffaf0');
  // wings: right is fine, left is peeling off
  parts(c, [[mx + 12, 102 + bob, 6, 17, C.sun]], ol);
  R(c, mx + 12, 102 + bob, 6, 17, C.sun); R(c, mx + 16, 102 + bob, 2, 17, C.sunD); R(c, mx + 13, 104 + bob, 1, 12, C.sunL);
  // box body
  parts(c, [[mx - 12, 96 + bob, 24, 28, C.card]], ol);
  R(c, mx - 12, 96 + bob, 24, 28, C.card); R(c, mx + 7, 96 + bob, 5, 28, C.cardD); R(c, mx - 12, 96 + bob, 24, 2, C.cardL);
  for (let y = 100; y < 123; y += 4) R(c, mx - 12, y + bob, 24, 1, '#b98f58'); // corrugation
  R(c, mx - 1, 96 + bob, 2, 8, C.tape); // tape seam
  // belly (cherry feathers)
  disc(c, mx, 112 + bob, 7, C.red); disc(c, mx - 1, 111 + bob, 6, C.redL);
  for (let i = -1; i <= 1; i++) { R(c, mx + i * 4 - 1, 112 + bob, 3, 1, C.redD); R(c, mx + i * 4, 113 + bob, 1, 1, C.redD); }
  // peeling left cardboard arm: hangs from a tape strip, bottom swings out
  const ax = mx - 13;
  for (let row = 0; row < 17; row++) {
    const off = Math.floor(row * 0.5) + (row > 6 ? sway : 0);
    R(c, ax - 6 - off, 100 + row + bob, 7, 1, ol);
    R(c, ax - 5 - off, 100 + row + bob, 5, 1, row % 4 === 3 ? C.sunD : C.sun);
    if (row > 8 && row % 3 === 0) R(c, ax - 5 - off, 100 + row + bob, 1, 1, C.cardL); // torn corrugation
  }
  R(c, ax - 11 - Math.floor(8 * 0.5) - sway, 118 + bob, 6, 1, ol);
  R(c, ax - 2, 98 + bob, 6, 4, C.tape); R(c, ax - 2, 98 + bob, 6, 1, '#fffbe6'); R(c, ax + 2, 102 + bob, 2, 2, C.tape); // tape holding it
  // dangling tape strip from the arm
  R(c, ax - 10 - sway, 118 + bob, 1, 4 + (sway > 0 ? 1 : 0), C.tape);
  // head box (yellow painted bird)
  parts(c, [[mx - 10, 78 + bob, 20, 18, C.sun]], ol);
  R(c, mx - 10, 78 + bob, 20, 18, C.sun); R(c, mx + 6, 78 + bob, 4, 18, C.sunD); R(c, mx - 10, 78 + bob, 20, 2, C.sunL);
  R(c, mx - 9, 93 + bob, 18, 3, C.sunD);
  // little nest hat with sky-blue egg
  parts(c, [[mx - 7, 72 + bob, 14, 6, C.wood]], ol);
  R(c, mx - 7, 72 + bob, 14, 6, C.wood);
  for (let i = 0; i < 7; i++) R(c, mx - 7 + i * 2, 73 + bob + (i % 2) * 2, 2, 1, '#7a5632');
  disc(c, mx - 1, 71 + bob, 3, C.skyD); disc(c, mx - 1, 70 + bob, 3, C.sky); R(c, mx - 2, 69 + bob, 1, 1, '#fff'); R(c, mx, 71 + bob, 1, 1, '#fff');
  // googly eyes (mismatched), pupils jiggle
  const jx = Math.round(Math.sin(t * 7)), jy = Math.round(Math.cos(t * 5.3));
  disc(c, mx - 5, 86 + bob, 4, ol); disc(c, mx - 5, 86 + bob, 3, '#fff'); R(c, mx - 5 + jx, 86 + jy + bob, 2, 2, ol);
  disc(c, mx + 4, 87 + bob, 3, ol); disc(c, mx + 4, 87 + bob, 2, '#fff'); R(c, mx + 4 - jx, 87 + bob - jy, 1, 2, ol);
  // beak
  parts(c, [[mx - 3, 90 + bob, 8, 2, C.red], [mx - 2, 92 + bob, 6, 2, C.redD]], ol);
  R(c, mx - 3, 90 + bob, 8, 2, '#f4803a'); R(c, mx - 2, 92 + bob, 6, 2, '#d6603a');
  R(c, mx - 3, 91 + bob, 8, 1, '#f4803a');
  // right arm tuft (waving wing tip) and crooked marker smile line
  R(c, mx - 5, 95 + bob, 1, 1, ol); R(c, mx + 5, 95 + bob, 1, 1, ol);
}

// ---------------------------------------------------------------- dynamic bits
function drawBunting(c, t) {
  const cols = [C.red, C.sun, C.sky];
  for (let x = 0; x < W; x += 3) { const y = 43 + Math.round(5 * Math.sin(Math.PI * ((x % 108) / 108))); R(c, x, y, 3, 1, C.navy); }
  let i = 0;
  for (let x = 6; x < W; x += 12, i++) {
    const y = 44 + Math.round(5 * Math.sin(Math.PI * (((x + 1) % 108) / 108)));
    const sw = Math.round(Math.sin(t * 1.6 + i)) ;
    const col = cols[i % 3];
    for (let k = 0; k < 4; k++) { R(c, x + k + (k > 1 ? sw : 0), y + 1 + k, 7 - 2 * k, 1, col); }
    R(c, x, y + 1, 7, 1, C.ol === col ? col : col);
  }
}

function drawRain(c, t) {
  for (let wi = 0; wi < WIN_X.length; wi++) {
    const wx = WIN_X[wi];
    for (let i = 0; i < 7; i++) {
      const x = wx + 3 + Math.floor(hash(i * 13 + wi * 71) * 29) + (i % 2 ? 36 : 0) + 2;
      const sp = 14 + hash(i + wi * 5) * 12;
      const y = 5 + ((t * sp + hash(i * 3 + wi) * 40) % 36);
      R(c, x, y | 0, 1, 3, '#f4fbff'); R(c, x, (y | 0) + 3, 1, 1, '#bfe3f5');
    }
  }
}

function drawSpeakerAndNotes(c, t) {
  const bx = 197, by = 63, bump = (t % 0.5) < 0.12 ? 1 : 0;
  parts(c, [[bx, by - bump, 16, 21 + bump, '#2a2f4a']], C.ol);
  R(c, bx, by - bump, 16, 21 + bump, '#2a2f4a'); R(c, bx, by - bump, 16, 1, C.navyL); R(c, bx + 13, by - bump, 3, 21 + bump, C.navyD);
  R(c, bx + 5, by - 3, 6, 2, C.navy); R(c, bx + 4, by - 4, 8, 1, C.sky); // handle
  disc(c, bx + 8, by + 13, 5 - 0, C.ol); disc(c, bx + 8, by + 13, 4, bump ? C.skyD : '#4a5688'); disc(c, bx + 8, by + 13, 2 - bump + 1, C.ol); R(c, bx + 7, by + 12, 1, 1, C.sky);
  disc(c, bx + 8, by + 4, 2, C.ol); R(c, bx + 7, by + 3, 2, 2, '#4a5688');
  R(c, bx + 1, by + 19, 3, 1, C.sun); // power LED strip
  // floating notes
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.7 + k / 3) % 1, ny = by - 2 - Math.floor(ph * 22), nx = bx + 2 + k * 6 + Math.round(Math.sin(t * 3 + k * 2) * 2);
    const col = [C.sun, C.sunL, C.white][k];
    if (ny > 52) { R(c, nx, ny + 3, 3, 2, col); R(c, nx + 2, ny, 1, 4, col); R(c, nx + 3, ny, 2, 1, col); }
  }
}

function drawSparkles(c, t) {
  const sp = [[132, 78, 0], [160, 88, 1.3], [128, 86, 2.1], [156, 70, 0.7]];
  for (const [x, y, ph] of sp) {
    const s = Math.floor((t * 2.5 + ph) % 3);
    if (s === 0) { R(c, x, y, 1, 1, C.sunL); }
    else if (s === 1) { R(c, x - 1, y, 3, 1, C.white); R(c, x, y - 1, 1, 3, C.white); }
    else { R(c, x - 2, y, 5, 1, C.sun); R(c, x, y - 2, 1, 5, C.sun); }
  }
  // twinkle on the astronomy backdrop
  const s2 = Math.floor(t * 3) % 4;
  [[16, 60], [72, 58], [30, 78], [74, 74]].forEach(([x, y], i) => { if (i === s2) { R(c, x - 1, y, 3, 1, C.sunL); R(c, x, y - 1, 1, 3, C.sunL); } });
}

function drawBystander(c, t) {
  // tiny student climbing the broad stairs with a bright backpack
  const step = Math.floor(t * 3) % 2;
  const x = 130, y = 62; // feet on the landing line
  R(c, x - 1, y - 1, 7, 2, C.shadow);
  R(c, x + 1, y - 5 + step, 2, 5 - step, C.navyD); R(c, x + 3, y - 5, 2, 5 - step * 0 - (1 - step), C.navyD);
  parts(c, [[x, y - 11, 5, 7, C.red], [x - 2, y - 10, 2, 5, C.sun], [x, y - 16, 5, 5, '#e0b090']], C.ol);
  R(c, x, y - 11, 5, 7, C.red); R(c, x - 2, y - 10, 2, 5, C.sun); R(c, x, y - 16, 5, 5, '#e0b090'); R(c, x, y - 16, 5, 2, '#3a2a3a');
}

// ---------------------------------------------------------------- scene
export default {
  id: 'club',
  draw(ctx, { w, h, t = 0, hero }) {
    if (!bgCache) bgCache = buildBackdrop();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgCache, 0, 0, W, H, 0, 0, w, h);
    drawRain(ctx, t);
    drawBunting(ctx, t);
    drawSparkles(ctx, t);
    drawSpeakerAndNotes(ctx, t);
    drawBystander(ctx, t);
    drawMascot(ctx, 288, 130, t);
    drawHero(ctx, 108, 128, hero, t);
    drawMember(ctx, 150, 128, t);
    drawFlyer(ctx, 126, 107, t);
    // hands over the flyer (hero reach is drawn before; re-stamp the two hands)
    R(ctx, 125, 109, 3, 3, hero.skin); R(ctx, 133, 109, 3, 3, MEMBER.skin);
  },
};
