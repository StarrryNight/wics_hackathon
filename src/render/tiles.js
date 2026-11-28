// Bitmap tile cache for the static world.
//
// The static scene is split into N stacked layers (e.g. [ground, buildings]); each tile holds one
// canvas per layer, rendered lazily at a given scale (device px per metre) and kept in an LRU.
// Tiles are aligned to integer device pixels, so as long as the camera origin is snapped to whole
// device pixels (see snapOrigin) the blits are 1:1 copies with no resampling and no seams.
//
// While the zoom changes, tiles from the last fully-rendered scale are stretched as a fallback
// and the new scale fills in over a few frames (time-budgeted), so zooming never hitches.

export class TileCache {
  // layers: array of (g, view, scale) => boolean  — draw that layer's static content in world
  //         coordinates (transform already set) and return whether anything was drawn.
  // smoothing: false for pixel art — tile contexts and blits then use nearest-neighbour sampling
  // opaque(rect): optional — true if layer 0 fully covers this world rect (lets the caller skip
  //   drawing whatever is underneath, e.g. the sea, when every visible tile is opaque)
  // artPPM: pixel-art mode — when scale is a whole multiple of artPPM, each layer is painted at
  //   artPPM px/m into a small scratch canvas and blown up ×(scale/artPPM) with nearest-neighbour,
  //   so every art pixel is a crisp k×k block (and far fewer pixels get painted). tilePx should be
  //   divisible by the common factors (480 → ×1,2,3,4,5,6,8).
  constructor({ layers, tilePx = 512, pad = 4, smoothing = true, opaque = null, artPPM = 0 }) {
    this.layers = layers;
    this.artPPM = artPPM;
    this.scratch = null;
    this.opaque = opaque;
    this.smoothing = smoothing;
    this.tilePx = tilePx;
    this.pad = pad; // world metres of slack when culling chunks around a tile
    this.tiles = new Map(); // key -> tile, insertion order = LRU order
    this.pool = []; // recycled canvases
    this.maxTiles = 64;
    this.scale = 0; // current scale
    this.complete = 0; // last scale for which every visible tile was rendered
    this.stats = { rendered: 0, renderMs: 0, live: 0 };
  }

  key(scale, tx, ty) { return `${scale}|${tx}|${ty}`; }

