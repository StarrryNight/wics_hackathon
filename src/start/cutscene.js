// Standalone opening cutscene. It owns no game state and only unlocks into character selection.
import { game } from '../game/api.js';
import { CHARACTERS } from '../art/characters.js';
import { drawPlayer } from '../art/sprites.js';
import './cutscene.css';

export const CUTSCENE_SCENES = [
  { id: 'graduation', duration: 6000, kicker: 'UBC · 2030', dialogue: ['UBC, 2030.', 'Four years of caffeine, questionable decisions, and academic suffering.', 'You finally made it.'], visual: 'graduation' },
  { id: 'resume', duration: 5500, kicker: 'THE PERFECT RÉSUMÉ', dialogue: ['Somehow, you graduated with the perfect résumé.'], visual: 'resume' },
  { id: 'accident', duration: 5500, kicker: 'ONE QUESTIONABLE IDEA', dialogue: ['Unfortunately, curiosity got the better of you.'], visual: 'machine' },
  { id: 'time-travel', duration: 5500, kicker: 'SYSTEM FAILURE', dialogue: ['WAIT... WRONG YEAR!'], visual: 'travel' },
  { id: 'first-year', duration: 5500, kicker: 'UBC · 2026', dialogue: ['You’re back in first year.', 'Your GPA? Gone.', 'Your experience? Gone.', 'Your student debt? Back.'], visual: 'dorm' },
  { id: 'mission', duration: 6500, kicker: 'YEAR 1 REQUIREMENT', dialogue: ['Your future résumé is all you have left.', 'First, join UBC Thunderbots and earn 2 extracurriculars.', 'You have four years to recreate the rest of your résumé.', 'Choose your activities wisely. Build your résumé. Manage your sanity.', 'RECREATE YOUR FUTURE RÉSUMÉ'], visual: 'mission' },
  { id: 'title', duration: 5000, kicker: 'A RÉSUMÉ REWIND STORY', dialogue: ["Let's hack back to the future."], visual: 'title' },
];

