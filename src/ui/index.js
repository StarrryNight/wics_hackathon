/**
 * src/ui — the 'ui' service. Provided synchronously at module load:
 *   const ui = await game.need('ui');   // or game.ui once loaded
 *
 * ui.addHudButton({ id, icon, label, onClick, order = 50 }) -> HTMLButtonElement
 *     Round button (same look as the "?" help button) in the top-right .search-row, after "?".
 *     Sorted by `order` ascending. `icon` = emoji text or inline SVG markup. Same id again replaces it.
 * ui.removeHudButton(id)
 * ui.setHudBadge(id, text)            small pink badge on a HUD button; '' / 0 / null hides it.
 *
 * ui.dialog({ title, body, buttons = [{ label: 'OK', value: true, primary: true }], dismissable = true,
 *             icon, onOpen(cardEl) }) -> Promise<value | null>
 *     Centred modal; locks input while open. Enter = primary button (or focused button), Esc / backdrop
 *     click = dismiss (resolves null) when dismissable. `body` = HTML string or Element.
 * ui.confirm(title, body, { okLabel = 'Yes', cancelLabel = 'Cancel', icon }) -> Promise<boolean>
 * ui.prompt({ title, body, placeholder, value = '', okLabel = 'OK', icon }) -> Promise<string | null>
 *
 * ui.notify(msg, { icon = '✿', duration = 2600 }) -> void
 *     Pill notification top-centre (above the #toast). Queued: one shows at a time, a "+N" chip shows
 *     how many wait; a new one shortens the current one. Click to dismiss. `msg` is plain text.
 *
 * ui.openPanel({ id, title, content, onClose, side = 'center' | 'right', width = 460 })
 *     -> { el, body, close(), setTitle(text), setContent(elOrHtml) }
 *     Larger panel with header + close button; locks input; Esc / backdrop / × closes. Opening a panel
 *     with an id that is already open closes the old one first. onClose fires once.
 *
 * ui.isOpen -> true while any ui dialog/panel is open.
 *
 * Reusable CSS classes (src/ui/ui.css): .ui-card, .ui-btn (.primary .danger .big), .ui-input, kbd.ui-kbd.
 * Design tokens (colors, radius, shadows, font, z-index) live at :root in src/style.css.
 */
import { game } from '../game/api.js';
import './ui.css';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function fill(target, content) {
  target.replaceChildren();
  if (content == null) return;
  if (content instanceof Node) target.append(content);
  else target.innerHTML = String(content);
}

