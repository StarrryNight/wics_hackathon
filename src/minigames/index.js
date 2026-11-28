// Minigames — framework + registry. Provides the 'minigames' service synchronously at load.
//
//   const mg = await game.need('minigames');
//   const { won, score } = await mg.start('demo');
//
// Service:
//   register(def)          add a minigame (see def shape below); returns def
//   list()                 [{ id, title, description, icon, duration }]
//   start(id, options?)    -> Promise<{ won, score, quit }>
//                             options: { noRecord, skipIntro, retry, ...anything the game reads }
//                             On finish (not on Esc-quit) the result is logged to game.memory unless options.noRecord.
//   isOpen()               true while a minigame overlay is showing
//   openPicker()           shows a menu of all games (also: URL hash #minigames)
//
//   start() resolves { won, score, perf?, quit } .
// def = {
//   id, title, description, icon (emoji), duration (s, optional: framework timer → onTimeUp),
//   howTo: string[] (optional bullet lines for the title card),
//   rewards(result) -> stat deltas (optional, e.g. { sanity: 5, extracurriculars: 1 }; see game.memory.STATS),
//   winText / loseText (optional result headings),
//   mount(container, api) -> cleanup fn (optional)
// }
// api (handed to mount):
//   width, height            logical canvas size (800×500); api.ctx is pre-scaled to it
//   canvas, ctx              the game canvas (HiDPI-aware, scales to fit the overlay)
//   options, reduceMotion    start() options; user's reduce-motion setting
//   loop(fn(dt, t))          per-frame callback. During the countdown it's called with dt=0 (draw only).
//   onKey(fn(e))             keydown while playing (e.key etc). api.keys = Set of held keys (lowercased)
//   onPointer(fn(type, x, y, e))  type 'down'|'move'|'up', x/y in logical coords (mouse + touch)
//   setScore(n) / score      HUD score;  setStatus(str) HUD extra pill (e.g. '❤❤❤')
//   timeLeft, elapsed        seconds;  onTimeUp(fn)  (default: finish({ won:false }))
//   after(ms, fn)            managed setTimeout (auto-cleared)
//   shake(px), flash(color)  juice (toned down with reduceMotion)
//   sfx(name)                'good'|'bad'|'pop'|'jump'|'tick'|'win'|'lose'
//   finish({ won, score, perf? })   perf 0..1 = how well it went; it is passed through on the resolved result
//                            (events scale rewards by it; without perf they use won ? 1 : 0.4). End the round → results card
import { game } from '../game/api.js';
import './minigames.css';

const W = 800, H = 500;
const registry = new Map();
let current = null; // running session

