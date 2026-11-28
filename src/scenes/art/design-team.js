// Scene illustration: design-team (EDC) — the protagonist fits a wheel onto a half-built rover while
// two teammates steady the frame and read the blueprint. Contract: src/scenes/README-scenes.md
const INK = '#141a26';
const C = {
  wall: '#3d5470', wallB: '#34495f', wallD: '#27384f', peg: '#2c4059',
  steel: '#7f98b3', steelL: '#a9bfd4', steelD: '#4f6784', steelDD: '#34475e',
  must: '#c9a03a', mustL: '#e3c05e', mustD: '#8f6f26',
  org: '#e07a2f', orgD: '#a9521e', orgL: '#f0a050',
  cream: '#e9dfc6', creamD: '#bfb392', navy: '#1c2a45', rubber: '#1f2430', rubberL: '#3a4152',
  wood: '#8b7347', woodL: '#a68c58', woodD: '#5f4d2e',
};

const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
function shape(g, rects, fill, line = INK) {
  for (const [x, y, w, h] of rects) R(g, x - 1, y - 1, w + 2, h + 2, line);
  for (const [x, y, w, h] of rects) R(g, x, y, w, h, fill);
}
function disc(g, cx, cy, r, c) {
  for (let dy = -r; dy <= r; dy++) {
    const hw = Math.floor(Math.sqrt(r * r + r * 0.6 - dy * dy));
    R(g, cx - hw, cy + dy, hw * 2 + 1, 1, c);
  }
}
function wheel(g, cx, cy, r, big = true) {
  disc(g, cx, cy, r + 1, INK);
  disc(g, cx, cy, r, C.rubber);
  if (big) {
    for (let a = 0; a < 12; a++) { // tread nubs
      const px = Math.round(cx + Math.cos(a * Math.PI / 6) * (r - 0.5)), py = Math.round(cy + Math.sin(a * Math.PI / 6) * (r - 0.5));
      P(g, px, py, C.rubberL);
    }
    disc(g, cx, cy, r - 3, C.steelD);
    disc(g, cx, cy, r - 4, C.steel);
    R(g, cx - 3, cy - r + 4, 4, 1, C.steelL);
    disc(g, cx, cy, 2, C.must);
    P(g, cx, cy, C.org); P(g, cx - 1, cy - 1, C.mustL);
    for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) P(g, cx + dx, cy + dy, C.steelDD);
  } else {
    disc(g, cx, cy, r - 1, C.mustL); P(g, cx, cy, '#c43c3c'); P(g, cx - 1, cy - 1, C.cream);
  }
}

