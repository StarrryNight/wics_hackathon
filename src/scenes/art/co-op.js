// Scene illustration: co-op · Alumni Centre. Contract: src/scenes/README-scenes.md
// Protagonist points at a sketch in a tidy portfolio; two interviewers across the table;
// one loose page slides off the table edge.

const W = 320, H = 180;
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

const C = {
  wall: '#e8e0cc', wallLo: '#d9d0b8', wallHi: '#f3edda', sage: '#9db39a', sageD: '#78917a', sageL: '#bccbb5',
  char: '#3a4048', charL: '#565d66', navy: '#2a3a5c', navyL: '#3f5382',
  wood: '#c99a5b', woodL: '#dcb273', woodD: '#a8793f', woodDD: '#7e5630', floor: '#bd8f56', floorD: '#a97d49',
  glass: '#c5d8de', glassD: '#a9c0c9', glassL: '#e3eef0', frame: '#efe8d4', frameD: '#cfc6ac',
  paper: '#f7f3e6', paperD: '#e0d9c2', ink: '#4a4a52', green: '#2f5a43', greenL: '#46785a', pot: '#b86a4a',
  line: '#2b2430', skinI: '#f0c39c', skinIS: '#d6a37d', skinJ: '#a9714a', skinJS: '#8a5a3c',
};

function px(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }

// ---------- static background ----------
function buildStatic() {
  const cv = mk(), g = cv.getContext('2d');
  // wall
  R(g, 0, 0, W, 78, C.wall);
  for (let x = 0; x < W; x += 20) R(g, x, 0, 1, 62, C.wallHi);          // soft panel seams
  // wainscot (honey timber)
  R(g, 0, 62, W, 16, C.wood); R(g, 0, 62, W, 2, C.woodL); R(g, 0, 64, W, 1, C.woodD);
  for (let x = 0; x < W; x += 16) { R(g, x, 66, 1, 12, C.woodD); R(g, x + 1, 66, 1, 12, C.woodL); }
  R(g, 0, 77, W, 1, C.woodDD);
  // floor planks
  R(g, 0, 78, W, 102, C.floor);
  for (let y = 80; y < H; y += 7) R(g, 0, y, W, 1, C.floorD);
  for (let y = 78, r = 0; y < H; y += 7, r++) for (let x = (r * 37) % 53; x < W; x += 53) R(g, x, y, 1, 7, C.floorD);
  // windows (tall, with rain streak slots drawn dynamically)
  for (const wx of [18, 238]) {
    R(g, wx - 3, 3, 70, 74, C.frameD); R(g, wx - 2, 2, 68, 74, C.frame);
    R(g, wx, 5, 64, 70, C.glass);
    for (let y = 5; y < 75; y += 2) R(g, wx, y, 64, 1, y % 4 === 1 ? C.glassL : C.glass); // pale gradient
    R(g, wx, 5, 64, 14, C.glassL);
    // distant evergreens in the rain
    for (let i = 0; i < 6; i++) {
      const tx = wx + 4 + i * 10 + (i % 2) * 2, th = 16 + (i * 7) % 11, ty = 75 - th;
      for (let r = 0; r < th; r += 2) { const hw = 1 + (r >> 1) * 1; R(g, tx + 4 - (hw >> 1) - 1, ty + r, hw + 2, 2, i % 2 ? '#7c9c8e' : '#6f917f'); }
    }
    R(g, wx, 58, 64, 17, '#a8bfb4');
    // mullions
    R(g, wx + 31, 5, 2, 70, C.frame); R(g, wx, 38, 64, 2, C.frame);
    R(g, wx - 4, 76, 72, 3, C.frame); R(g, wx - 4, 79, 72, 1, C.frameD);
  }
  // wall art & shelf between windows
  R(g, 142, 14, 36, 26, C.frameD); R(g, 143, 15, 34, 24, C.charL); R(g, 145, 17, 30, 20, C.paper);
  R(g, 147, 28, 8, 7, C.sage); R(g, 156, 21, 8, 14, C.navyL); R(g, 165, 25, 8, 10, C.wood);
  R(g, 148, 19, 14, 2, C.sageD);
  // evergreen plant in tall pot (left of table, right of window)
  plant(g, 46, 70);
  plant(g, 300, 70, true);
  // rug under table (sage with cream stripe)
  R(g, 46, 98, 210, 76, C.sageD); R(g, 48, 100, 206, 72, C.sage);
  R(g, 52, 104, 198, 1, C.sageL); R(g, 52, 168, 198, 1, C.sageL); R(g, 52, 104, 1, 65, C.sageL); R(g, 249, 104, 1, 65, C.sageL);
  for (let x = 48; x < 254; x += 4) { R(g, x, 98, 2, 2, C.wallHi); R(g, x, 172, 2, 2, C.wallHi); }
  return cv;
}

