// Walking network for navigation: built once from the map's `lines`, then A* between any two points.
// The source polylines were simplified and rounded, so junctions are repaired here: vertices within
// MERGE m are merged, a vertex lying within SNAP m of another segment splits that segment, and
// crossing segments are split at the crossing (same level only: bridges don't join what's below).

// Cost factor per highway type (>= 1, so the euclidean heuristic stays admissible): a light
// preference for footpaths over roads.
const WALK = {
  footway: 1, pedestrian: 1, path: 1, living_street: 1, steps: 1.1, cycleway: 1.05, track: 1.1,
  service: 1.15, unclassified: 1.2, residential: 1.2, tertiary: 1.3, tertiary_link: 1.3,
  secondary: 1.35, secondary_link: 1.35, primary: 1.4, primary_link: 1.4,
};
const MERGE = 2.5; // m — merge vertices this close
const SNAP = 2; // m — a vertex this close to another segment joins it
const CELL = 25; // m — spatial grid cell

export function buildGraph(lines) {
  // ---- 1. nodes (merged vertices) and raw segments ----
  const nx = [], ny = [];
  const nodeGrid = new Map(); // key -> [node ids]
  const nkey = (cx, cy) => cx * 100003 + cy;
  const nodeLevel = []; // -1 = endpoint (joins any level), else level
  function nodeAt(x, y, level, isEnd) {
    const cx = Math.floor(x / MERGE), cy = Math.floor(y / MERGE);
    let best = -1, bd = MERGE * MERGE;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const ids = nodeGrid.get(nkey(cx + i, cy + j));
      if (!ids) continue;
      for (const id of ids) {
        if (!isEnd && nodeLevel[id] !== -1 && nodeLevel[id] !== level) continue;
        const d = (nx[id] - x) ** 2 + (ny[id] - y) ** 2;
        if (d < bd) { bd = d; best = id; }
      }
    }
    if (best >= 0) { if (isEnd) nodeLevel[best] = -1; return best; }
    const id = nx.length;
    nx.push(x); ny.push(y); nodeLevel.push(isEnd ? -1 : level);
    const k = nkey(cx, cy);
    (nodeGrid.get(k) || nodeGrid.set(k, []).get(k)).push(id);
    return id;
  }
  const sa = [], sb = [], sf = [], sl = []; // segment endpoints, cost factor, level
  for (const l of lines) {
    const f = WALK[l.k];
    if (!f || l.tunnel) continue;
    const level = l.bridge ? 1 : 0, p = l.p, n = p.length / 2;
    let prev = -1;
    for (let i = 0; i < n; i++) {
      const id = nodeAt(p[2 * i], p[2 * i + 1], level, i === 0 || i === n - 1);
      if (prev >= 0 && id !== prev) { sa.push(prev); sb.push(id); sf.push(f); sl.push(level); }
      prev = id;
    }
  }

  // ---- 2. split segments at near-vertices and crossings ----
  const S = sa.length;
  const segGrid = new Map();
  for (let s = 0; s < S; s++) {
    const ax = nx[sa[s]], ay = ny[sa[s]], bx = nx[sb[s]], by = ny[sb[s]];
    const x0 = Math.floor((Math.min(ax, bx) - SNAP) / CELL), x1 = Math.floor((Math.max(ax, bx) + SNAP) / CELL);
    const y0 = Math.floor((Math.min(ay, by) - SNAP) / CELL), y1 = Math.floor((Math.max(ay, by) + SNAP) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const k = nkey(cx, cy);
      (segGrid.get(k) || segGrid.set(k, []).get(k)).push(s);
    }
  }
  const splits = new Array(S); // s -> [[t, node], ...]
  const addSplit = (s, t, node) => { (splits[s] || (splits[s] = [])).push([t, node]); };
  // node `n` within SNAP of segment s (interior)? -> split
  function nearSplit(n, s) {
    const a = sa[s], b = sb[s];
    if (n === a || n === b) return false;
    const ax = nx[a], ay = ny[a], dx = nx[b] - ax, dy = ny[b] - ay;
    const L2 = dx * dx + dy * dy;
    const t = ((nx[n] - ax) * dx + (ny[n] - ay) * dy) / L2;
    if (t <= 0.001 || t >= 0.999) return false;
    const px = ax + dx * t - nx[n], py = ay + dy * t - ny[n];
    if (px * px + py * py > SNAP * SNAP) return false;
    addSplit(s, t, n);
    return true;
  }
  const seen = new Int32Array(S).fill(-1);
  for (let s = 0; s < S; s++) {
    const a = sa[s], b = sb[s];
    const ax = nx[a], ay = ny[a], bx = nx[b], by = ny[b];
    const x0 = Math.floor((Math.min(ax, bx) - SNAP) / CELL), x1 = Math.floor((Math.max(ax, bx) + SNAP) / CELL);
    const y0 = Math.floor((Math.min(ay, by) - SNAP) / CELL), y1 = Math.floor((Math.max(ay, by) + SNAP) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const cell = segGrid.get(nkey(cx, cy));
      if (!cell) continue;
      for (const o of cell) {
        if (o <= s || seen[o] === s) continue;
        seen[o] = s;
        if (sl[o] !== sl[s]) continue;
        const c = sa[o], d = sb[o];
        if (c === a || c === b || d === a || d === b) continue;
        let joined = nearSplit(a, o) | nearSplit(b, o) | nearSplit(c, s) | nearSplit(d, s);
        if (joined) continue;
        // proper crossing
        const rx = bx - ax, ry = by - ay, qx = nx[d] - nx[c], qy = ny[d] - ny[c];
        const den = rx * qy - ry * qx;
        if (Math.abs(den) < 1e-9) continue;
        const wx = nx[c] - ax, wy = ny[c] - ay;
        const t = (wx * qy - wy * qx) / den, u = (wx * ry - wy * rx) / den;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const id = nx.length;
        nx.push(ax + rx * t); ny.push(ay + ry * t); nodeLevel.push(sl[s]);
        addSplit(s, t, id); addSplit(o, u, id);
      }
    }
  }

  // ---- 3. edges + adjacency (CSR) ----
  const eu = [], ev = [], ef = [];
  const pushEdge = (u, v, f) => { if (u !== v) { eu.push(u); ev.push(v); ef.push(f); } };
  for (let s = 0; s < S; s++) {
    const sp = splits[s];
    if (!sp) { pushEdge(sa[s], sb[s], sf[s]); continue; }
    sp.sort((p, q) => p[0] - q[0]);
    let prev = sa[s];
    for (const [, n] of sp) { pushEdge(prev, n, sf[s]); prev = n; }
    pushEdge(prev, sb[s], sf[s]);
  }
  const N = nx.length, E = eu.length;
  const X = Float64Array.from(nx), Y = Float64Array.from(ny);
  const deg = new Int32Array(N + 1);
  for (let e = 0; e < E; e++) { deg[eu[e] + 1]++; deg[ev[e] + 1]++; }
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  const adjStart = deg.slice(), fill = deg.slice(0, N);
  const adjTo = new Int32Array(2 * E), adjW = new Float64Array(2 * E);
  for (let e = 0; e < E; e++) {
    const u = eu[e], v = ev[e], w = Math.hypot(X[u] - X[v], Y[u] - Y[v]) * ef[e];
    adjTo[fill[u]] = v; adjW[fill[u]++] = w;
    adjTo[fill[v]] = u; adjW[fill[v]++] = w;
  }

  // ---- 4. connected components; only the biggest one is used for snapping ----
  const comp = new Int32Array(N).fill(-1), sizes = [];
  const stack = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (comp[i] >= 0 || adjStart[i] === adjStart[i + 1]) continue;
    const c = sizes.length;
    let top = 0, size = 0;
    stack[top++] = i; comp[i] = c;
    while (top) {
      const n = stack[--top]; size++;
      for (let k = adjStart[n]; k < adjStart[n + 1]; k++) {
        const m = adjTo[k];
        if (comp[m] < 0) { comp[m] = c; stack[top++] = m; }
      }
    }
    sizes.push(size);
  }
  const main = sizes.indexOf(Math.max(...sizes));

  // ---- 5. edge grid for snapping points onto the network ----
  const edgeGrid = new Map();
  for (let e = 0; e < E; e++) {
    if (comp[eu[e]] !== main) continue;
    const u = eu[e], v = ev[e];
    const x0 = Math.floor(Math.min(X[u], X[v]) / CELL), x1 = Math.floor(Math.max(X[u], X[v]) / CELL);
    const y0 = Math.floor(Math.min(Y[u], Y[v]) / CELL), y1 = Math.floor(Math.max(Y[u], Y[v]) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const k = nkey(cx, cy);
      (edgeGrid.get(k) || edgeGrid.set(k, []).get(k)).push(e);
    }
  }

  return {
    X, Y, eu: Int32Array.from(eu), ev: Int32Array.from(ev), ef: Float64Array.from(ef),
    adjStart, adjTo, adjW, edgeGrid, nkey, nodes: N, edges: E, components: sizes.length,
    mainSize: sizes[main] || 0,
  };
}

