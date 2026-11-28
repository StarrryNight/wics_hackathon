// scenes service — full-screen event illustration + dialogue viewer. See README-scenes.md
//   scenes.has(id) · scenes.play(id, { title, pages, choices }) → Promise<value|null> · scenes.list()
// Debug: #scene=<id>[&hero=<charId>]   #scenes (gallery)
import './scenes.css';
import { game } from '../game/api.js';
import { heroFor, FACE } from './hero.js';
import finalExam from './art/final-exam.js';
import personalProject from './art/personal-project.js';
import careerFair from './art/career-fair.js';
import club from './art/club.js';
import designTeam from './art/design-team.js';
import hackathon from './art/hackathon.js';
import coOp from './art/co-op.js';

const W = 320, H = 180;
const MODS = new Map([finalExam, personalProject, careerFair, club, designTeam, hackathon, coOp].map((m) => [m.id, m]));
const warned = new Set();
let current = null; // close fn of the open scene

const reduced = () => !!(game.store.get('settings', {}) || {}).reduceMotion
  || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const hashParam = (k) => new URLSearchParams(location.hash.replace(/^#/, '')).get(k);
function heroObj() {
  return { ...heroFor(hashParam('hero') || game.player?.character), ...FACE };
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function safeDraw(mod, ctx, t, hero) {
  try { mod.draw(ctx, { w: W, h: H, t, hero }); return true; } catch (err) {
    if (!warned.has(mod.id)) { warned.add(mod.id); console.warn(`[scenes] draw failed for "${mod.id}"`, err); }
    return false;
  }
}

function play(id, { title = '', pages = [], choices = [] } = {}) {
  const mod = MODS.get(id);
  if (!mod) return Promise.resolve(null);
  if (current) current(null);
  return new Promise((resolve) => {
    game.lockInput('scene');
    const noAnim = reduced() || game.demo; // demo mode: instant text
    const hero = heroObj();
    const overlay = el('div', 'sc-overlay');
    const frame = el('div', 'sc-frame');
    const canvas = el('canvas', 'sc-art');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const fallback = el('div', 'sc-fallback', title || 'Scene');
    const box = el('div', 'sc-box');
    if (title) box.append(el('div', 'sc-tab', title));
    const text = el('div', 'sc-text');
    const bottom = el('div');
    box.append(text, bottom);
    frame.append(canvas, fallback, box, el('div', 'sc-hint', 'Esc to skip'));
    overlay.append(frame);
    document.body.append(overlay);

    const list = (choices && choices.length ? choices : [{ label: 'Continue', value: true, primary: true }]);
    const texts = pages.length ? pages : [''];
    let page = 0, shown = 0, sel = Math.max(0, list.findIndex((c) => c.primary)), choosing = false, done = false;

    function resize() {
      const s = Math.max(1, Math.floor(Math.min(innerWidth * 0.9 / W, innerHeight * 0.9 / H)));
      frame.style.width = W * s + 'px'; frame.style.height = H * s + 'px';
      frame.style.setProperty('--sc-fs', Math.max(11, Math.round(W * s / 40)) + 'px');
    }
    resize();
    addEventListener('resize', resize);

    function renderChoices() {
      bottom.replaceChildren();
      const row = el('div', 'sc-choices');
      list.forEach((c, i) => {
        const b = el('button', 'sc-btn' + (c.primary ? ' primary' : '') + (i === sel ? ' sel' : ''));
        if (list.length > 1 && i < 9) b.append(el('kbd', '', String(i + 1)));
        b.append(c.label);
        b.addEventListener('click', (e) => { e.stopPropagation(); finish(c.value); });
        b.addEventListener('mouseenter', () => { sel = i; row.childNodes.forEach((n, j) => n.classList.toggle('sel', j === i)); });
        row.append(b);
      });
      bottom.append(row);
    }
    function showPage() {
      const full = texts[page];
      text.textContent = full.slice(0, shown);
      bottom.replaceChildren();
      if (shown >= full.length) bottom.append(el('div', 'sc-next', '▼'));
    }
    function advance() {
      if (choosing) return;
      const full = texts[page];
      if (shown < full.length) { shown = full.length; showPage(); return; }
      if (page < texts.length - 1) { page++; shown = noAnim ? texts[page].length : 0; showPage(); return; }
      choosing = true; renderChoices();
    }
    function finish(v) {
      if (done) return; done = true; current = null;
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      removeEventListener('keydown', onKey, true);
      removeEventListener('keyup', swallow, true);
      removeEventListener('keypress', swallow, true);
      overlay.remove();
      game.unlockInput('scene');
      resolve(v);
    }
    current = finish;
    const swallow = (e) => { e.stopPropagation(); };
    function onKey(e) {
      e.stopPropagation();
      const k = e.key;
      if (k === 'Escape') { e.preventDefault(); finish(null); return; }
      if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (e.repeat) return;
        if (choosing) finish(list[sel].value); else advance();
        return;
      }
      if (choosing) {
        if (/^[1-9]$/.test(k) && list[+k - 1]) { finish(list[+k - 1].value); return; }
        const d = (k === 'ArrowRight' || k === 'ArrowDown') ? 1 : (k === 'ArrowLeft' || k === 'ArrowUp') ? -1 : 0;
        if (d) { e.preventDefault(); sel = (sel + d + list.length) % list.length; renderChoices(); }
      } else if (k.startsWith('Arrow')) e.preventDefault();
    }
    addEventListener('keydown', onKey, true);
    addEventListener('keyup', swallow, true);
    addEventListener('keypress', swallow, true);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) finish(null); });
    box.addEventListener('click', advance);
    frame.addEventListener('click', (e) => { if (e.target === canvas) advance(); });

    if (noAnim) shown = texts[0].length;
    showPage();
    const t0 = performance.now();
    let last = t0, acc = 0, raf = 0, drawOk = true;
    function loop(now) {
      if (done) return;
      const t = (now - t0) / 1000;
      ctx.imageSmoothingEnabled = false;
      if (drawOk) {
        ctx.save();
        drawOk = safeDraw(mod, ctx, t, hero);
        ctx.restore();
        if (!drawOk) fallback.classList.add('on');
      }
      if (!choosing && shown < texts[page].length) {
        acc += (now - last) / 1000 * 45;
        if (acc >= 1) { shown = Math.min(texts[page].length, shown + Math.floor(acc)); acc %= 1; showPage(); }
      }
      last = now;
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
  });
}