function plant(g, x, y, small) {
  R(g, x - 6, y + 12, 14, 12, C.pot); R(g, x - 7, y + 10, 16, 3, '#cf8460'); R(g, x - 6, y + 22, 14, 2, '#8e4f35');
  const cols = [C.green, C.greenL];
  for (let r = 0; r < 20; r += 2) { const hw = 3 + (r >> 1) * 1; R(g, x + 1 - hw, y - 10 + r, hw * 2 + 1, 2, cols[(r >> 1) & 1]); }
  R(g, x + 1, y + 8, 1, 3, C.woodDD);
}

// ---------- characters ----------
const NPC = {
  a: { skin: '#e7b894', skinS: '#cc9874', hair: '#2b2430', top: C.char, topS: '#2a2f36', shirt: C.paper, glasses: true, bun: true },
  b: { skin: '#9b6a48', skinS: '#7f5538', hair: '#4a3328', top: C.sageD, topS: '#5f7863', shirt: C.paper, glasses: false, bun: false },
};
// seated interviewer; (x, y) = head top-left centre x. Visible torso goes down to table edge.
function drawNpc(g, x, y, n, t, blinkOff, lookX) {
  const o = C.line;
  R(g, x - 13, y + 8, 26, 30, o); R(g, x - 12, y + 9, 24, 29, C.charL); R(g, x - 12, y + 9, 24, 2, '#6b737d'); // chair back
  // torso
  R(g, x - 10, y + 12, 20, 22, o); R(g, x - 9, y + 13, 18, 21, n.top); R(g, x - 9, y + 13, 3, 21, n.topS);
  R(g, x - 3, y + 13, 7, 6, n.shirt); R(g, x - 1, y + 13, 3, 4, n.skin);
  if (n.bun) R(g, x + 2, y + 19, 1, 14, C.charL); // lapel
  // head
  R(g, x - 8, y - 1, 16, 14, o);
  R(g, x - 7, y, 14, 12, n.skin); R(g, x - 7, y + 9, 14, 3, n.skin); R(g, x - 7, y + 5, 2, 6, n.skinS);
  // hair
  if (n.bun) {
    R(g, x - 3, y - 6, 8, 6, o); R(g, x - 2, y - 5, 6, 4, n.hair);
    R(g, x - 8, y - 2, 16, 4, o); R(g, x - 7, y - 1, 14, 5, n.hair); R(g, x - 8, y + 2, 2, 8, n.hair); R(g, x + 6, y + 2, 2, 8, n.hair);
  } else {
    R(g, x - 8, y - 3, 16, 5, o); R(g, x - 7, y - 2, 14, 5, n.hair); R(g, x - 8, y + 1, 2, 5, n.hair); R(g, x + 6, y + 1, 2, 5, n.hair);
    R(g, x - 5, y + 2, 4, 2, n.hair);
  }
  // face
  const bl = blinkOff;
  const ex = lookX;
  if (bl) { R(g, x - 4 + ex, y + 6, 2, 1, o); R(g, x + 2 + ex, y + 6, 2, 1, o); }
  else { R(g, x - 4 + ex, y + 5, 2, 2, o); R(g, x + 2 + ex, y + 5, 2, 2, o); }
  if (n.glasses) { R(g, x - 5, y + 4, 4, 1, '#8a8f99'); R(g, x + 1, y + 4, 4, 1, '#8a8f99'); R(g, x - 5, y + 7, 4, 1, '#8a8f99'); R(g, x + 1, y + 7, 4, 1, '#8a8f99'); R(g, x - 1, y + 5, 2, 1, '#8a8f99'); }
  R(g, x - 6, y + 8, 2, 1, '#f29a9a'); R(g, x + 4, y + 8, 2, 1, '#f29a9a');
  R(g, x - 1, y + 10, 3, 1, '#a0524f');
}

