// phone module — a cute pastel phone opened from the HUD (📱 next to "?").
// See src/game/api.js for the shared contract.
//
// Service (await game.need('phone')):
//   open(appId?)   open the phone (home screen, or straight into an app)
//   close()        isOpen()
//   registerApp({ ..., popup(phone)?  — if set, tapping the icon closes the phone and calls popup() (a large centred overlay) instead of open().
//   registerApp({ id, name, icon, color, order = 50, open(container, phone) })
//       Adds an icon to the home screen. `open` renders the app into `container` (an empty div) and
//       may return a cleanup fn (called when the app is left). `phone` = { close(), home(),
//       open(appId), setTitle(text), notify(msg, opts) }.
// Debug hash: #phone opens the home screen, #phone=<appId> opens that app.
import { game } from '../game/api.js';
import { PHONE_ICON } from './icon.js';
import { eventsApp } from './events-app.js';
import { resumeApp } from './apps/resume.js';
import { linkedinApp } from './apps/linkedin.js';
import './phone.css';

const apps = new Map();
let root = null, screen = null, titleEl = null, clockEl = null, clockTimer = 0;
let current = null;   // { id, cleanup }
let openState = false;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function build() {
  root = document.createElement('div');
  root.id = 'phone';
  root.hidden = true;
  root.innerHTML = `
    <div class="ph-backdrop"></div>
    <div class="ph-device" role="dialog" aria-label="Phone">
      <div class="ph-status"><span class="ph-clock">9:41</span><span class="ph-notch"></span><span class="ph-icons">📶 🔋</span></div>
      <div class="ph-title"><button type="button" class="ph-back" aria-label="Back">‹</button><span></span></div>
      <div class="ph-screen"></div>
      <div class="ph-nav"><button type="button" class="ph-home" aria-label="Home"></button></div>
    </div>`;
  screen = root.querySelector('.ph-screen');
  titleEl = root.querySelector('.ph-title span');
  clockEl = root.querySelector('.ph-clock');
  root.querySelector('.ph-backdrop').addEventListener('click', close);
  root.querySelector('.ph-back').addEventListener('click', home);
  root.querySelector('.ph-home').addEventListener('click', () => (current ? home() : close()));
  document.body.append(root);
}

function tick() {
  const d = new Date();
  clockEl.textContent = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function leaveApp() {
  if (current) { try { current.cleanup?.(); } catch (err) { console.error('[phone] app cleanup failed', err); } }
  current = null;
}

function home() {
  if (!root) return;
  leaveApp();
  root.classList.remove('in-app');
  titleEl.textContent = '';
  const list = [...apps.values()].sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
  screen.innerHTML = `<div class="ph-wall">Résumé Rewind ✿</div><div class="ph-grid">${list.map((a) => `
    <button type="button" class="ph-app" data-app="${esc(a.id)}">
      <span class="ph-app-icon" style="background:${esc(a.color || 'var(--c-pink)')}">${a.icon || '✿'}</span>
      <span class="ph-app-name">${esc(a.name)}</span>
    </button>`).join('')}</div>`;
  screen.querySelectorAll('.ph-app').forEach((b) => b.addEventListener('click', () => openApp(b.dataset.app)));
}

const phoneApi = {
  close: () => close(),
  home: () => home(),
  open: (id) => open(id),
  setTitle: (t) => { if (titleEl) titleEl.textContent = t; },
  notify: (msg, opts) => game.ui?.notify ? game.ui.notify(msg, opts) : game.toast?.(msg),
};

function openApp(id) {
  const app = apps.get(id);
  if (!app) return home();
  if (app.popup) { close(); app.popup(phoneApi); return; } // popup apps (résumé, LinkedOut) render large over the game
  leaveApp();
  root.classList.add('in-app');
  titleEl.textContent = app.name;
  screen.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'ph-appview';
  screen.append(container);
  current = { id };
  try {
    const cleanup = app.open(container, phoneApi);
    if (current?.id === id && typeof cleanup === 'function') current.cleanup = cleanup;
  } catch (err) {
    console.error(`[phone] app '${id}' failed`, err);
    container.innerHTML = '<p class="ph-empty">This app crashed 😵</p>';
  }
}

function open(appId) {
  if (appId && apps.get(appId)?.popup) { if (openState) close(); apps.get(appId).popup(phoneApi); return; }
  if (!root) build();
  if (!openState) {
    openState = true;
    root.hidden = false;
    root.classList.remove('closing');
    game.lockInput('phone');
    tick();
    clockTimer = setInterval(tick, 10000);
    document.getElementById('hud-phone')?.classList.add('active');
  }
  if (appId) openApp(appId); else home();
}

function close() {
  if (!openState) return;
  openState = false;
  leaveApp();
  clearInterval(clockTimer);
  game.unlockInput('phone');
  document.getElementById('hud-phone')?.classList.remove('active');
  root.classList.add('closing');
  setTimeout(() => { if (!openState) { root.hidden = true; root.classList.remove('closing'); } }, 200);
}

function registerApp(def) {
  if (!def?.id || typeof def.open !== 'function') throw new Error('phone.registerApp: id and open() are required');
  apps.set(def.id, def);
  if (openState && !current) home();
}

// keys: Esc closes; nothing typed while the phone is open reaches the world.
addEventListener('keydown', (e) => {
  if (!openState || game.ui?.isOpen) return;
  if (e.key === 'Escape') close();
  e.stopImmediatePropagation();
  if (e.key === 'Escape' || e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
}, true);

game.provide('phone', { open, close, isOpen: () => openState, registerApp });
registerApp(eventsApp);
if (resumeApp) registerApp(resumeApp);
if (linkedinApp) registerApp(linkedinApp);

(async () => {
  const ui = await game.need('ui');
  await game.ready;
  ui.addHudButton({ id: 'phone', icon: PHONE_ICON, label: 'Phone', order: 10, onClick: () => (openState ? close() : open()) });
  const m = location.hash.match(/phone(?:=([\w-]+))?/);
  if (m) open(m[1]);
})().catch((err) => console.error('[phone] boot failed', err));