// ---------- tiny synth ----------
let audio;
function sfx(name) {
  const settings = game.store.get('settings', {}) || {};
  if (settings.sound === false || settings.muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = {
      good: [[660, 0.06], [990, 0.09]], bad: [[220, 0.12], [170, 0.14]], pop: [[880, 0.05]],
      jump: [[440, 0.04], [700, 0.06]], tick: [[520, 0.05]], go: [[880, 0.18]],
      win: [[523, 0.1], [659, 0.1], [784, 0.1], [1046, 0.2]], lose: [[392, 0.14], [330, 0.14], [262, 0.24]],
    }[name] || [[600, 0.05]];
    let t = audio.currentTime;
    for (const [f, d] of notes) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = name === 'bad' || name === 'lose' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + d + 0.02);
      t += d * 0.9;
    }
  } catch { /* no audio */ }
}

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- session ----------
function runSession(def, options, resolve) {
  if (game.demo) { // DEMO MODE: no intro/countdown, short round
    const { time, minTime } = game.demoParams;
    options = { ...options, skipIntro: true };
    if (def.duration) def = { ...def, duration: Math.min(def.duration, Math.max(minTime, Math.round(def.duration * time))) };
  }
  const reduceMotion = !!(game.store.get('settings', {}) || {}).reduceMotion
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const prevFocus = document.activeElement;
  game.lockInput('minigame');
  game.emit('minigame:start', { id: def.id });

  // DOM
  const root = el('div', 'mg-overlay' + (reduceMotion ? ' mg-reduce' : ''));
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', def.title);
  root.tabIndex = -1;
  const stage = el('div', 'mg-stage');
  const hud = el('div', 'mg-hud');
  hud.innerHTML = `<div class="mg-title"><span class="mg-icon">${def.icon || '🎮'}</span>${esc(def.title)}</div>
    <div class="mg-pills"><span class="mg-pill mg-status" hidden></span><span class="mg-pill mg-time" hidden>⏱ <b>0</b></span><span class="mg-pill mg-score">⭐ <b>0</b></span></div>
    <button class="mg-x" type="button" aria-label="Quit minigame (Esc)" title="Quit (Esc)">✕</button>`;
  const frame = el('div', 'mg-frame');
  const canvas = el('canvas', 'mg-canvas');
  const flashEl = el('div', 'mg-flash');
  const layer = el('div', 'mg-layer'); // title / countdown / results cards
  frame.append(canvas, flashEl, layer);
  stage.append(hud, frame);
  root.append(stage);
  document.body.append(root);
  const ctx = canvas.getContext('2d');
  const $time = hud.querySelector('.mg-time'), $score = hud.querySelector('.mg-score b'), $status = hud.querySelector('.mg-status');

  // sizing: keep 16:10, fit frame
  let scale = 1;
  function fit() {
    const r = frame.getBoundingClientRect();
    const k = Math.min(r.width / W, r.height / H) || 1;
    const cw = Math.floor(W * k), ch = Math.floor(H * k);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    scale = k * dpr;
  }
  fit();
  const ro = new ResizeObserver(fit); ro.observe(frame);

  // state
  let phase = 'intro', closed = false, cleanup = null, raf = 0, lastT = 0;
  let score = 0, elapsed = 0, timeUpFn = null, result = null, resultAt = 0;
  const loops = new Set(), keyFns = new Set(), ptrFns = new Set(), timers = new Set();
  const keys = new Set();

  const api = {
    width: W, height: H, canvas, ctx, options, reduceMotion, keys,
    get score() { return score; },
    get elapsed() { return elapsed; },
    get timeLeft() { return def.duration ? Math.max(0, def.duration - elapsed) : Infinity; },
    get playing() { return phase === 'play'; },
    loop(fn) { loops.add(fn); return () => loops.delete(fn); },
    onKey(fn) { keyFns.add(fn); return () => keyFns.delete(fn); },
    onPointer(fn) { ptrFns.add(fn); return () => ptrFns.delete(fn); },
    onTimeUp(fn) { timeUpFn = fn; },
    setScore(n) { score = Math.round(n); $score.textContent = score; },
    setStatus(s) { $status.hidden = !s; $status.textContent = s || ''; },
    after(ms, fn) { const id = setTimeout(() => { timers.delete(id); if (!closed && phase === 'play') fn(); }, ms); timers.add(id); return id; },
    shake(px = 8) {
      if (reduceMotion) return;
      frame.animate([{ transform: `translate(${px}px,0)` }, { transform: `translate(${-px}px,${px / 2}px)` }, { transform: `translate(${px / 2}px,${-px / 2}px)` }, { transform: 'none' }], { duration: 260 });
    },
    flash(color = '#fff') {
      flashEl.style.background = color;
      flashEl.animate([{ opacity: reduceMotion ? 0.15 : 0.55 }, { opacity: 0 }], { duration: reduceMotion ? 200 : 300 });
    },
    sfx,
    finish(r = {}) { if (phase === 'play' || phase === 'countdown') endRound({ won: !!r.won, score: r.score ?? score, perf: r.perf }); },
  };

  // frame loop
  function tick(now) {
    if (closed) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0); lastT = now;
    const live = phase === 'play';
    if (live) {
      elapsed += dt;
      if (def.duration) {
        const left = Math.ceil(api.timeLeft);
        $time.querySelector('b').textContent = left;
        $time.classList.toggle('mg-hurry', left <= 5);
        if (api.timeLeft <= 0) { (timeUpFn || (() => api.finish({ won: false })))(); }
      }
    }
    if (phase === 'play' || phase === 'countdown') {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      for (const fn of loops) {
        ctx.save();
        try { fn(live ? dt : 0, elapsed); } catch (err) { console.error('[minigames] loop error', err); }
        ctx.restore();
      }
    }
  }

  function drawFrozen() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const fn of loops) { ctx.save(); try { fn(0, elapsed); } catch { /* ignore */ } ctx.restore(); }
  }

  // input — capture phase so the world never sees our keys
  function onKeyDown(e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (phase === 'result') close(); else quit(); return; }
    if (phase === 'intro' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); beginCountdown(); return; }
    if (phase === 'result' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat && performance.now() - resultAt > 800) close(); return; }
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key) && e.target?.tagName !== 'BUTTON') e.preventDefault();
    if (e.key === 'Tab') e.preventDefault();
    if (phase !== 'play') return;
    keys.add(e.key.toLowerCase());
    for (const fn of keyFns) { try { fn(e); } catch (err) { console.error(err); } }
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); } // let keyup through so the world clears its held keys
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);

  const toLogical = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const ptr = (type) => (e) => {
    if (phase !== 'play') return;
    if (type === 'down') { try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
    e.preventDefault();
    const [x, y] = toLogical(e);
    for (const fn of ptrFns) { try { fn(type, x, y, e); } catch (err) { console.error(err); } }
  };
  const pDown = ptr('down'), pMove = ptr('move'), pUp = ptr('up');
  canvas.addEventListener('pointerdown', pDown);
  canvas.addEventListener('pointermove', pMove);
  canvas.addEventListener('pointerup', pUp);
  canvas.addEventListener('pointercancel', pUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  hud.querySelector('.mg-x').addEventListener('click', () => (phase === 'result' ? close() : quit()));

  // phases
  function mountGame() {
    try { cleanup = def.mount(canvas.parentElement, api) || null; }
    catch (err) { console.error(`[minigames] ${def.id} mount failed`, err); endRound({ won: false, score: 0 }); }
  }

  function showIntro() {
    phase = 'intro';
    const how = def.howTo?.length ? `<ul class="mg-how">${def.howTo.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
    const best = (game.store.get('minigameBest', {}) || {})[def.id];
    layer.innerHTML = `<div class="mg-card mg-pop">
      <div class="mg-big-icon">${def.icon || '🎮'}</div>
      <h2>${esc(def.title)}</h2>
      <p class="mg-desc">${esc(def.description || '')}</p>
      <h3>How to play</h3>${how}
      <div class="mg-meta">${def.duration ? `<span>⏱ ${def.duration}s</span>` : ''}${best != null ? `<span>🏆 Best: ${best}</span>` : ''}</div>
      <div class="mg-btns"><button class="mg-btn mg-ghost" data-act="quit" type="button">Not now</button><button class="mg-btn" data-act="start" type="button">Start ▶</button></div>
      <p class="mg-hint">Enter to start · Esc to leave</p></div>`;
    layer.querySelector('[data-act=start]').onclick = beginCountdown;
    layer.querySelector('[data-act=quit]').onclick = quit;
    layer.querySelector('[data-act=start]').focus({ preventScroll: true });
  }

  function beginCountdown() {
    if (phase !== 'intro') return;
    phase = 'countdown';
    elapsed = 0; score = 0; api.setScore(0); api.setStatus('');
    $time.hidden = !def.duration;
    if (def.duration) $time.querySelector('b').textContent = def.duration;
    mountGame();
    root.focus({ preventScroll: true });
    if (options.skipIntro) { layer.innerHTML = ''; phase = 'play'; return; }
    let n = 3;
    const show = () => {
      if (closed || phase !== 'countdown') return;
      if (n === 0) {
        layer.innerHTML = '<div class="mg-count mg-go">Go!</div>'; sfx('go'); phase = 'play';
        setTimeout(() => { if (phase === 'play') layer.innerHTML = ''; }, 550);
        return;
      }
      layer.innerHTML = `<div class="mg-count">${n}</div>`; sfx('tick');
      n--; timers.add(setTimeout(show, 700));
    };
    show();
  }

  function stopGame() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (cleanup) { try { cleanup(); } catch (err) { console.error(err); } cleanup = null; }
    loops.clear(); keyFns.clear(); ptrFns.clear(); keys.clear();
  }

  function endRound(r) {
    // draw one last frame, then freeze
    phase = 'result'; resultAt = performance.now();
    drawFrozen(); // one last frame so the canvas shows the final state
    stopGame();
    const bests = { ...(game.store.get('minigameBest', {}) || {}) };
    const newBest = r.score > 0 && (bests[def.id] == null || r.score > bests[def.id]);
    if (newBest) { bests[def.id] = r.score; game.store.set('minigameBest', bests); }
    result = { won: r.won, score: r.score, quit: false };
    if (r.perf != null) result.perf = Math.max(0, Math.min(1, r.perf)); // performance 0..1 (events scale rewards by it)
    if (!options.noRecord && game.memory?.record) {
      let stats;
      try { stats = def.rewards?.(result) || undefined; } catch (err) { console.error(err); }
      game.memory.record({ kind: 'minigame', id: def.id, title: def.title, outcome: r.won ? 'won' : 'lost', score: r.score, stats });
    }
    sfx(r.won ? 'win' : 'lose');
    const confetti = r.won && !reduceMotion ? `<div class="mg-confetti">${Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>` : '';
    layer.innerHTML = `<div class="mg-card mg-pop mg-result ${r.won ? 'mg-won' : 'mg-lost'}">${confetti}
      <div class="mg-big-icon">${r.won ? '🎉' : '🥺'}</div>
      <h2>${r.won ? (def.winText || 'You did it!') : (def.loseText || 'So close!')}</h2>
      <div class="mg-stats"><div><small>Score</small><b>${r.score}</b>${newBest ? '<em>New best!</em>' : ''}</div>
</div>
      <div class="mg-btns">${options.retry ? '<button class="mg-btn mg-ghost" data-act="retry" type="button">Play again ↻</button>' : ''}<button class="mg-btn" data-act="done" type="button">Continue</button></div></div>`;
    layer.querySelector('[data-act=done]').onclick = close;
    const rb = layer.querySelector('[data-act=retry]');
    if (rb) rb.onclick = () => { layer.innerHTML = ''; phase = 'intro'; beginCountdown(); };
    setTimeout(() => layer.querySelector('[data-act=done]')?.focus({ preventScroll: true }), 800);
    game.emit('minigame:end', { id: def.id, ...result });
  }

  function quit() {
    if (closed) return;
    stopGame();
    result = { won: false, score: 0, quit: true };
    game.emit('minigame:end', { id: def.id, ...result });
    close();
  }

  function close() {
    if (closed) return;
    closed = true;
    stopGame();
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    root.classList.add('mg-closing');
    setTimeout(() => root.remove(), reduceMotion ? 0 : 180);
    game.unlockInput('minigame');
    current = null;
    try { prevFocus?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
    resolve(result || { won: false, score: 0, quit: true });
  }

  raf = requestAnimationFrame(tick);
  current = { id: def.id, quit };
  if (options.skipIntro) { phase = 'intro'; beginCountdown(); } else showIntro();
}

// ---------- picker ----------
let pickerEl = null;
function openPicker() {
  if (pickerEl || current) return;
  game.lockInput('minigame-picker');
  pickerEl = el('div', 'mg-overlay mg-picker');
  const items = [...registry.values()].map((d) => `<button class="mg-pick" data-id="${esc(d.id)}" type="button">
      <span class="mg-big-icon">${d.icon || '🎮'}</span><b>${esc(d.title)}</b><small>${esc(d.description || '')}</small>
      ${(game.store.get('minigameBest', {}) || {})[d.id] != null ? `<em>🏆 ${(game.store.get('minigameBest', {}) || {})[d.id]}</em>` : ''}</button>`).join('');
  pickerEl.innerHTML = `<div class="mg-card mg-pop mg-picker-card"><h2>✿ Minigames ✿</h2><p class="mg-desc">Pick one to play!</p>
    <div class="mg-grid">${items}</div><div class="mg-btns"><button class="mg-btn mg-ghost" data-act="close" type="button">Close</button></div></div>`;
  document.body.append(pickerEl);
  const onKey = (e) => { e.stopPropagation(); if (e.key === 'Escape') closePicker(); };
  window.addEventListener('keydown', onKey, true);
  pickerEl._onKey = onKey;
  pickerEl.querySelector('[data-act=close]').onclick = closePicker;
  pickerEl.querySelectorAll('.mg-pick').forEach((b) => (b.onclick = async () => {
    closePicker(true);
    await api.start(b.dataset.id, { retry: true });
    openPicker();
  }));
  pickerEl.querySelector('.mg-pick')?.focus({ preventScroll: true });
}
function closePicker(keepHash) {
  if (!pickerEl) return;
  window.removeEventListener('keydown', pickerEl._onKey, true);
  pickerEl.remove(); pickerEl = null;
  game.unlockInput('minigame-picker');
  if (!keepHash && location.hash.startsWith('#minigames')) history.replaceState(null, '', location.pathname + location.search);
}

// ---------- service ----------
const api = {
  register(def) {
    if (!def?.id || typeof def.mount !== 'function') throw new Error('[minigames] register(def) needs id and mount()');
    registry.set(def.id, def);
    return def;
  },
  list() { return [...registry.values()].map(({ id, title, description, icon, duration }) => ({ id, title, description, icon, duration })); },
  isOpen() { return !!current; },
  openPicker,
  start(id, options = {}) {
    const def = registry.get(id);
    if (!def) return Promise.reject(new Error(`[minigames] unknown minigame '${id}'`));
    if (current) return Promise.reject(new Error(`[minigames] '${current.id}' is already running`));
    return new Promise((resolve) => runSession(def, options, resolve));
  },
};
game.provide('minigames', api);

// ---------- games ----------
import demo from './games/demo.js'; // PLACEHOLDER — only for testing the framework
api.register(demo);
import interview from './games/interview.js'; // Co-op Interview (chance game, src/events/interview.js)
api.register(interview);
import finalExam from './games/final-exam.js';
api.register(finalExam);
import careerFair from './games/career-fair.js';
api.register(careerFair);
import clubFishing from './games/club-fishing.js';
api.register(clubFishing);
import resumePong from './games/resume-pong.js';
api.register(resumePong);
import professionalSlacker from './games/professional-slacker.js';
api.register(professionalSlacker);
import vibeCoding from './games/vibe-coding.js';
api.register(vibeCoding);

// ---------- dev launcher: #minigame=<id>[&skipintro]  |  #minigames ----------
function fromHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  const params = new URLSearchParams(h);
  if (params.has('minigame')) {
    const id = params.get('minigame');
    if (current || !registry.has(id)) { if (!registry.has(id)) console.warn(`[minigames] unknown '${id}'`); return; }
    closePicker(true);
    api.start(id, { retry: true, skipIntro: params.has('skipintro'), noRecord: params.has('norecord') }).then(() => {
      if (location.hash.slice(1) === h) history.replaceState(null, '', location.pathname + location.search);
    });
  } else if (params.has('minigames')) openPicker();
}
window.addEventListener('hashchange', fromHash);
setTimeout(fromHash, 0);
