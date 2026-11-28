// Pixel-art core: a tiny integer pixel buffer + helpers shared by tiles.js and sprites.js.
//
// API
//   PPM                       art pixels per world metre (2 → one art pixel = 0.5 m). Everything in
//                             src/art is authored for this scale. The world should be rasterised at
//                             PPM px/m and upscaled with nearest-neighbour by an INTEGER factor
//                             (camera zoom 2, 4, 6, 8 css-px/m ⇒ ×1, ×2, ×3, ×4) for a crisp grid.
//   rng(seed)                 deterministic PRNG → () => [0,1)
//   bayer(x, y)               4×4 ordered-dither threshold in (0,1)
//   u32(hex)                  '#rgb' | '#rrggbb' | '#rrggbbaa' → packed ABGR (ImageData order)
//   hexOf(u32)                inverse of u32 (→ '#rrggbbaa' or '#rrggbb')
//   new Pix(w, h, {wrap})     pixel buffer; wrap=true makes every draw call tile seamlessly
//     .set(x,y,c) .get(x,y) .rect(x,y,w,h,c) .disc(cx,cy,r,c) .ellipse(cx,cy,rx,ry,c) .line(x0,y0,x1,y1,c)
//     .outline(fn)            give every empty pixel touching the sprite an outline colour
//                             (fn(neighbourHex) → hex; defaults to palette.outline)
//     .canvas()               → HTMLCanvasElement (cached until the buffer changes)
//     .flipX()                → new mirrored Pix
//   scaled(canvas, k)         nearest-neighbour ×k copy (for previews / screen-space sprites)
//   crisp(g)                  hard-edge pass for a canvas you drew paths into: every pixel's alpha
//                             becomes 0 or 255 (kills the anti-aliased fringe of fills/strokes)

export const PPM = 2;

export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const cache = new Map();
export function u32(hex) {
  if (typeof hex === 'number') return hex;
  let v = cache.get(hex);
  if (v !== undefined) return v;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  cache.set(hex, v);
  return v;
}
export function hexOf(v) {
  const r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255, a = v >>> 24;
  const s = '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return a === 255 ? s : s + a.toString(16).padStart(2, '0');
}

export class Pix {
  constructor(w, h, { wrap = false } = {}) {
    this.w = w; this.h = h; this.wrap = wrap;
    this.d = new Uint32Array(w * h);
    this._cv = null;
  }
  idx(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (this.wrap) { x = ((x % this.w) + this.w) % this.w; y = ((y % this.h) + this.h) % this.h; }
    else if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return y * this.w + x;
  }
  set(x, y, c) { const i = this.idx(x, y); if (i >= 0) { this.d[i] = u32(c); this._cv = null; } return this; }
  get(x, y) { const i = this.idx(x, y); return i >= 0 ? this.d[i] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  // c may be a colour or fn(x, y, dx, dy) → colour|null for shaded fills
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const col = typeof c === 'function' ? c(x, y, dx, dy) : c;
        if (col) this.set(x, y, col);
      }
    return this;
  }
  disc(cx, cy, r, c) { return this.ellipse(cx, cy, r, r, c); }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }
  outline(fn, { skip = 0 } = {}) {
    const src = this.d.slice();
    const at = (x, y) => { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return src[y * this.w + x]; };
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x] >>> 24) continue;
        // prefer the neighbour below/right so the outline reads as the darker side
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
          const n = at(x + dx, y + dy);
          if ((n >>> 24) === 255 && n !== skip) { this.d[y * this.w + x] = u32(fn(hexOf(n))); break; }
        }
      }
    this._cv = null;
    return this;
  }
  flipX() {
    const p = new Pix(this.w, this.h, { wrap: this.wrap });
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.d[y * this.w + x] = this.d[y * this.w + (this.w - 1 - x)];
    return p;
  }
  canvas() {
    if (this._cv) return this._cv;
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d');
    g.putImageData(new ImageData(new Uint8ClampedArray(this.d.slice().buffer), this.w, this.h), 0, 0);
    return (this._cv = c);
  }
}

export function scaled(src, k) {
  const c = document.createElement('canvas');
  c.width = src.width * k; c.height = src.height * k;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function crisp(g) {
  const { width: w, height: h } = g.canvas;
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i];
    if (a === 255 || a === 0) continue;
    d[i] = a < 128 ? 0 : 255; // ImageData is un-premultiplied, so the rgb is already the true colour
  }
  g.putImageData(img, 0, 0);
}
