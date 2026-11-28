// Lightweight frame profiler. Toggle with the URL hash #perf or F3.
// Usage: perf.frameStart(); perf.begin('ground'); ...; perf.end('ground'); perf.frameEnd();
// When disabled every call is a cheap no-op.
// perf.sync (bench mode) forces the canvas to rasterise at each section end so GPU/raster
// work is attributed to the section that queued it instead of to whoever flushes next.

const now = () => performance.now();

export const perf = {
  enabled: /(^#|[&#])(perf|bench)\b/.test(location.hash),
  sync: null, // optional ctx to flush (getImageData) at section ends
  sections: new Map(), // name -> { t0, acc (this frame), avg (smoothed) }
  frameT0: 0, lastFrameStart: 0,
  frameMs: 0, intervalMs: 16.7, fps: 60,
  samples: null, // when recording: array of per-frame { frame, interval, [section]: ms }
  current: null,
  el: null, hudTimer: 0,

  toggle(on = !this.enabled) {
    this.enabled = on;
    if (this.el) this.el.hidden = !on;
  },
  frameStart() {
    if (!this.enabled) return;
    const t = now();
    if (this.lastFrameStart) {
      const iv = t - this.lastFrameStart;
      this.intervalMs += (iv - this.intervalMs) * 0.1;
      if (this.current) this.current.interval = iv;
    }
    this.lastFrameStart = t;
    this.frameT0 = t;
    for (const s of this.sections.values()) s.acc = 0;
    this.current = this.samples ? {} : null;
  },
  begin(name) {
    if (!this.enabled) return;
    let s = this.sections.get(name);
    if (!s) this.sections.set(name, (s = { t0: 0, acc: 0, avg: 0 }));
    s.t0 = now();
  },
  end(name) {
    if (!this.enabled) return;
    if (this.sync) this.sync.getImageData(0, 0, 1, 1);
    const s = this.sections.get(name);
    if (s) s.acc += now() - s.t0;
  },
  frameEnd() {
    if (!this.enabled) return;
    if (this.sync) this.sync.getImageData(0, 0, 1, 1);
    const ms = now() - this.frameT0;
    this.frameMs += (ms - this.frameMs) * 0.1;
    this.fps = 1000 / Math.max(1, this.intervalMs);
    for (const s of this.sections.values()) s.avg += (s.acc - s.avg) * 0.1;
    if (this.samples && this.current) {
      const c = this.current;
      c.frame = ms;
      for (const [k, s] of this.sections) c[k] = s.acc;
      this.samples.push(c);
    }
    this._hud(ms);
  },
  _hud() {
    if (!this.el) {
      const el = (this.el = document.createElement('pre'));
      el.id = 'perf-hud';
      Object.assign(el.style, {
        position: 'fixed', left: '8px', bottom: '28px', margin: 0, padding: '6px 8px', zIndex: 99,
        font: '11px/1.35 ui-monospace, monospace', color: '#fff', background: 'rgba(40,20,50,0.72)',
        borderRadius: '6px', pointerEvents: 'none', whiteSpace: 'pre',
      });
      document.body.appendChild(el);
    }
    if (--this.hudTimer > 0) return;
    this.hudTimer = 15;
    let txt = `${this.fps.toFixed(0)} fps  frame ${this.frameMs.toFixed(2)} ms`;
    for (const [k, s] of this.sections) txt += `\n${k.padEnd(10)} ${s.avg.toFixed(2)}`;
    if (this.extra) txt += '\n' + this.extra();
    this.el.textContent = txt;
  },
};

addEventListener('keydown', (e) => { if (e.key === 'F3') { e.preventDefault(); perf.toggle(); } });

// Summarise recorded samples: { frames, [key]: { avg, p50, p95, max } }
export function summarise(samples) {
  const keys = new Set();
  for (const s of samples) for (const k in s) keys.add(k);
  const out = { frames: samples.length };
  for (const k of keys) {
    const v = samples.map((s) => s[k] ?? 0).sort((a, b) => a - b);
    const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
    out[k] = { avg: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +v[v.length - 1].toFixed(2) };
  }
  return out;
}