function hairBack(g, x, y, hero, o) {
  const h = hero, s = h.hairStyle;
  if (s === 'long') { R(g, x - 8, y - 2, 16, 18, o); R(g, x - 7, y - 1, 14, 16, h.hair); R(g, x - 7, y + 12, 14, 3, h.hairLight); }
  else if (s === 'curly') { R(g, x - 10, y - 4, 20, 18, o); R(g, x - 9, y - 3, 18, 16, h.hair); R(g, x - 7, y - 5, 14, 2, o); R(g, x - 6, y - 4, 12, 2, h.hair); R(g, x - 10, y + 2, 1, 6, o); }
  else if (s === 'topknot') { R(g, x - 3, y - 8, 7, 7, o); R(g, x - 2, y - 7, 5, 5, h.hair); R(g, x - 1, y - 7, 2, 2, h.hairLight); }
}
function hairFront(g, x, y, hero, o) {
  const h = hero, s = hero.hairStyle;
  if (s === 'long') {
    R(g, x - 8, y - 2, 16, 7, o); R(g, x - 7, y - 1, 14, 6, h.hair); R(g, x - 4, y, 4, 1, h.hairLight);
    R(g, x - 7, y + 5, 2, 7, h.hair); R(g, x + 5, y + 5, 2, 7, h.hair);
  } else if (s === 'messy') {
    R(g, x - 8, y - 2, 16, 6, o); R(g, x - 7, y - 1, 14, 5, h.hair);
    R(g, x - 5, y - 4, 3, 3, o); R(g, x - 4, y - 3, 1, 2, h.hair); R(g, x + 1, y - 5, 3, 4, o); R(g, x + 2, y - 4, 1, 3, h.hair); R(g, x + 5, y - 3, 3, 3, o); R(g, x + 5, y - 2, 2, 1, h.hair);
    R(g, x - 7, y + 3, 3, 4, h.hair); R(g, x + 5, y + 3, 2, 3, h.hair); R(g, x - 4, y + 4, 5, 1, h.hair); R(g, x - 5, y + 2, 3, 2, h.hairLight);
  } else if (s === 'curly') {
    R(g, x - 7, y - 1, 14, 5, h.hair); R(g, x - 6, y + 3, 12, 1, h.hair);
    R(g, x - 4, y - 1, 2, 1, h.hairLight); R(g, x + 1, y, 3, 1, h.hairLight);
    R(g, x - 9, y + 1, 3, 8, h.hair); R(g, x + 6, y + 1, 3, 8, h.hair);
  } else if (s === 'side') {
    R(g, x - 8, y - 2, 16, 6, o); R(g, x - 7, y - 1, 14, 5, h.hair); R(g, x - 8, y - 3, 6, 2, o); R(g, x - 7, y - 2, 4, 1, h.hair);
    R(g, x - 7, y + 3, 3, 4, h.hair); R(g, x + 5, y + 3, 2, 3, h.hair);
    R(g, x - 3, y + 1, 7, 2, h.hairLight); R(g, x - 2, y + 3, 4, 1, h.hair); R(g, x + 4, y, 1, 3, h.hair);
  } else { // topknot
    R(g, x - 8, y - 2, 16, 6, o); R(g, x - 7, y - 1, 14, 5, h.hair); R(g, x - 3, y, 6, 1, h.hairLight);
    R(g, x - 7, y + 3, 2, 4, h.hair); R(g, x + 5, y + 3, 2, 4, h.hair); R(g, x - 4, y + 3, 8, 1, h.hair);
  }
}