// ---------- people ----------
function head(g, x, y, p, style, o = {}) {
  const hair = p.hair, hl = p.hairLight;
  const back = { long: [[x - 9, y + 3, 18, 19]], curly: [[x - 11, y - 1, 22, 12], [x - 12, y + 3, 4, 10], [x + 8, y + 3, 4, 10]],
    pony: [[x + 8, y + 5, 4, 11], [x + 9, y + 14, 3, 5]], topknot: [[x - 3, y - 4, 7, 5]] }[style];
  if (back) shape(g, back, hair);
  shape(g, [[x - 7, y + 3, 14, 13], [x - 8, y + 4, 16, 11]], p.skin);
  R(g, x - 7, y + 14, 14, 2, p.skinShade);
  R(g, x - 8, y + 15, 1, 1, INK); R(g, x + 7, y + 15, 1, 1, INK);
  // face
  const gx = o.gaze || 0, bl = o.blink;
  if (bl) { R(g, x - 4 + gx, y + 10, 2, 1, INK); R(g, x + 2 + gx, y + 10, 2, 1, INK); }
  else { R(g, x - 4 + gx, y + 9, 2, 3, INK); R(g, x + 2 + gx, y + 9, 2, 3, INK); P(g, x - 4 + gx, y + 9, '#fff'); P(g, x + 2 + gx, y + 9, '#fff'); }
  R(g, x - 6, y + 13, 2, 1, '#f29a9a'); R(g, x + 4, y + 13, 2, 1, '#f29a9a');
  if (o.mouth === 'open') { R(g, x - 1, y + 13, 3, 2, INK); P(g, x, y + 14, '#d86a6a'); }
  else if (o.mouth === 'grin') { R(g, x - 2, y + 13, 5, 1, INK); P(g, x - 3, y + 12, INK); P(g, x + 3, y + 12, INK); }
  else R(g, x - 1, y + 14, 3, 1, INK);
  // hair front
  const F = {
    long: () => { shape(g, [[x - 8, y + 1, 16, 7], [x - 9, y + 4, 3, 17], [x + 6, y + 4, 3, 17]], hair); R(g, x - 5, y + 2, 7, 1, hl); },
    messy: () => { shape(g, [[x - 8, y + 1, 16, 5], [x - 6, y - 1, 5, 3], [x + 1, y - 2, 6, 4], [x - 8, y + 5, 7, 3], [x + 2, y + 5, 3, 2], [x - 9, y + 4, 2, 6], [x + 7, y + 4, 2, 5]], hair); R(g, x - 5, y - 1, 3, 1, hl); R(g, x + 2, y - 1, 3, 1, hl); },
    curly: () => { shape(g, [[x - 9, y - 3, 18, 8], [x - 5, y - 5, 5, 3], [x + 2, y - 5, 5, 3], [x - 12, y + 2, 4, 9], [x + 8, y + 2, 4, 9], [x - 8, y + 4, 16, 3]], hair); for (const [a, b] of [[-6, -2], [0, -4], [5, -1], [-9, 3], [9, 4], [-3, 0], [3, 1]]) P(g, x + a, y + b, hl); },
    side: () => { shape(g, [[x - 8, y + 1, 16, 5], [x - 4, y - 1, 10, 3], [x - 8, y + 5, 10, 3], [x + 3, y + 5, 5, 2], [x - 9, y + 4, 2, 6], [x + 7, y + 4, 2, 6]], hair); R(g, x - 2, y, 6, 1, hl); },
    topknot: () => { shape(g, [[x - 8, y + 2, 16, 5], [x - 8, y + 6, 4, 2], [x + 4, y + 6, 4, 2], [x - 9, y + 4, 2, 5], [x + 7, y + 4, 2, 5]], hair); R(g, x - 2, y - 3, 3, 1, hl); R(g, x - 4, y + 1, 9, 1, C.org); },
    pony: () => { shape(g, [[x - 8, y + 1, 16, 5], [x - 8, y + 5, 5, 3], [x + 1, y + 5, 7, 2], [x - 9, y + 4, 2, 6], [x + 7, y + 4, 2, 5]], hair); R(g, x - 4, y + 2, 6, 1, hl); R(g, x + 8, y + 7, 4, 1, C.org); },
    cap: () => { shape(g, [[x - 8, y, 16, 6], [x - 9, y + 4, 2, 5], [x + 7, y + 4, 2, 5]], hair); R(g, x - 8, y, 16, 5, C.org); R(g, x - 7, y + 1, 6, 1, C.orgL); R(g, x - 9, y + 5, 18, 2, C.orgD); R(g, x - 9, y + 4, 18, 1, INK); },
  };
  F[style]();
  if (o.glasses) { // safety glasses: strap + lenses
    R(g, x - 8, y + 9, 16, 1, '#2a3550');
    shape(g, [[x - 6, y + 8, 6, 5], [x + 1, y + 8, 6, 5]], '#bfe9f2', '#e8f3f7');
    R(g, x - 5, y + 9, 4, 3, 'rgba(130,200,225,0.55)'); R(g, x + 2, y + 9, 4, 3, 'rgba(130,200,225,0.55)');
    R(g, x - 4 + gx, y + 9, 2, bl ? 1 : 3, INK); R(g, x + 2 + gx, y + 9, 2, bl ? 1 : 3, INK);
    P(g, x - 5, y + 9, '#fff'); P(g, x + 2, y + 9, '#fff'); R(g, x - 1, y + 9, 2, 1, '#e8f3f7');
  }
}
function body(g, x, y, p, o = {}) {
  // legs + shoes
  shape(g, [[x - 5, y + 28, 4, 7], [x + 1, y + 28, 4, 7]], p.bottom);
  R(g, x - 5, y + 33, 4, 2, p.bottomShade); R(g, x + 1, y + 33, 4, 2, p.bottomShade);
  shape(g, [[x - 6, y + 35, 5, 4], [x + 1, y + 35, 6, 4]], p.shoes);
  // torso
  shape(g, [[x - 6, y + 17, 12, 12]], p.top);
  R(g, x - 5, y + 26, 10, 2, p.topShade);
  R(g, x - 2, y + 17, 4, 11, p.inner);
  if (o.apron) { R(g, x - 5, y + 21, 10, 7, o.apron); R(g, x - 5, y + 21, 10, 1, '#fff2'); }
  R(g, x - 7, y + 19, 2, 3, p.topShade); R(g, x + 5, y + 19, 2, 3, p.topShade);
}
function arm(g, x0, y0, x1, y1, sleeve, skin, handBig = false) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const pts = []; for (let i = 0; i <= n; i++) pts.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), i / n]);
  for (const [x, y] of pts) R(g, x - 2, y - 2, 4, 4, INK);
  for (const [x, y, k] of pts) R(g, x - 1, y - 1, 3, 3, k > 0.7 ? skin : sleeve);
  if (handBig) R(g, x1 - 1, y1 - 1, 4, 4, skin);
}