  #canvas() {
    const c = this.pool.pop() || document.createElement('canvas');
    c.width = c.height = this.tilePx;
    return c;
  }

  #render(scale, tx, ty) {
    const t0 = performance.now();
    const P = this.tilePx, ws = P / scale; // tile size in metres
    const x0 = tx * ws, y0 = ty * ws;
    const view = [x0 - this.pad, y0 - this.pad, x0 + ws + this.pad, y0 + ws + this.pad];
    const tile = { scale, tx, ty, canvases: [], opaque: !!this.opaque?.([x0, y0, x0 + ws, y0 + ws]) };
    const k = this.artPPM ? scale / this.artPPM : 0, ap = k ? P / k : 0;
    const art = k >= 1 && Number.isInteger(k) && Number.isInteger(ap);
    if (art && (!this.scratch || this.scratch.width !== ap)) {
      this.scratch = document.createElement('canvas');
      this.scratch.width = this.scratch.height = ap;
    }
    for (const draw of this.layers) {
      let c = this.#canvas();
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = this.smoothing;
      g.clearRect(0, 0, P, P);
      if (art) { // paint at art resolution, then upscale k× with hard pixels
        const s = this.scratch.getContext('2d');
        s.setTransform(1, 0, 0, 1, 0, 0);
        s.clearRect(0, 0, ap, ap);
        s.imageSmoothingEnabled = false;
        s.setTransform(this.artPPM, 0, 0, this.artPPM, -tx * ap, -ty * ap);
        if (!draw(s, view, this.artPPM)) { this.pool.push(c); c = null; }
        else { g.imageSmoothingEnabled = false; g.drawImage(this.scratch, 0, 0, P, P); }
      } else {
        g.setTransform(scale, 0, 0, scale, -tx * P, -ty * P);
        if (!draw(g, view, scale)) { this.pool.push(c); c = null; }
      }
      tile.canvases.push(c);
    }
    this.stats.rendered++;
    this.stats.renderMs += performance.now() - t0;
    return tile;
  }

  #evict(keep) {
    while (this.tiles.size > this.maxTiles) {
      const [k, t] = this.tiles.entries().next().value;
      if (keep.has(k)) { this.tiles.delete(k); this.tiles.set(k, t); if (keep.size >= this.tiles.size) break; continue; }
      this.tiles.delete(k);
      for (const c of t.canvases) if (c) { c.width = c.height = 1; this.pool.push(c); }
    }
    if (this.pool.length > 16) this.pool.length = 16;
  }

  // Bring tiles for this frame up to date.
  // ox, oy: device-px screen position of world (0,0); w, h: canvas size in device px.
  // opts.budgetMs: time allowed for tiles that are not strictly needed this frame (prefetch, rezoom)
  // opts.prefetch: rings of tiles to prefetch around the view
  // opts.area: [x0, y0, x1, y1] device px — only cover this part of the screen
  // opts.sync: render every missing tile now (no stretched fallback)
  update(scale, ox, oy, w, h, { budgetMs = 4, prefetch = 1, area = null, sync = false } = {}) {
    this.scale = scale;
    const P = this.tilePx;
    const [ax0, ay0, ax1, ay1] = area || [0, 0, w, h];
    const tx0 = Math.floor((ax0 - ox) / P), ty0 = Math.floor((ay0 - oy) / P);
    const tx1 = Math.floor((ax1 - ox - 1) / P), ty1 = Math.floor((ay1 - oy - 1) / P);
    const visible = [];
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) visible.push([tx, ty]);
    this.maxTiles = Math.max(24, Math.ceil(visible.length * 2.6));
    const keep = new Set();
    const t0 = performance.now();
    const haveFallback = this.complete && this.complete !== scale;
    const cx = (tx0 + tx1) / 2, cy = (ty0 + ty1) / 2;
    visible.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    let missing = 0, opaque = true;
    for (const [tx, ty] of visible) {
      const k = this.key(scale, tx, ty);
      keep.add(k);
      let t = this.tiles.get(k);
      if (t) { this.tiles.delete(k); this.tiles.set(k, t); opaque &&= t.opaque; continue; } // touch (LRU)
      // a missing tile with no fallback under it would be a hole: render it now regardless of budget
      if (!sync && haveFallback && performance.now() - t0 > budgetMs && this.#covered(tx, ty, scale, ox, oy, keep)) { missing++; continue; }
      t = this.#render(scale, tx, ty);
      this.tiles.set(k, t);
      opaque &&= t.opaque;
    }
    if (!missing) this.complete = scale;
    // prefetch a ring around the view, nearest first, while budget remains
    if (!missing && prefetch > 0) {
      const ring = [];
      for (let ty = ty0 - prefetch; ty <= ty1 + prefetch; ty++)
        for (let tx = tx0 - prefetch; tx <= tx1 + prefetch; tx++)
          if (tx < tx0 || tx > tx1 || ty < ty0 || ty > ty1) ring.push([tx, ty]);
      ring.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
      for (const [tx, ty] of ring) {
        const k = this.key(scale, tx, ty);
        keep.add(k);
        if (this.tiles.has(k)) continue;
        if (performance.now() - t0 > budgetMs) continue;
        this.tiles.set(k, this.#render(scale, tx, ty));
      }
      this.maxTiles = Math.max(this.maxTiles, keep.size + 8);
    }
    this.#evict(keep);
    this.stats.live = this.tiles.size;
    this.frame = { scale, ox, oy, tx0, ty0, tx1, ty1, missing };
    this.allOpaque = opaque && !missing; // layer 0 covers the whole screen this frame
  }

  // are all fallback tiles under visible tile (tx,ty) present? (marks them as kept)
  #covered(tx, ty, scale, ox, oy, keep) {
    const fs = this.complete, P = this.tilePx, k = scale / fs;
    const fx0 = Math.floor(tx / k), fy0 = Math.floor(ty / k);
    const fx1 = Math.floor(((tx + 1) * P - 1) / k / P), fy1 = Math.floor(((ty + 1) * P - 1) / k / P);
    const keys = [];
    for (let fy = fy0; fy <= fy1; fy++) for (let fx = fx0; fx <= fx1; fx++) {
      const key = this.key(fs, fx, fy);
      if (!this.tiles.has(key)) return false;
      keys.push(key);
    }
    for (const key of keys) keep.add(key);
    return true;
  }

  // Blit one layer for the current frame. g must have an identity transform (device px).
  draw(g, layer) {
    const { scale, ox, oy, tx0, ty0, tx1, ty1, missing } = this.frame;
    const P = this.tilePx;
    const sm = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = this.smoothing;
    if (missing && this.complete && this.complete !== scale) this.#drawFallback(g, layer);
    for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = this.tiles.get(this.key(scale, tx, ty));
        const c = t?.canvases[layer];
        if (c) g.drawImage(c, ox + tx * P, oy + ty * P);
      }
    g.imageSmoothingEnabled = sm;
  }

  // stretch tiles from the last complete scale over the view
  #drawFallback(g, layer) {
    const { scale, ox, oy } = this.frame;
    const fs = this.complete, P = this.tilePx, k = scale / fs, w = g.canvas.width, h = g.canvas.height;
    const fx0 = Math.floor(-ox / k / P), fy0 = Math.floor(-oy / k / P);
    const fx1 = Math.floor((w - ox) / k / P), fy1 = Math.floor((h - oy) / k / P);
    for (let ty = fy0; ty <= fy1; ty++)
      for (let tx = fx0; tx <= fx1; tx++) {
        const t = this.tiles.get(this.key(fs, tx, ty));
        const c = t?.canvases[layer];
        if (c) g.drawImage(c, ox + tx * P * k, oy + ty * P * k, P * k, P * k);
      }
  }

  // drop every cached tile (call after changing anything the static layers draw, e.g. art swaps)
  clear() {
    for (const t of this.tiles.values()) for (const c of t.canvases) if (c) c.width = c.height = 1;
    this.tiles.clear();
    this.complete = 0; this.scale = 0;
  }
}