// ── modal layer stack: the topmost layer gets keyboard first ────────────────────────────────────
const layers = [];
addEventListener('keydown', (e) => {
  const top = layers[layers.length - 1];
  if (top && top.onKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
let lockSeq = 0;
function openLayer(reason, onKey) {
  const layer = { reason: `${reason}#${++lockSeq}`, onKey };
  layers.push(layer);
  game.lockInput(layer.reason);
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    game.unlockInput(layer.reason);
  };
}
function closeAnimated(backdrop) {
  backdrop.classList.add('closing');
  const done = () => backdrop.remove();
  backdrop.addEventListener('animationend', done, { once: true });
  setTimeout(done, 300); // fallback (reduced motion / hidden tab)
}

// ── HUD buttons ─────────────────────────────────────────────────────────────────────────────────
const hudButtons = new Map();
function hudRow() {
  let row = document.querySelector('#search-wrap .search-row');
  if (!row) {
    row = document.querySelector('.ui-hud-fallback') || el('div', 'ui-hud-fallback');
    if (!row.isConnected) document.body.append(row);
  }
  return row;
}
function relayoutHud() {
  const row = hudRow();
  const sorted = [...hudButtons.values()].sort((a, b) => a.order - b.order);
  for (const { btn } of sorted) row.append(btn); // appended after #help-btn, in order
  document.documentElement.style.setProperty('--hud-btns', String(1 + hudButtons.size));
}
function addHudButton({ id, icon = '✿', label = '', onClick, order = 50 } = {}) {
  if (!id) throw new Error('ui.addHudButton: id is required');
  removeHudButton(id);
  const btn = el('button', 'hud-btn', icon);
  btn.type = 'button';
  btn.id = `hud-${id}`;
  btn.title = label;
  btn.setAttribute('aria-label', label || id);
  const badge = el('span', 'hud-badge');
  badge.hidden = true;
  btn.append(badge);
  btn.addEventListener('click', (e) => { btn.blur(); onClick?.(e, btn); });
  hudButtons.set(id, { btn, order });
  relayoutHud();
  return btn;
}
function removeHudButton(id) {
  const b = hudButtons.get(id);
  if (!b) return;
  b.btn.remove();
  hudButtons.delete(id);
  relayoutHud();
}
function setHudBadge(id, text) {
  const badge = hudButtons.get(id)?.btn.querySelector('.hud-badge');
  if (!badge) return;
  badge.hidden = text == null || text === '' || text === 0;
  badge.textContent = badge.hidden ? '' : String(text);
}

// ── dialog ──────────────────────────────────────────────────────────────────────────────────────
function dialog({ title, body, buttons, dismissable = true, icon, onOpen } = {}) {
  return new Promise((resolve) => {
    const btns = buttons?.length ? buttons : [{ label: 'OK', value: true, primary: true }];
    const backdrop = el('div', 'ui-backdrop ui-dialog-backdrop');
    const card = el('div', 'ui-card ui-dialog');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    if (icon) card.append(el('div', 'ui-dialog-icon', icon));
    if (title) card.append(el('h2', null, esc(title)));
    const bodyEl = el('div', 'ui-dialog-body');
    fill(bodyEl, body);
    card.append(bodyEl);
    const row = el('div', 'ui-dialog-btns');
    let primaryBtn = null;
    btns.forEach((b) => {
      const be = el('button', `ui-btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}`, esc(b.label));
      be.type = 'button';
      be.addEventListener('click', () => finish(b.value === undefined ? b.label : b.value));
      if (b.primary && !primaryBtn) primaryBtn = be;
      row.append(be);
    });
    card.append(row);
    backdrop.append(card);

    let done = false;
    const release = openLayer('ui-dialog', (e) => {
      if (e.key === 'Escape') { if (dismissable) finish(null); return true; }
      if (e.key === 'Enter') {
        const f = document.activeElement;
        if (f && f.tagName === 'BUTTON' && card.contains(f)) f.click();
        else if (primaryBtn) primaryBtn.click();
        return true;
      }
      return false;
    });
    function finish(value) {
      if (done) return;
      done = true;
      release();
      closeAnimated(backdrop);
      resolve(value);
    }
    backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop && dismissable) finish(null); });
    document.body.append(backdrop);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
    try { onOpen?.(card); } catch (err) { console.error('[ui] dialog onOpen failed', err); }
  });
}
function confirm(title, body, { okLabel = 'Yes', cancelLabel = 'Cancel', icon } = {}) {
  return dialog({
    title, body, icon,
    buttons: [{ label: cancelLabel, value: false }, { label: okLabel, value: true, primary: true }],
  }).then((v) => v === true);
}
function prompt({ title, body, placeholder = '', value = '', okLabel = 'OK', icon } = {}) {
  const wrap = el('div');
  if (body != null) { const b = el('div'); fill(b, body); wrap.append(b); }
  const input = el('input', 'ui-input');
  input.placeholder = placeholder;
  input.value = value;
  wrap.append(input);
  const OK = Symbol('ok');
  return dialog({
    title, icon, body: wrap,
    buttons: [{ label: 'Cancel', value: null }, { label: okLabel, value: OK, primary: true }],
    onOpen: () => setTimeout(() => { input.focus(); input.select(); }, 30),
  }).then((v) => (v === OK ? input.value : null));
}

