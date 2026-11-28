// Start scene + character selection. Previewing never changes persisted game state; confirmation initializes it.
import { game } from '../game/api.js';
import { CHARACTERS } from '../art/characters.js';
import { drawPlayer } from '../art/sprites.js';
import { openCutscene } from './cutscene.js';
import './index.css';

const hash = window.location.hash;
const cutsceneRoute = !hash || ['#start', '#cutscene', '#demo'].includes(hash); // #demo keeps the intro + start screen
const gameplayDebugHash = hash && !cutsceneRoute;

async function boot() {
  await game.ready;

  // Debug routes may open gameplay directly. Normal app entry and #start always show selection.
  if (gameplayDebugHash) return;

  openCutscene(() => showCharacterSelection());
}

function showCharacterSelection() {
  game.lockInput('start-scene');

  const overlay = document.createElement('div');
  overlay.className = 'character-select';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Character selection');

  overlay.innerHTML = `
    <div class="character-select__panel">
      <header class="character-select__header">
        <p>RÉSUMÉ REWIND</p>
        <h1>CHOOSE YOUR CHARACTER</h1>
      </header>
      <main class="character-select__layout">
        <aside class="character-select__roster" aria-label="Playable characters"></aside>
        <section class="character-preview" aria-live="polite">
          <div class="character-preview__art"><canvas width="96" height="96"></canvas></div>
          <div class="character-preview__copy">
            <p class="character-preview__eyebrow">SELECTED CHARACTER</p>
            <h2></h2>
            <h3></h3>
            <p class="character-preview__description"></p>
            <div class="character-preview__stats"></div>
            <div class="character-preview__traits"></div>
            <div class="character-preview__special"></div>
          </div>
        </section>
      </main>
      <footer class="character-select__footer">
        <button class="character-select__confirm ui-btn primary" type="button">CONFIRM CHARACTER</button>
      </footer>
    </div>`;
  document.body.append(overlay);

  const roster = overlay.querySelector('.character-select__roster');
  let selected = CHARACTERS[0];

  function drawCanvas(canvas, character, scale = 4) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    drawPlayer(ctx, canvas.width / 2, canvas.height - 8, scale, {
      dir: 'down', anim: 'idle', frame: 0, blink: false,
    }, character);
  }

  function statRow(label, value, max = 110) {
    const numeric = label === 'GPA' ? Number(value).toFixed(1) : value;
    const width = label === 'GPA' ? (value / 4) * 100 : label === 'Annual Sanity' ? (value / 110) * 100 : Math.min(100, value * 18);
    return `<div class="stat-row"><div><span>${label}</span><strong>${numeric}</strong></div><div class="stat-bar"><i style="width:${width}%"></i></div></div>`;
  }

  function selectCharacter(character) {
    selected = character;
    roster.querySelectorAll('.character-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.id === character.id);
      card.setAttribute('aria-pressed', String(card.dataset.id === character.id));
    });

    overlay.querySelector('.character-preview h2').textContent = character.name;
    overlay.querySelector('.character-preview h3').textContent = character.archetype;
    overlay.querySelector('.character-preview__description').textContent = `“${character.description}”`;
    drawCanvas(overlay.querySelector('.character-preview canvas'), character, 5);

    const s = character.startingStats;
    overlay.querySelector('.character-preview__stats').innerHTML = `
      ${statRow('GPA', s.gpa, 4)}
      ${statRow('Projects', s.projects)}
      ${statRow('Extracurriculars', s.extracurriculars)}
      ${statRow('Work experience', s.coop)}
      ${statRow('Annual Sanity', character.maxSanity, 110)}`;

    overlay.querySelector('.character-preview__traits').innerHTML = `
      <div class="trait advantage"><span>ADVANTAGE</span><strong>${character.advantage}</strong></div>
      <div class="trait disadvantage"><span>DISADVANTAGE</span><strong>${character.disadvantage}</strong></div>`;
    overlay.querySelector('.character-preview__special').innerHTML = `
      <span>SPECIAL OPPORTUNITY</span><strong>${character.special}</strong>`;
  }

  for (const character of CHARACTERS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'character-card';
    card.dataset.id = character.id;
    card.setAttribute('aria-pressed', 'false');
    card.innerHTML = `<canvas width="64" height="64" aria-hidden="true"></canvas><span>${character.name}</span>`;
    card.addEventListener('click', () => selectCharacter(character));
    roster.append(card);
    drawCanvas(card.querySelector('canvas'), character, 3);
  }

  selectCharacter(CHARACTERS[0]);

  overlay.querySelector('.character-select__confirm').addEventListener('click', () => {
    game.initializeCharacter(selected.id);
    overlay.classList.add('closing');
    window.setTimeout(() => overlay.remove(), 180);
    game.unlockInput('start-scene');
  });

  overlay.addEventListener('keydown', (event) => {
    event.stopPropagation();
  }, true);
  overlay.addEventListener('keyup', (event) => {
    event.stopPropagation();
  }, true);
}

boot();