// ---------- scene ----------
function paintStatic(hero) {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
  const g = cv.getContext('2d');
  // wall
  R(g, 0, 0, 320, 96, C.wall);
  for (let y = 0; y < 96; y += 16) R(g, 0, y + 15, 320, 1, C.wallB);
  for (let x = 0; x < 320; x += 40) R(g, x, 0, 1, 96, C.wallB);
  R(g, 0, 0, 320, 4, C.wallD);
  // floor
  R(g, 0, 96, 320, 84, '#262f45');
  for (let y = 128; y < 180; y += 8) R(g, 0, y, 320, 1, '#202840');
  for (let y = 128, k = 0; y < 180; y += 8, k++) for (let x = (k % 2) * 30; x < 320; x += 60) R(g, x, y, 1, 8, '#202840');
  // bunting
  for (let x = 4; x < 250; x += 9) {
    const sy = 3 + Math.round(Math.sin(x / 250 * Math.PI) * 4);
    const col = [C.org, C.mustL, C.cream, '#4fa3a5', '#b9a6e0'][((x - 4) / 9) % 5];
    R(g, x, sy, 6, 1, col); R(g, x + 1, sy + 1, 4, 1, col); R(g, x + 2, sy + 2, 2, 1, col);
  }
  // pegboard (left)
  R(g, 13, 11, 100, 46, INK); R(g, 14, 12, 98, 44, '#4a617c'); R(g, 14, 12, 98, 1, '#5c7592');
  for (let y = 15; y < 55; y += 4) for (let x = 17; x < 111; x += 4) P(g, x, y, C.peg);
  // tools on pegboard
  const tool = (x, y, fn) => fn(x, y);
  tool(20, 16, (x, y) => { R(g, x, y, 3, 26, C.steelL); R(g, x - 2, y - 2, 7, 5, C.steelL); R(g, x, y - 2, 3, 3, '#4a617c'); R(g, x + 1, y + 20, 2, 6, C.steelD); }); // wrench
  tool(32, 16, (x, y) => { R(g, x, y + 6, 3, 20, C.org); R(g, x - 3, y, 9, 7, C.steel); R(g, x - 3, y, 9, 2, C.steelL); }); // hammer
  tool(46, 18, (x, y) => { R(g, x, y, 2, 12, C.steelD); R(g, x + 5, y, 2, 12, C.steelD); R(g, x, y + 10, 7, 8, C.must); R(g, x + 1, y + 12, 5, 6, C.mustD); }); // pliers
  tool(60, 15, (x, y) => { R(g, x, y, 6, 3, C.steelL); R(g, x + 2, y + 3, 2, 20, C.mustL); R(g, x + 1, y + 18, 4, 7, C.org); }); // screwdriver
  tool(72, 15, (x, y) => { for (let i = 0; i < 4; i++) R(g, x + i * 4, y, 3, 10 + i * 3, i % 2 ? C.steel : C.steelL); R(g, x - 1, y + 20, 16, 4, C.navy); }); // hex keys
  tool(92, 20, (x, y) => { R(g, x, y - 2, 12, 4, C.steelL); R(g, x + 4, y + 2, 4, 24, C.org); }); // saw/clamp
  R(g, 20, 44, 22, 2, '#0006'); // little shadow strip
  // shelf with parts trays
  R(g, 13, 58, 100, 3, C.woodD); R(g, 13, 58, 100, 1, C.wood);
  const trays = [C.org, C.must, '#4fa3a5', C.steel, '#b9a6e0', C.org, C.must];
  trays.forEach((c, i) => { const tx = 15 + i * 14; R(g, tx, 62, 13, 8, INK); R(g, tx + 1, 63, 11, 6, c); R(g, tx + 1, 63, 11, 1, '#fff3'); R(g, tx + 6, 63, 1, 6, INK);
    for (let k = 0; k < 3; k++) { P(g, tx + 2 + k * 2, 65 + (k % 2), C.cream); P(g, tx + 8 + k, 66, C.steelDD); } });
  R(g, 13, 70, 100, 2, '#0004');
  // pegboard 2 with spare wheels (center)
  R(g, 124, 14, 64, 28, INK); R(g, 125, 15, 62, 26, '#4a617c');
  for (let y = 17; y < 40; y += 4) for (let x = 127; x < 186; x += 4) P(g, x, y, C.peg);
  wheel(g, 140, 28, 7); wheel(g, 158, 28, 7); R(g, 168, 19, 16, 4, C.org); R(g, 168, 26, 14, 4, C.must); R(g, 168, 33, 16, 4, '#4fa3a5'); // spare wheels + cable coils
  P(g, 140, 21, INK); P(g, 158, 21, INK);
  // window (right)
  R(g, 250, 7, 62, 50, C.cream); R(g, 251, 8, 60, 48, C.creamD);
  R(g, 254, 11, 54, 42, '#16223a');
  R(g, 254, 11, 54, 14, '#1d2c4a'); R(g, 254, 25, 54, 14, '#243656');
  const pine = (px, py, s) => { for (let i = 0; i < 4; i++) R(g, px - (i * s + s), py + i * 5 * s / 2 | 0, (i * s + s) * 2 + 1, 5, '#0e2a2c'); R(g, px - 1, py + 20, 3, 4, '#0a1a20'); };
  pine(262, 24, 2); pine(280, 18, 3); pine(299, 26, 2);
  R(g, 254, 46, 54, 7, '#0c1a28');
  R(g, 280, 11, 2, 42, C.cream); R(g, 254, 30, 54, 2, C.cream); R(g, 280, 11, 1, 42, C.creamD);
  R(g, 247, 56, 68, 4, C.cream); R(g, 247, 59, 68, 1, C.creamD);
  R(g, 252, 50, 4, 6, C.org); R(g, 252, 50, 4, 1, C.orgL); // plant-pot-ish tiny mug
  // lamp (above rover)
  R(g, 166, 4, 1, 12, INK);
  R(g, 156, 15, 22, 2, INK); R(g, 157, 12, 20, 3, C.must); R(g, 160, 9, 14, 3, C.must); R(g, 160, 9, 14, 1, C.mustL); R(g, 157, 14, 20, 1, C.mustD);
  R(g, 163, 17, 8, 2, '#fff1b0');

  // NPC torsos/heads (behind bench)
  const A = { skin: '#8a5a3c', skinShade: '#6e4630', hair: '#2a1d1a', hairLight: '#43302a', top: '#2c3f66', topShade: '#1f2e4c', inner: C.cream, bottom: '#3a3540', bottomShade: '#2a2630', shoes: '#e9e2d0' };
  const B = { skin: '#f0c39c', skinShade: '#d6a37d', hair: '#2b2230', hairLight: '#4a3c4a', top: C.mustD, topShade: '#6e531c', inner: '#d9c58a', bottom: '#2b2a33', bottomShade: '#1d1c24', shoes: '#e9e2d0' };
  body(g, 150, 60, A, { apron: C.steelD }); head(g, 150, 57, A, 'cap', { gaze: 1, mouth: 'open' });
  body(g, 238, 54, B); head(g, 238, 51, B, 'pony', { gaze: -1, mouth: 'grin' });

  // bench
  R(g, 22, 90, 276, 24, INK);
  R(g, 23, 91, 274, 22, C.wood);
  for (let x = 23; x < 297; x += 34) R(g, x, 91, 1, 22, C.woodD);
  R(g, 23, 91, 274, 1, C.woodL); R(g, 23, 100, 274, 1, '#0000001a'); R(g, 23, 106, 274, 1, C.woodD);
  R(g, 22, 113, 276, 16, INK); R(g, 23, 113, 274, 14, C.steelDD); R(g, 23, 113, 274, 2, C.steelD);
  for (let x = 30; x < 290; x += 52) { R(g, x, 117, 46, 9, C.steelD); R(g, x, 117, 46, 1, C.steel); R(g, x + 19, 121, 8, 2, C.mustD); R(g, x + 19, 121, 8, 1, C.must); }
  R(g, 24, 128, 6, 4, INK); R(g, 290, 128, 6, 4, INK);
  // bench clutter: left (tool tray, bolts), right (battery, mug)
  R(g, 32, 100, 30, 10, INK); R(g, 33, 101, 28, 8, C.steelD); R(g, 33, 101, 28, 1, C.steel);
  for (let i = 0; i < 7; i++) { R(g, 35 + i * 4, 103 + (i * 3) % 3, 3, 3, i % 3 ? C.steelL : C.must); P(g, 36 + i * 4, 104 + (i * 3) % 3, INK); }
  R(g, 66, 105, 16, 3, C.org); R(g, 66, 105, 16, 1, C.orgL); R(g, 64, 103, 6, 6, C.org); P(g, 66, 105, INK); // wrench on bench
  R(g, 232, 98, 20, 11, INK); R(g, 233, 99, 18, 9, '#4fa3a5'); R(g, 233, 99, 18, 2, '#7cc8c8'); R(g, 236, 101, 12, 3, C.navy); R(g, 237, 102, 3, 1, C.mustL); // battery pack
  R(g, 258, 99, 10, 11, INK); R(g, 259, 100, 8, 9, C.cream); R(g, 259, 103, 8, 2, C.org); R(g, 268, 102, 3, 5, INK); R(g, 260, 98, 6, 1, '#6a4a32'); // mug
  R(g, 274, 100, 18, 9, INK); R(g, 275, 101, 16, 7, '#b9a6e0'); R(g, 275, 101, 16, 1, '#d6c8ee'); R(g, 279, 103, 8, 2, C.navy); // club sticker box
  // stray bolts
  P(g, 92, 109, C.steelL); P(g, 96, 107, C.steelL); P(g, 214, 109, C.steelL);

  // rover shadow on bench
  for (let i = 0; i < 4; i++) R(g, 128 + i, 109 + i, 80 - i * 2, 1, 'rgba(10,8,5,0.22)');

  // rover (flat → shear column-wise for the sag)
  const rv = document.createElement('canvas'); rv.width = 84; rv.height = 46; const r = rv.getContext('2d');
  // top plate
  R(r, 1, 12, 82, 12, INK); R(r, 2, 13, 80, 10, C.must); R(r, 2, 13, 80, 1, C.mustL); R(r, 2, 22, 80, 1, C.mustD);
  R(r, 6, 15, 26, 6, C.steelD); R(r, 6, 15, 26, 1, C.steel); P(r, 9, 18, C.org); P(r, 12, 18, C.mustL); P(r, 15, 18, '#7cc8c8'); R(r, 20, 17, 8, 2, INK); // electronics box
  R(r, 36, 14, 1, 8, C.mustD); R(r, 40, 14, 40, 8, INK); R(r, 41, 15, 38, 6, '#2f4f8a'); // solar panel
  for (let x = 41; x < 79; x += 6) R(r, x, 15, 1, 6, '#5d86c4'); R(r, 41, 18, 38, 1, '#5d86c4'); R(r, 41, 15, 38, 1, '#7ea4dc');
  // front face
  R(r, 0, 23, 84, 13, INK); R(r, 1, 24, 82, 11, C.steel); R(r, 1, 24, 82, 1, C.steelL); R(r, 1, 33, 82, 2, C.steelD);
  R(r, 1, 27, 82, 3, C.org); R(r, 1, 27, 82, 1, C.orgL); R(r, 1, 29, 82, 1, C.orgD);
  for (let x = 6; x < 82; x += 12) { P(r, x, 25, C.steelD); P(r, x, 32, C.steelDD); }
  // mast + camera + flag antenna
  R(r, 60, 5, 3, 8, INK); R(r, 61, 6, 1, 7, C.steelL);
  R(r, 55, 0, 13, 7, INK); R(r, 56, 1, 11, 5, C.cream); R(r, 56, 1, 11, 1, '#fff'); R(r, 57, 3, 3, 2, INK); R(r, 62, 3, 3, 2, INK); P(r, 58, 3, '#7cc8c8'); P(r, 63, 3, '#7cc8c8');
  R(r, 78, 1, 1, 12, INK); R(r, 79, 1, 4, 3, C.org); P(r, 79, 1, C.orgL);
  for (let lx = 0; lx < 84; lx++) g.drawImage(rv, lx, 0, 1, 46, 126 + lx, 66 + Math.floor(lx / 28) * 2, 1, 46);
  // bogie arms + axles (world)
  R(g, 134, 100, 4, 5, INK); R(g, 135, 101, 2, 3, C.steelL);       // axle stub, wheel missing
  P(g, 133, 102, C.steelL); P(g, 138, 102, C.steelL); R(g, 131, 103, 11, 3, INK); R(g, 132, 104, 9, 1, C.steelD); // bolts ring
  R(g, 163, 96, 6, 9, INK); R(g, 164, 97, 4, 7, C.steelD);
  wheel(g, 166, 104, 8);
  // tiny temporary wheel under the rear-right corner + wedge block
  R(g, 190, 100, 12, 4, INK); R(g, 191, 100, 10, 3, C.steelD);
  wheel(g, 196, 108, 4, false);
  R(g, 189, 105, 3, 2, '#0006'); // axle line
  // sparkle on the tiny wheel
  P(g, 199, 105, '#fff');
  // NPC arms over rover
  arm(g, 144, 78, 140, 87, A.top, A.skin, true); arm(g, 156, 78, 162, 85, A.top, A.skin, true);
  // blueprint (B holds it up) + arms
  R(g, 208, 68, 28, 20, INK); R(g, 209, 69, 26, 18, '#2c5fa0'); R(g, 209, 69, 26, 1, '#4c82c4');
  for (let y = 72; y < 86; y += 4) R(g, 211, y, 22, 1, '#4c82c466');
  R(g, 213, 74, 14, 5, '#cfe4f7'); R(g, 214, 75, 12, 3, '#2c5fa0'); R(g, 214, 79, 3, 2, '#cfe4f7'); R(g, 223, 79, 3, 2, '#cfe4f7'); R(g, 217, 72, 2, 2, '#cfe4f7'); P(g, 226, 83, '#cfe4f7'); R(g, 228, 81, 4, 1, '#cfe4f7');
  R(g, 229, 70, 4, 4, '#cfe4f7'); P(g, 230, 71, '#2c5fa0'); // tiny wheel note
  arm(g, 231, 73, 233, 84, B.top, B.skin, true); arm(g, 244, 73, 238, 82, B.top, B.skin, true);
  R(g, 228, 83, 6, 3, B.skin);
  // light: lamp cone + bench pool + vignette
  for (let y = 19; y < 96; y++) { const hw = 6 + Math.floor((y - 19) * 0.72); R(g, 167 - hw, y, hw * 2, 1, 'rgba(255,196,90,0.07)'); if (y > 30) { const h2 = Math.floor(hw * 0.6); R(g, 167 - h2, y, h2 * 2, 1, 'rgba(255,200,100,0.07)'); } }
  for (let i = 0; i < 5; i++) R(g, 118 + i * 2, 90 + i, 100 - i * 4, 1, 'rgba(255,200,100,0.07)');
  // window cool light spill onto the right bench
  for (let i = 0; i < 6; i++) R(g, 240 + i, 90 + i * 2, 56 - i * 2, 2, 'rgba(110,160,220,0.05)');

  // hero (protagonist) body
  const hx = 107, hy = 86;
  body(g, hx, hy, hero, { apron: null });
  head(g, hx, hy, hero, hero.hairStyle, { glasses: true, mouth: 'open', gaze: 1 });
  R(g, hx - 7, hy + 39, 14, 2, 'rgba(0,0,0,0.25)');

  // vignette
  const vg = [[0, 'rgba(8,12,24,0.28)'], [1, 'rgba(8,12,24,0.16)'], [2, 'rgba(8,12,24,0.08)']];
  vg.forEach(([i, c]) => { const s = 10 + i * 10; R(g, 0, 0, s, 180, c); R(g, 320 - s, 0, s, 180, c); R(g, 0, 0, 320, s / 2, c); });
  // quiet bottom: darken softly for the dialogue box
  R(g, 0, 132, 320, 48, 'rgba(12,16,32,0.35)');
  return cv;
}

