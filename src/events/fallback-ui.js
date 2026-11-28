// Minimal stand-in for the 'ui' service (src/ui), used only if game.ui isn't provided.
import { game } from '../game/api.js';

export const fallbackUI = {
  // body is an HTML string (same as ui.dialog); resolves the clicked button's value, or null if dismissed
  dialog({ title, body, buttons = [{ label: 'OK', value: true, primary: true }], dismissable = true }) {
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'ev-fb-back';
      const card = document.createElement('div');
      card.className = 'ev-fb-card';
      const h = document.createElement('h3'); h.textContent = title || '';
      const b = document.createElement('div'); b.innerHTML = body || '';
      const row = document.createElement('div'); row.className = 'ev-fb-row';
      const close = (v) => { back.remove(); removeEventListener('keydown', onKey, true); game.unlockInput('ev-dialog'); resolve(v); };
      for (const btn of buttons) {
        const x = document.createElement('button');
        x.className = 'ev-btn' + (btn.primary ? ' primary' : '');
        x.textContent = btn.label;
        x.onclick = () => close(btn.value);
        row.appendChild(x);
      }
      const onKey = (e) => { if (e.key === 'Escape' && dismissable) { e.stopImmediatePropagation(); close(null); } };
      addEventListener('keydown', onKey, true);
      if (dismissable) back.addEventListener('click', (e) => { if (e.target === back) close(null); });
      card.append(h, b, row);
      back.appendChild(card);
      document.body.appendChild(back);
      game.lockInput('ev-dialog');
      row.querySelector('.primary')?.focus();
    });
  },
  notify(msg, { icon } = {}) { game.toast?.((icon ? icon + ' ' : '') + msg); },
};