function gallery() {
  if (document.querySelector('.sc-gallery')) return;
  const root = el('div', 'sc-gallery');
  root.append(el('h2', '', 'Scenes'));
  const grid = el('div', 'sc-grid');
  const hero = heroObj();
  for (const [id, mod] of MODS) {
    const card = el('div', 'sc-card');
    const c = el('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false;
    safeDraw(mod, cx, 0, hero);
    card.append(c, el('div', '', id));
    card.addEventListener('click', () => debugPlay(id));
    grid.append(card);
  }
  root.append(grid);
  const close = el('button', 'sc-btn', 'Close');
  close.addEventListener('click', () => root.remove());
  root.append(close);
  document.body.append(root);
}

function debugPlay(id) {
  return play(id, {
    title: id,
    pages: ['This is a sample line of dialogue for the scene viewer.', 'Click, Enter or Space to continue. Then pick an option.'],
    choices: [{ label: 'Go for it', value: 'go', primary: true }, { label: 'Play it safe', value: 'safe' }, { label: 'Leave', value: 'leave' }],
  }).then((v) => console.log('[scenes] result', id, v));
}

game.provide('scenes', { has: (id) => MODS.has(id), play, list: () => [...MODS.keys()] });

function debugHash() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (p.has('scenes')) gallery();
  else if (p.get('scene') && MODS.has(p.get('scene'))) debugPlay(p.get('scene'));
}
if (/scene/.test(location.hash)) game.ready.then(() => setTimeout(debugHash, 300));