const cache = new Map();

export default {
  id: 'design-team',
  draw(ctx, { w, h, t = 0, hero }) {
    const H = hero || { id: 'x', hairStyle: 'long', skin: '#f2c9a8', skinShade: '#dba98a', hair: '#1f1b24', hairLight: '#3a3442', top: '#2f8f8f', topShade: '#226b6b', inner: '#f4f1ea', bottom: '#2b2a33', bottomShade: '#1d1c24', shoes: '#e9e2d0' };
    let cv = cache.get(H.id);
    if (!cv) { cv = paintStatic(H); cache.set(H.id, cv); }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, 0, 0, 320, 180, 0, 0, w, h);

    // rain on the window
    ctx.save(); ctx.beginPath(); ctx.rect(254, 11, 54, 42); ctx.clip();
    for (let i = 0; i < 16; i++) {
      const x = 255 + ((i * 37) % 53), sp = 40 + (i * 13) % 25;
      const y = Math.floor(((t * sp) + i * 17) % 50) + 6;
      R(ctx, x, y, 1, 3, 'rgba(190,215,240,0.55)');
    }
    // static glass streaks (drips)
    for (const [x, y0, l] of [[258, 14, 12], [271, 22, 18], [290, 12, 9], [302, 26, 14]]) { const d = Math.floor((t * 4 + x) % l); R(ctx, x, y0, 1, l, 'rgba(180,205,235,0.18)'); R(ctx, x, y0 + d, 1, 2, 'rgba(220,235,250,0.6)'); }
    ctx.restore();

    // lamp flicker
    const fl = (Math.floor(t * 6) % 11 === 0) ? 0.12 : 0;
    if (fl) R(ctx, 163, 17, 8, 2, `rgba(20,16,30,${fl * 4})`);
    R(ctx, 160, 19, 14, 1, `rgba(255,220,130,${0.18 + 0.05 * Math.sin(t * 3)})`);

    // hero live parts: arms + the wheel being fitted
    const hx = 107, hy = 86;
    const wob = Math.round(Math.sin(t * 2.4) * 2), up = Math.round(Math.sin(t * 4.8));
    const wx = 127 + wob, wy = 102 + up;
    arm(ctx, hx - 6, hy + 21, wx - 6, wy + 5, H.top, H.skin, true);
    wheel(ctx, wx, wy, 8);
    arm(ctx, hx + 6, hy + 21, wx - 7, wy - 3, H.top, H.skin, true);
    R(ctx, wx - 8, wy - 4, 3, 3, H.skin); R(ctx, wx - 8, wy + 3, 3, 3, H.skin);
    // effort lines + sparks when the wheel meets the axle
    if (wob >= 1) { R(ctx, wx + 8, wy - 7, 3, 1, '#ffd98a'); R(ctx, wx + 9, wy - 4, 2, 1, '#ffd98a'); P(ctx, wx + 10, wy + 4, C.orgL); }
    if (wob <= -1) { R(ctx, wx - 3, wy - 11, 1, 3, '#cfe4f7'); R(ctx, wx + 3, wy - 11, 1, 3, '#cfe4f7'); }
    // blink + sweat drop
    if (Math.floor(t * 10) % 40 === 0) { R(ctx, hx - 4, hy + 9, 2, 3, '#bfe9f2'); R(ctx, hx + 2, hy + 9, 2, 3, '#bfe9f2'); R(ctx, hx - 4, hy + 10, 2, 1, INK); R(ctx, hx + 2, hy + 10, 2, 1, INK); }
    const sw = Math.floor(t * 3) % 6; R(ctx, hx - 11, hy + 6 + sw, 2, 3, '#bfe9f2'); P(ctx, hx - 11, hy + 6 + sw, '#fff');
    // tiny wheel gives a little wobble glint
    if (Math.floor(t * 3) % 2) P(ctx, 194, 108, '#fff'); else P(ctx, 198, 111, '#fff');
  },
};