// Protagonist: x = centre, y = head top. Stands facing us, head turned toward the sketch (left),
// arm stretched out to point. Total ~34 px tall.
function drawHero(g, x, y, hero, t) {
  const o = hero.outline, h = hero;
  const bob = (Math.sin(t * 2.2) > 0.6) ? 1 : 0; // tiny excited bob
  y += bob;
  // legs + shoes
  R(g, x - 6, y + 24, 12, 8, o); R(g, x - 5, y + 24, 5, 7, h.bottom); R(g, x + 1, y + 24, 5, 7, h.bottom); R(g, x - 5, y + 24, 1, 7, h.bottomShade);
  R(g, x - 7, y + 31, 7, 4, o); R(g, x, y + 31, 7, 4, o); R(g, x - 6, y + 32, 5, 2, h.shoes); R(g, x + 1, y + 32, 5, 2, h.shoes);
  // back arm (right side of screen) down at side
  R(g, x + 6, y + 14, 5, 11, o); R(g, x + 7, y + 15, 3, 8, h.top); R(g, x + 7, y + 23, 3, 2, h.skin);
  hairBack(g, x, y, h, o);
  // torso
  R(g, x - 7, y + 12, 14, 14, o); R(g, x - 6, y + 13, 12, 12, h.top); R(g, x - 6, y + 13, 3, 12, h.topShade);
  R(g, x - 2, y + 13, 5, 4, h.inner === h.top ? h.topShade : h.inner); R(g, x - 1, y + 13, 3, 2, h.skin);
  R(g, x - 6, y + 22, 12, 1, h.topShade);
  // head
  R(g, x - 8, y - 1, 16, 14, o); R(g, x - 7, y, 14, 12, h.skin); R(g, x - 6, y + 12, 12, 1, o); R(g, x + 4, y + 6, 3, 5, h.skinShade);
  // eyes look left toward the sketch
  R(g, x - 5, y + 5, 2, 3, '#1b1620'); R(g, x + 1, y + 5, 2, 3, '#1b1620'); px(g, x - 5, y + 5, '#ffffff'); px(g, x + 1, y + 5, '#ffffff');
  R(g, x - 6, y + 9, 2, 1, '#f29a9a'); R(g, x + 3, y + 9, 2, 1, '#f29a9a');
  R(g, x - 2, y + 10, 3, 1, '#a0524f'); R(g, x - 1, y + 9, 1, 1, '#8a3d3d'); // small open smile
  hairFront(g, x, y, h, o);
  // pointing arm: shoulder (x-6,y+15) -> out to the left, slightly down
  R(g, x - 26, y + 13, 21, 7, o); R(g, x - 25, y + 14, 20, 5, h.top); R(g, x - 25, y + 18, 20, 1, h.topShade);
  R(g, x - 33, y + 14, 8, 5, o); R(g, x - 32, y + 15, 7, 3, h.skin); R(g, x - 38, y + 16, 6, 2, o); R(g, x - 37, y + 16, 5, 1, h.skin); // finger
  R(g, x - 33, y + 18, 3, 2, o); R(g, x - 32, y + 18, 2, 1, h.skinShade);
}

// ---------- scene pieces drawn per frame / once ----------
function drawTable(g) {
  const tx = 56, ty = 94, tw = 168, th = 30;
  R(g, tx + 4, ty + th + 6, tw - 4, 6, 'rgba(60,70,60,0.35)');       // soft shadow on rug
  // legs
  R(g, tx + 6, ty + th, 6, 18, C.woodDD); R(g, tx + tw - 12, ty + th, 6, 18, C.woodDD);
  R(g, tx + 7, ty + th, 2, 18, C.woodD); R(g, tx + tw - 11, ty + th, 2, 18, C.woodD);
  // top
  R(g, tx - 1, ty - 1, tw + 2, th + 2, C.woodDD);
  R(g, tx, ty, tw, th, C.woodL);
  for (let y = ty + 3; y < ty + th; y += 5) R(g, tx, y, tw, 1, C.wood);
  for (let i = 0; i < 6; i++) R(g, tx + 14 + i * 27, ty + 2 + (i % 3) * 8, 10, 1, C.woodD);
  R(g, tx, ty, tw, 1, '#e9c88c');
  // front edge
  R(g, tx - 1, ty + th, tw + 2, 5, C.woodD); R(g, tx - 1, ty + th, tw + 2, 1, C.wood); R(g, tx - 1, ty + th + 4, tw + 2, 1, C.woodDD);
}