// opts (used by src/endings): { scenes, art(scene) -> html | undefined, onScene(scene, artEl), skipLabel, hold }
// hold = stay on the last scene (skip jumps to it) instead of finishing.
export function openCutscene(onComplete, opts = {}) {
  const scenes = opts.scenes || CUTSCENE_SCENES;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  game.lockInput('cutscene');

  const overlay = document.createElement('div');
  overlay.className = `cutscene-overlay${reduceMotion ? ' cutscene-reduced' : ''}`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Opening cutscene');
  overlay.innerHTML = `
    <button class="cutscene-skip" type="button">${opts.skipLabel || 'Skip Intro'}</button>
    <div class="cutscene-year" aria-hidden="true"></div>
    <div class="cutscene-stage" aria-live="polite">
      <div class="cutscene-art"></div>
      <div class="cutscene-caption">
        <div class="cutscene-kicker"></div>
        <div class="cutscene-dialogue"></div>
        <button class="cutscene-next" type="button">Continue <span>›</span></button>
      </div>
    </div>
    <div class="cutscene-flash" aria-hidden="true"></div>`;
  document.body.append(overlay);

  let sceneIndex = 0;
  let timer = 0;
  let typingTimer = 0;
  let dialogueIndex = 0;
  let finished = false;

  const art = overlay.querySelector('.cutscene-art');
  const year = overlay.querySelector('.cutscene-year');
  const kicker = overlay.querySelector('.cutscene-kicker');
  const dialogue = overlay.querySelector('.cutscene-dialogue');

  function drawCharacter(canvas, look, gown = false, scale = 5) {
    canvas.width = 96; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    drawPlayer(ctx, 48, 82, scale, { dir: 'down', anim: 'idle', frame: 0, blink: false }, look);
    if (gown) {
      ctx.fillStyle = '#25213a'; ctx.fillRect(18, 57, 60, 27);
      ctx.fillStyle = '#f7efda'; ctx.fillRect(43, 58, 10, 26);
      ctx.fillStyle = '#e0588a'; ctx.fillRect(24, 56, 48, 4);
    }
  }

  function resumeHtml() {
    const targets = game.memory.STATS;
    const items = [
      ['GPA', targets.gpa?.target],
      ['Personal projects', targets.projects?.target],
      ['Extracurriculars', targets.extracurriculars?.target],
      ['Work experience', targets.coop?.target],
    ];
    return `<div class="resume-paper">
      <div class="resume-name">YOUR FUTURE RÉSUMÉ</div>
      <div class="resume-rule"></div>
      ${items.map(([label, value]) => `<div class="resume-row"><span>${label}</span><strong>${value}</strong></div>`).join('')}
    </div>`;
  }

  function artHtml(visual) {
    if (visual === 'graduation') return `<div class="scene-building"><b>IKB</b><i></i><i></i><i></i></div><div class="scene-character"><canvas></canvas><div class="graduation-gown"></div><div class="resume-hand">RÉSUMÉ</div><div class="confetti"></div></div>`;
    if (visual === 'resume') return resumeHtml();
    if (visual === 'machine') return `<div class="time-machine"><div class="machine-screen">2030</div><div class="machine-lights"><i></i><i></i><i></i></div><div class="machine-button">DO NOT TOUCH</div></div><div class="accident-character"><canvas></canvas></div>`;
    if (visual === 'travel') return `<div class="travel-clock"><span>2026</span></div><div class="travel-years"><i>2030</i><i>2029</i><i>2028</i><i>2027</i><i>2026</i></div><div class="lightning lightning-a"></div><div class="lightning lightning-b"></div>`;
    if (visual === 'dorm') return `<div class="dorm-room"><div class="dorm-window"><i></i></div><div class="dorm-bed"></div><div class="dorm-desk"></div><div class="dorm-character"><canvas></canvas><div class="held-resume">RÉSUMÉ</div></div></div>`;
    if (visual === 'mission') return `${resumeHtml()}<div class="mission-objective"><span>YEAR 1 REQUIREMENT</span><strong>JOIN UBC THUNDERBOTS + EARN 2 EXTRACURRICULARS</strong><small>RECREATE YOUR FUTURE RÉSUMÉ</small></div>`;
    return `<div class="title-bolt"></div><div class="title-logo"><span>RÉSUMÉ</span><strong>REWIND</strong><small>Let's hack back to the future.</small></div>`;
  }

  function typeDialogue(lines) {
    window.clearInterval(typingTimer);
    dialogueIndex = 0;
    dialogue.innerHTML = '';
    if (reduceMotion) {
      dialogue.innerHTML = lines.map((line) => `<p>${line}</p>`).join('');
      return;
    }

    let lineIndex = 0;
    let charIndex = 0;
    dialogue.innerHTML = '<p></p>';
    typingTimer = window.setInterval(() => {
      const line = lines[lineIndex];
      const current = dialogue.children[lineIndex];
      if (charIndex < line.length) {
        current.textContent += line[charIndex++];
      } else if (lineIndex < lines.length - 1) {
        lineIndex++; charIndex = 0;
        dialogue.append(document.createElement('p'));
      } else {
        window.clearInterval(typingTimer);
      }
    }, reduceMotion ? 0 : 24);
  }

  function showScene(index) {
    window.clearTimeout(timer);
    sceneIndex = index;
    const scene = scenes[sceneIndex];
    overlay.dataset.scene = scene.visual;
    kicker.textContent = scene.kicker;
    art.className = `cutscene-art cutscene-art--${scene.visual}`;
    art.innerHTML = opts.art?.(scene) ?? artHtml(scene.visual);

    const canvases = art.querySelectorAll('canvas');
    canvases.forEach((canvas) => drawCharacter(canvas, CHARACTERS[0], scene.visual === 'graduation', scene.visual === 'graduation' ? 4 : 4));

    year.textContent = scene.visual === 'travel' ? '2030 → 2026' : '';
    const nextButton = overlay.querySelector('.cutscene-next');
    nextButton.innerHTML = scene.visual === 'title' ? 'BEGIN YEAR 1 <span>›</span>' : 'Continue <span>›</span>';
    typeDialogue(scene.dialogue);
    opts.onScene?.(scene, art);
    art.animate?.([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], reduceMotion ? { duration: 1 } : { duration: 320, easing: 'ease-out' });

    if (!reduceMotion) timer = window.setTimeout(nextScene, scene.duration);
  }

  function nextScene() {
    if (sceneIndex < scenes.length - 1) showScene(sceneIndex + 1);
    else if (!opts.hold) finish();
  }

  function advance() {
    window.clearTimeout(timer);
    nextScene();
  }

  function skip() { if (opts.hold) showScene(scenes.length - 1); else finish(); }

  function finish() {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    window.clearInterval(typingTimer);
    window.removeEventListener('keydown', keyDown, true);
    window.removeEventListener('keyup', keyUp, true);
    overlay.classList.add('cutscene-closing');
    window.setTimeout(() => {
      overlay.remove();
      game.unlockInput('cutscene');
      onComplete?.();
    }, reduceMotion ? 0 : 220);
  }

  function keyDown(event) {
    event.stopPropagation();
    event.stopImmediatePropagation?.();
    if (event.repeat) return;
    if (event.key === 'Escape') skip();
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      advance();
    }
  }

  function keyUp(event) {
    event.stopPropagation();
    event.stopImmediatePropagation?.();
  }

  window.addEventListener('keydown', keyDown, true);
  window.addEventListener('keyup', keyUp, true);
  overlay.querySelector('.cutscene-skip').addEventListener('click', (event) => { event.stopPropagation(); skip(); });
  overlay.querySelector('.cutscene-next').addEventListener('click', (event) => { event.stopPropagation(); advance(); });

  showScene(0);
  return { finish };
}