// Nearest point on the (main component of the) network: { e, t, x, y, d } or null.
function snap(G, x, y, maxR = 400) {
  const { X, Y, eu, ev, edgeGrid, nkey } = G;
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  let best = null, bd = Infinity;
  for (let r = 0; r * CELL <= maxR; r++) {
    if (best && (r - 1) * CELL > bd) break; // ring r is at least (r-1)*CELL away
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const cell = edgeGrid.get(nkey(cx + i, cy + j));
      if (!cell) continue;
      for (const e of cell) {
        const ax = X[eu[e]], ay = Y[eu[e]], dx = X[ev[e]] - ax, dy = Y[ev[e]] - ay;
        const L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
        const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px - x, py - y);
        if (d < bd) { bd = d; best = { e, t, x: px, y: py, d }; }
      }
    }
  }
  return best;
}

// Reusable A* buffers
let bufN = 0, g, parent, stamp, closed, heapF, heapN, searchId = 0;
function ensure(N, H) {
  if (bufN >= N && heapF.length >= H) return;
  bufN = N;
  g = new Float64Array(N); parent = new Int32Array(N); stamp = new Uint32Array(N); closed = new Uint32Array(N);
  heapF = new Float64Array(H); heapN = new Int32Array(H);
}

// Walking route from (x0,y0) to (x1,y1): flat [x,y,x,y,…] from the start's snap point to the goal,
// or null when no route exists.
export function findRoute(G, x0, y0, x1, y1) {
  const s = snap(G, x0, y0), t = snap(G, x1, y1);
  if (!s || !t) return null;
  const { X, Y, eu, ev, ef, adjStart, adjTo, adjW } = G;
  ensure(G.nodes, G.adjTo.length + 8);
  const id = ++searchId;
  let size = 0;
  const push = (f, n) => {
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapF[i] = heapF[p]; heapN[i] = heapN[p]; i = p;
    }
    heapF[i] = f; heapN[i] = n;
  };
  const pop = () => {
    const n = heapN[0], f = heapF[--size], m = heapN[size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= size) break;
      if (c + 1 < size && heapF[c + 1] < heapF[c]) c++;
      if (heapF[c] >= f) break;
      heapF[i] = heapF[c]; heapN[i] = heapN[c]; i = c;
    }
    heapF[i] = f; heapN[i] = m;
    return n;
  };
  const h = (n) => Math.hypot(X[n] - t.x, Y[n] - t.y);
  const relax = (n, gn, p) => {
    if (stamp[n] === id && g[n] <= gn) return;
    stamp[n] = id; g[n] = gn; parent[n] = p;
    if (size < heapF.length) push(gn + h(n), n);
  };
  // start: the snapped point splits its edge, so both ends are seeds
  const sU = eu[s.e], sV = ev[s.e], sLen = Math.hypot(X[sV] - X[sU], Y[sV] - Y[sU]) * ef[s.e];
  relax(sU, s.t * sLen, -1); relax(sV, (1 - s.t) * sLen, -1);
  // goal: reached through either end of its edge
  const tU = eu[t.e], tV = ev[t.e], tLen = Math.hypot(X[tV] - X[tU], Y[tV] - Y[tU]) * ef[t.e];
  const extraU = t.t * tLen, extraV = (1 - t.t) * tLen;
  let best = Infinity, bestEnd = -2;
  if (s.e === t.e) { best = Math.abs(s.t - t.t) * sLen; bestEnd = -1; }
  while (size) {
    if (heapF[0] >= best) break;
    const n = pop();
    if (closed[n] === id) continue;
    closed[n] = id;
    const gn = g[n];
    if (n === tU && gn + extraU < best) { best = gn + extraU; bestEnd = n; }
    if (n === tV && gn + extraV < best) { best = gn + extraV; bestEnd = n; }
    for (let k = adjStart[n]; k < adjStart[n + 1]; k++) {
      const m = adjTo[k];
      if (closed[m] !== id) relax(m, gn + adjW[k], n);
    }
  }
  if (bestEnd === -2) return null;
  const chain = [];
  for (let n = bestEnd; n >= 0; n = parent[n]) chain.push(n);
  chain.reverse();
  const out = [s.x, s.y];
  for (const n of chain) out.push(X[n], Y[n]);
  out.push(t.x, t.y, x1, y1);
  // drop near-duplicate points
  const pts = [out[0], out[1]];
  for (let i = 2; i < out.length; i += 2) {
    const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
    if (Math.hypot(out[i] - lx, out[i + 1] - ly) > 0.3) pts.push(out[i], out[i + 1]);
  }
  if (pts.length < 4) pts.push(x1, y1);
  return pts;
}
