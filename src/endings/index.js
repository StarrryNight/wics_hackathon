// Final cutscene on 'game:graduate' (same engine/styles as the opening, src/start/cutscene.js):
// graduation day -> résumé comparison -> ending reveal -> final card. ONE ending is picked from the final stats
// (ENDINGS below, first match wins). Debug: #ending=<id> plays that ending's cutscene with the current stats.
import './index.css';
import { game } from '../game/api.js';
import { openCutscene } from '../start/cutscene.js';

const frac = (s, k) => Math.min(1, Math.max(0, s[k] / game.memory.STATS[k].target)); // progress toward a résumé target
const score = (s) => ['gpa', 'coop', 'extracurriculars', 'projects', 'connections'].reduce((a, k) => a + frac(s, k), 0) / 5;
export const ENDINGS = [ // order matters: first match wins
  { id: 'overachiever', emoji: '🏆', title: 'The Overachiever', when: (s) => score(s) >= 1 && s.sanity < 50,
    lines: ['Every single résumé goal: met.', 'Sleep was never on the résumé.', 'Your therapist has a waiting list for you.'] },
  { id: 'linkedin-final-boss', emoji: '💼', title: 'The LinkedIn Final Boss', when: (s) => score(s) >= 0.8 && s.sanity < 50,
    lines: ['An incredible résumé. Recruiters weep.', 'Your social life? "Open to opportunities."', 'You post about this moment. 4,000 likes.'] },
  { id: 'academic-weapon', emoji: '📚', title: 'The Academic Weapon', when: (s) => s.gpa >= 3.8 && s.extracurriculars < 1,
    lines: ['A perfect GPA. Immaculate transcript.', 'Extracurriculars? You have heard of them.', 'The library knows your name.'] },
  { id: 'chronically-employed', emoji: '🧳', title: 'The Chronically Employed', when: (s) => s.coop >= 2 && s.gpa < 2.8,
    lines: ['So many co-ops. So many badges.', 'The transcript is... a story.', 'You are in a team meeting right now. Congrats.'] },
  { id: 'founder', emoji: '🚀', title: 'The Founder', when: (s) => s.coop < 1 && s.projects >= 2,
    lines: ['No offers. Plenty of side projects.', 'You skip the interview and pitch investors.', 'Your seed round is 3 friends and a Notion page.'] },
  { id: 'enlightened', emoji: '🧘', title: 'The Enlightened One', when: (s) => s.sanity >= 70 && score(s) >= 0.3,
    lines: ['An average résumé. Excellent sanity.', 'You touched grass. Repeatedly.', 'Honestly? You won.'] },
  { id: 'npc', emoji: '🧍', title: 'The NPC', when: (s) => score(s) < 0.3,
    lines: ['Four years. Almost nothing on the résumé.', 'You walked past every event.', 'The vibes, however, were immaculate.'] },
];
const FALLBACK = ENDINGS.find((e) => e.id === 'enlightened');
export const pickEnding = (stats) => ENDINGS.find((e) => e.when(stats)) || FALLBACK;

const ROWS = [['gpa', 'GPA'], ['coop', 'Work experience'], ['extracurriculars', 'Extracurriculars'], ['projects', 'Projects'], ['connections', 'Connections']];
let playing = false;

function play(ending) {
  if (playing) return;
  playing = true;
  const st = game.memory.stats(), T = game.memory.STATS;
  const rows = ROWS.map(([k, label]) => { const ok = st[k] >= T[k].target; return `<div class="resume-row"><span>${label}: ${st[k]} / ${T[k].target}</span><strong>${ok ? '✓' : '✗'}</strong></div>`; }).join('');
  const scenes = [
    { id: 'grad', duration: 5500, kicker: 'UBC · 2030', dialogue: ['Graduation day, 2030.', 'You made it through four years.', 'Time to see how the résumé turned out.'], visual: 'graduation' },
    { id: 'compare', duration: 6500, kicker: 'TARGET VS YOU', dialogue: ['You against your perfect future résumé.', `Sanity left: ${Math.round(st.sanity)}.`], visual: 'compare' },
    { id: 'ending', duration: 8000, kicker: 'YOUR ENDING', dialogue: ending.lines, visual: 'ending' },
    { id: 'final', duration: 1e9, kicker: 'THE END', dialogue: ['Everything is a pixel. Every pixel is a lie.'], visual: 'final' },
  ];
  openCutscene(() => { playing = false; }, {
    scenes, hold: true, skipLabel: 'Skip',
    art: (sc) => ({
      compare: `<div class="resume-paper"><div class="resume-name">TARGET VS YOU</div><div class="resume-rule"></div>${rows}</div>`,
      ending: `<div class="title-bolt"></div><div class="title-logo"><span>${ending.emoji}</span><strong>${ending.title}</strong></div>`,
      final: `<div class="title-logo"><span>${ending.emoji}</span><strong>${ending.title}</strong><div class="end-btns"><button class="end-btn primary" data-a="resume" type="button">View final résumé</button><button class="end-btn" data-a="again" type="button">Play again</button></div></div>`,
    })[sc.visual],
    onScene: (sc, art) => {
      if (sc.visual !== 'final') return;
      art.querySelector('[data-a=resume]').onclick = () => {
        const ov = document.querySelector('.cutscene-overlay');
        if (ov) ov.style.display = 'none';
        game.phone?.open('resume');
        const t = setInterval(() => { if (!game.phone?.isOpen()) { clearInterval(t); if (ov) ov.style.display = ''; } }, 300);
      };
      art.querySelector('[data-a=again]').onclick = () => { game.store.reset(); location.href = location.pathname + location.search; location.reload(); };
    },
  });
}

await game.ready;
game.on('game:graduate', ({ stats } = {}) => play(pickEnding(stats || game.memory.stats())));
const dbg = /(^#|&)ending=([\w-]+)/.exec(location.hash);
if (dbg) play(ENDINGS.find((e) => e.id === dbg[2]) || pickEnding(game.memory.stats()));