function drawPortfolio(g) {
  // navy binder, open, tidy; pages squared up
  const x = 118, y = 99;
  R(g, x - 2, y - 1, 78, 26, C.navy); R(g, x - 1, y, 76, 24, C.navyL);
  R(g, x, y + 1, 37, 22, C.paper); R(g, x + 37, y + 1, 37, 22, C.paper);
  R(g, x + 36, y + 1, 2, 22, C.paperD);
  R(g, x, y + 22, 74, 1, C.paperD);
  // left page: tidy grid of thumbnails + text lines
  R(g, x + 3, y + 3, 14, 9, C.sage); R(g, x + 4, y + 8, 12, 3, C.sageD); R(g, x + 19, y + 3, 14, 9, C.sageL); R(g, x + 23, y + 5, 6, 5, C.charL);
  R(g, x + 3, y + 14, 30, 1, C.ink); R(g, x + 3, y + 16, 24, 1, '#b5b2a6'); R(g, x + 3, y + 18, 28, 1, '#b5b2a6'); R(g, x + 3, y + 20, 18, 1, '#b5b2a6');
  // right page: project sketch (app wireframe + gear + arrows)
  const sx = x + 41;
  R(g, sx, y + 3, 11, 17, C.ink); R(g, sx + 1, y + 4, 9, 15, C.paper); R(g, sx + 2, y + 5, 7, 3, C.sage); R(g, sx + 2, y + 9, 3, 3, C.wood); R(g, sx + 6, y + 9, 3, 3, C.sageL); R(g, sx + 2, y + 13, 7, 1, C.ink); R(g, sx + 2, y + 15, 5, 1, '#b5b2a6'); R(g, sx + 4, y + 17, 3, 1, C.ink);
  R(g, sx + 13, y + 6, 1, 9, C.ink); R(g, sx + 13, y + 6, 5, 1, C.ink); R(g, sx + 17, y + 5, 1, 3, C.ink); // arrow
  R(g, sx + 20, y + 4, 9, 9, C.navyL); R(g, sx + 22, y + 6, 5, 5, C.paper); R(g, sx + 23, y + 7, 3, 3, C.navyL); // gear/box
  R(g, sx + 19, y + 14, 14, 1, C.ink); R(g, sx + 19, y + 16, 10, 1, '#b5b2a6'); R(g, sx + 19, y + 18, 13, 1, '#b5b2a6');
  // gold highlight star on sketch (what the hero points at)
  R(g, sx + 14, y + 17, 3, 3, '#e9b84a'); R(g, sx + 15, y + 16, 1, 5, '#e9b84a'); R(g, sx + 13, y + 18, 5, 1, '#e9b84a');
  // paper clip and tabs along the edge
  R(g, x + 74, y + 4, 3, 4, C.sageD); R(g, x + 74, y + 10, 3, 4, C.wood); R(g, x + 74, y + 16, 3, 4, C.charL);
}

function drawProps(g) {
  // interviewers' side: coffee mug + notepad + pen
  R(g, 76, 100, 14, 10, C.paper); R(g, 76, 100, 14, 1, C.paperD); R(g, 78, 103, 9, 1, '#b5b2a6'); R(g, 78, 105, 7, 1, '#b5b2a6'); R(g, 79, 107, 5, 1, '#b5b2a6');
  R(g, 91, 103, 1, 6, C.navy);
  R(g, 200, 100, 7, 7, '#e5dfcb'); R(g, 201, 101, 5, 3, '#6b4a32'); R(g, 207, 102, 2, 3, '#e5dfcb'); R(g, 200, 107, 7, 1, C.woodD);
  // tidy stationery near the hero side: pen cup
  R(g, 211, 98, 5, 6, C.sageD); R(g, 212, 95, 1, 3, C.navy); R(g, 214, 94, 1, 4, C.pot);
  // laptop-less: name tent cards
  R(g, 108, 97, 6, 3, C.paper); R(g, 172, 97, 6, 3, C.paper);
}

