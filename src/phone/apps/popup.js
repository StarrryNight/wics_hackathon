// Shared large centred popup for phone apps (Résumé, LinkedOut). Dimmed backdrop, close button, Esc / backdrop click closes,
// game input locked while open and keys never reach the world.
//   openPopup({ id, title, className, toolbar?, mount(body, popup) -> cleanup }) -> { close(), el, body, bar }
import { game } from '../../game/api.js';
import './popup.css';

const open = new Map();
export function openPopup({ id, title, className = '', mount }) {
  open.get(id)?.close();
  const el = document.createElement('div');
  el.className = `ap-pop ${className}`;
  el.innerHTML = `<div class="ap-panel" role="dialog" aria-label="${title}">
    <div class="ap-bar"><span class="ap-title"></span><span class="ap-tools"></span><button type="button" class="ap-x" title="Close (Esc)" aria-label="Close">✕</button></div>
    <div class="ap-body"></div></div>`;
  el.querySelector('.ap-title').textContent = title;
  const body = el.querySelector('.ap-body'), bar = el.querySelector('.ap-bar'), tools = el.querySelector('.ap-tools');
  let cleanup = null, closed = false;
  const popup = { el, body, bar, tools, close };
  function close() {
    if (closed) return;
    closed = true;
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    try { cleanup?.(); } catch (err) { console.error('[popup] cleanup failed', err); }
    el.remove();
    open.delete(id);
    game.unlockInput(`${id}-popup`);
  }
  function onKey(ev) {
    const typing = /^(INPUT|TEXTAREA)$/.test(ev.target?.tagName || '');
    if (ev.type === 'keydown' && ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); close(); return; }
    if (!typing) ev.stopImmediatePropagation(); // keep WASD / arrows / space away from the world
    else ev.stopPropagation();
  }
  el.addEventListener('mousedown', (ev) => { if (ev.target === el) close(); });
  el.querySelector('.ap-x').addEventListener('click', close);
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  game.lockInput(`${id}-popup`);
  document.body.appendChild(el);
  open.set(id, popup);
  try { cleanup = mount(body, popup); } catch (err) { console.error(`[popup] ${id} failed`, err); body.textContent = 'This app crashed 😵'; }
  return popup;
}