// ── notifications ───────────────────────────────────────────────────────────────────────────────
const noteQueue = [];
let noteCurrent = null;
function noteHost() {
  let host = document.getElementById('ui-notify');
  if (!host) { host = el('div'); host.id = 'ui-notify'; host.setAttribute('aria-live', 'polite'); document.body.append(host); }
  return host;
}
function notify(msg, { icon = '✿', duration = 2600 } = {}) {
  noteQueue.push({ msg, icon, duration });
  if (noteCurrent) {
    noteCurrent.updateMore();
    noteCurrent.hurry();
  } else showNextNote();
}
function showNextNote() {
  const n = noteQueue.shift();
  if (!n) { noteCurrent = null; return; }
  const node = el('div', 'ui-card ui-note');
  node.append(el('span', 'ui-note-ico', esc(n.icon)), el('span', 'ui-note-msg', esc(n.msg)));
  const more = el('span', 'ui-note-more');
  node.append(more);
  noteHost().append(node);
  let timer;
  let leaving = false;
  const shownAt = performance.now();
  const leave = () => {
    if (leaving) return;
    leaving = true;
    clearTimeout(timer);
    node.classList.add('out');
    const next = () => { node.remove(); showNextNote(); };
    node.addEventListener('animationend', next, { once: true });
    setTimeout(() => { if (node.isConnected) next(); }, 350);
  };
  noteCurrent = {
    updateMore() { more.hidden = !noteQueue.length; more.textContent = `+${noteQueue.length}`; },
    hurry() { // something is waiting: show this one at least ~1s, then move on
      clearTimeout(timer);
      timer = setTimeout(leave, Math.max(0, 1000 - (performance.now() - shownAt)));
    },
  };
  noteCurrent.updateMore();
  node.addEventListener('click', leave);
  timer = setTimeout(leave, n.duration);
  if (noteQueue.length) noteCurrent.hurry();
}

// ── panels ──────────────────────────────────────────────────────────────────────────────────────
const panels = new Map();
function openPanel({ id = 'panel', title = '', content, onClose, side = 'center', width = 460 } = {}) {
  panels.get(id)?.close();
  const backdrop = el('div', `ui-backdrop ui-panel-backdrop${side === 'right' ? ' right' : ''}`);
  const card = el('div', 'ui-card ui-panel');
  card.dataset.panel = id;
  card.style.setProperty('--panel-w', `${width}px`);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  const head = el('div', 'ui-panel-head');
  const h2 = el('h2', null, esc(title));
  const x = el('button', 'ui-panel-close', '✕');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  head.append(h2, x);
  const body = el('div', 'ui-panel-body');
  fill(body, content);
  card.append(head, body);
  backdrop.append(card);

  let closed = false;
  const release = openLayer(`ui-panel:${id}`, (e) => {
    if (e.key === 'Escape') { handle.close(); return true; }
    return false;
  });
  const handle = {
    el: card, body,
    close() {
      if (closed) return;
      closed = true;
      release();
      if (panels.get(id) === handle) panels.delete(id);
      closeAnimated(backdrop);
      try { onClose?.(); } catch (err) { console.error('[ui] panel onClose failed', err); }
    },
    setTitle(t) { h2.textContent = t; },
    setContent(c) { fill(body, c); },
  };
  x.addEventListener('click', () => handle.close());
  backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop) handle.close(); });
  panels.set(id, handle);
  document.body.append(backdrop);
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  return handle;
}

export const ui = {
  addHudButton, removeHudButton, setHudBadge,
  dialog, confirm, prompt,
  notify,
  openPanel,
  get isOpen() { return layers.length > 0; },
};
game.provide('ui', ui);

// ── debug: http://localhost:5173/#ui-demo ───────────────────────────────────────────────────────
if (location.hash === '#ui-demo' || location.hash === '#ui-demo-panel') {
  const demo = () => {
    addHudButton({ id: 'demo', icon: '📱', label: 'Demo button', onClick: () => notify('HUD button clicked!', { icon: '📱' }) });
    setHudBadge('demo', 3);
    notify('Welcome to UBC Explorer!', { icon: '💗', duration: 8000 });
    notify('Queued note', { icon: '⭐' });
    if (location.hash === '#ui-demo-panel') {
      openPanel({ id: 'demo', title: 'Campus events ✿', side: 'right', content: '<p>Panel content goes here.</p><button class="ui-btn primary">A button</button>' });
    } else {
      dialog({ icon: '🌸', title: 'Join the club fair?', body: 'Lots of booths at the Nest today. Want to go?', buttons: [{ label: 'Maybe later', value: false }, { label: "Let's go!", value: true, primary: true }] })
        .then((v) => notify(`Dialog → ${v}`));
    }
  };
  setTimeout(demo, 600);
}