function drawLoosePage(g, t) {
  // one loose sheet half over the front edge, tilting; slides with a slow loop
  const sl = Math.floor((Math.sin(t * 0.9) + 1) * 1.5);       // 0..2 px slide
  const x = 100, y = 112 + sl;
  // sheet is a skewed parallelogram (rows shift) so it reads as tilted
  for (let r = 0; r < 20; r++) {
    const yy = y + r, off = (r >> 2);
    const edge = 129;
    if (yy >= edge + 2) { R(g, x - off - 1, yy, 15, 1, '#d9d2bb'); continue; }
    R(g, x - off - 1, yy, 1, 1, C.line); R(g, x - off + 13, yy, 1, 1, C.line);
    R(g, x - off, yy, 13, 1, r > 14 ? C.paperD : C.paper);
  }
  // doodled lines on the sheet (not on the part hanging beyond edge necessarily)
  R(g, 99, y + 3, 9, 1, '#b5b2a6'); R(g, 98, y + 5, 7, 1, '#b5b2a6'); R(g, 97, y + 8, 6, 5, C.sageL); R(g, 97, y + 8, 6, 1, C.sage);
  // motion ticks
  if (Math.sin(t * 0.9) > 0) { R(g, 118, y + 6, 3, 1, '#8a7a5a'); R(g, 119, y + 9, 2, 1, '#8a7a5a'); }
  R(g, 98, y + 19 - 1, 14, 1, C.line);
  // cast shadow on the rug under the paper
  R(g, 93, 134 + sl, 14, 2, 'rgba(60,70,60,0.35)');
}

// ---------- module ----------
let bg = null, mid = null;
function ensure() {
  if (bg) return;
  bg = buildStatic();
  mid = mk();
  const g = mid.getContext('2d');
  drawTable(g);
  drawPortfolio(g);
  drawProps(g);
}

const lastHero = { id: null, cv: null };

export default {
  id: 'co-op',
  draw(ctx, { w, h, t, hero }) {
    ensure();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0, W, H, 0, 0, w, h);

    // animated rain on the windows
    for (const wx of [18, 238]) {
      for (let i = 0; i < 9; i++) {
        const sx = wx + 3 + ((i * 7 + 3) % 58);
        const sy = 5 + Math.floor(((t * (22 + i * 3) + i * 17) % 80));
        if (sy < 72) { R(ctx, sx, sy, 1, 3, '#f1f8fa'); R(ctx, sx, sy + 3, 1, 1, '#9db8c2'); }
      }
      // drops sliding down the pane
      for (let i = 0; i < 3; i++) { const dx = wx + 8 + i * 21, dy = 8 + Math.floor((t * 6 + i * 23) % 62); R(ctx, dx, dy, 1, 2, '#e7f1f3'); R(ctx, dx, dy + 2, 1, 1, '#8fb0bb'); }
    }

    // interviewers (seated behind the table)
    const blink = (n) => (Math.floor(t * 10 + n * 17) % 47) === 0;
    drawNpc(ctx, 112, 64, NPC.a, t, blink(1), 1);
    drawNpc(ctx, 176, 66, NPC.b, t, blink(2), 0);
    // nodding / pen tap on right interviewer
    if (Math.floor(t * 2) % 2) R(ctx, 190, 91, 1, 3, C.navy);

    ctx.drawImage(mid, 0, 0, W, H, 0, 0, w, h);

    // protagonist
    drawHero(ctx, 238, 98, hero, t);
    drawLoosePage(ctx, t);

    // pale morning light shafts from the windows across the rug/table (warm additive-ish)
    ctx.fillStyle = 'rgba(255,244,214,0.16)';
    for (let i = 0; i < 4; i++) { const bx = 70 + i * 16; for (let r = 0; r < 40; r += 1) R(ctx, bx + r * 1 - 10, 98 + r, 8, 1, 'rgba(255,244,214,0.13)'); }
    // tiny dust motes in light
    for (let i = 0; i < 6; i++) {
      const mx = 60 + ((i * 41 + Math.floor(t * 3)) % 130), my = 90 + ((i * 23 + Math.floor(t * 2 + i)) % 36);
      R(ctx, mx, my, 1, 1, '#fffbe8');
    }
    // vignette-soft bottom for dialogue: slightly dim the bottom band
    R(ctx, 0, 140, w, 40, 'rgba(58,64,58,0.12)');
  },
};
