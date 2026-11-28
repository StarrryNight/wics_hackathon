// World model for the 2D UBC map: loads public/ubc-2d.json and provides
// collision, location lookup and lat/lon conversion. Units are metres; x = east, y = south.

export const PLAYER_RADIUS = 1.6;
const CELL = 16; // collision grid cell size (m)

export async function loadWorld(url = '/ubc-2d.json') {
  const data = await fetch(url).then((r) => r.json());
  return new World(data);
}

export class World {
  constructor(data) {
    this.data = data;
    this.bounds = data.bounds;
    this.buildings = data.buildings;
    this.#buildGrid();
    this.places = [
      ...data.buildings.filter((b) => b.name).map((b) => ({ name: b.name, x: b.c[0], y: b.c[1], kind: 'building', size: Math.sqrt(b.a) })),
      ...data.areas.filter((a) => a.name && a.c).map((a) => ({ name: a.name, x: a.c[0], y: a.c[1], kind: a.k, size: Math.sqrt(a.a) })),
      ...data.pois.map((p) => ({ name: p.name, x: p.x, y: p.y, kind: p.kind, size: 0 })),
    ];
  }

  // ---- coordinates ----
  toLatLon(x, y) {
    const { origin, metersPerDeg } = this.data;
    return { lat: origin.lat - y / metersPerDeg.y, lon: origin.lon + x / metersPerDeg.x };
  }
  fromLatLon(lat, lon) {
    const { origin, metersPerDeg } = this.data;
    return { x: (lon - origin.lon) * metersPerDeg.x, y: -(lat - origin.lat) * metersPerDeg.y };
  }

  // ---- collision ----
  #buildGrid() {
    const segs = []; // [x1,y1,x2,y2, buildingIndex]
    this.buildings.forEach((b, bi) => {
      for (const r of b.rings) {
        const n = r.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          segs.push(r[2 * i], r[2 * i + 1], r[2 * j], r[2 * j + 1], bi);
        }
      }
    });
    this.segs = new Float32Array(segs);
    this.grid = new Map();
    for (let s = 0; s < segs.length; s += 5) {
      const x0 = Math.floor(Math.min(segs[s], segs[s + 2]) / CELL), x1 = Math.floor(Math.max(segs[s], segs[s + 2]) / CELL);
      const y0 = Math.floor(Math.min(segs[s + 1], segs[s + 3]) / CELL), y1 = Math.floor(Math.max(segs[s + 1], segs[s + 3]) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
        const k = gx * 100003 + gy;
        let cell = this.grid.get(k);
        if (!cell) this.grid.set(k, (cell = []));
        cell.push(s);
      }
    }
  }

  #nearbySegs(x, y, r) {
    const out = new Set();
    for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
      for (let gy = Math.floor((y - r) / CELL); gy <= Math.floor((y + r) / CELL); gy++) {
        const cell = this.grid.get(gx * 100003 + gy);
        if (cell) for (const s of cell) out.add(s);
      }
    return out;
  }

  onLand(x, y) {
    const b = this.bounds;
    if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) return false;
    let inside = false;
    for (const r of this.data.land) if (pointInRing(r, x, y)) inside = !inside;
    return inside;
  }

  // Which building (index) contains the point, or -1.
  buildingAt(x, y) {
    for (const s of this.#nearbySegs(x, y, 0)) {
      const bi = this.segs[s + 4];
      const b = this.buildings[bi];
      let inside = false;
      for (const r of b.rings) if (pointInRing(r, x, y)) inside = !inside;
      if (inside) return bi;
    }
    // large buildings: point may be in a cell with no walls; fall back to a scan of nearby centroids
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (Math.abs(b.c[0] - x) > 300 || Math.abs(b.c[1] - y) > 300) continue;
      let inside = false;
      for (const r of b.rings) if (pointInRing(r, x, y)) inside = !inside;
      if (inside) return i;
    }
    return -1;
  }

  // Move a circle from (x,y) by (dx,dy), sliding along building walls and staying on land.
  move(x, y, dx, dy, r = PLAYER_RADIUS) {
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.4)));
    for (let i = 0; i < steps; i++) {
      let nx = x + dx / steps, ny = y + dy / steps;
      for (let iter = 0; iter < 3; iter++) {
        let pushed = false;
        for (const s of this.#nearbySegs(nx, ny, r)) {
          const S = this.segs;
          const ax = S[s], ay = S[s + 1], bx = S[s + 2], by = S[s + 3];
          const ex = bx - ax, ey = by - ay;
          const t = Math.max(0, Math.min(1, ((nx - ax) * ex + (ny - ay) * ey) / (ex * ex + ey * ey || 1)));
          const qx = ax + t * ex, qy = ay + t * ey;
          const ddx = nx - qx, ddy = ny - qy, d = Math.hypot(ddx, ddy);
          if (d < r && d > 1e-6) { nx = qx + (ddx / d) * r; ny = qy + (ddy / d) * r; pushed = true; }
        }
        if (!pushed) break;
      }
      if (!this.onLand(nx, ny)) {
        // try sliding along the shore on one axis
        if (this.onLand(nx, y)) ny = y;
        else if (this.onLand(x, ny)) nx = x;
        else break;
      }
      x = nx; y = ny;
    }
    return [x, y];
  }

  // ---- queries ----
  // Closest named building to a point: { name, dist, index } (dist is to the centroid)
  nearestBuilding(x, y, maxDist = 80) {
    let best = null;
    this.buildings.forEach((b, i) => {
      if (!b.name) return;
      const d = Math.hypot(b.c[0] - x, b.c[1] - y) - Math.sqrt(b.a) / 2;
      if (d < maxDist && (!best || d < best.dist)) best = { name: b.name, dist: Math.max(0, d), index: i };
    });
    return best;
  }

  search(q, limit = 8) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const scored = [];
    for (const p of this.places) {
      const n = p.name.toLowerCase();
      const i = n.indexOf(q);
      if (i < 0) continue;
      scored.push([i === 0 ? 0 : n.includes(' ' + q) ? 1 : 2, -p.size, p]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const seen = new Set();
    return scored.map((s) => s[2]).filter((p) => !seen.has(p.name) && seen.add(p.name)).slice(0, limit);
  }
}

export function pointInRing(r, x, y) {
  let inside = false;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
