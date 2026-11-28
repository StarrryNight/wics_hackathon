// Final Exam — Academic Judgment Day. Sanity lowers the available question difficulty.
const QUESTIONS = {
  easy: [
    ['What does UBC stand for?', ['University of British Columbia', 'Union Basketball Club', 'Universal Book Club', 'Underwater Biking Center'], 0],
    ['Which input makes a character move left in most games?', ['A / Left', 'D / Right', 'W / Up', 'S / Down'], 0],
    ['A GPA is primarily a measure of…', ['Academic performance', 'Campus size', 'Tuftime', 'Bus capacity'], 0],
  ],
  hard: [
    ['What is the surname of UBC’s namesake?—wait, UBC has a…', ['No namesake: University of British Columbia', 'Brock', 'Columbia', 'Waltz'], 0],
    ['In CSS, which unit is relative to the root element?', ['rem', 'em', 'vh', 'px'], 0],
    ['Which JavaScript prototype is used for key-value collections?', ['Map', 'Set', 'Array', 'Promise'], 0],
  ],
  niche: [
    ['UBC is located on which traditional, ancestral, and unceded territory?', ['Musqueam', 'Tsleil-Waututh', 'Métis Nation', 'Haida Nation'], 0],
    ['Before a Canvas 2D frame is composited, which transform state is restored normally?', ['A saved transform stack', 'The DOM tree', 'GPU memory', 'The browser cache'], 0],
    ['The Borwein integrals can become famously surprising because…', ['They stop matching π patterns', 'They only use letters', 'They solve every exam', 'They require seaweed'], 0],
  ],
};

export default {
  id: 'final-exam',
  title: 'Final Exam — Academic Judgment Day',
  icon: '📝',
  description: 'Answer the exam. Low sanity means more obscure questions.',
  duration: 18,
  howTo: ['Choose 1–4 or tap an answer', 'Correct answers advance the GPA', 'Unanswered questions count as wrong'],
  winText: 'Academic life: briefly saved.',
  loseText: 'The rubric was emotionally unavailable.',
  rewards: (r) => r.won ? { gpa: r.score / 100 * 1.8, sanity: -2 } : { gpa: 0.45, sanity: -10, anxiety: 8 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const sanity = api.options?.sanity ?? 100;
    const pool = sanity >= 80 ? [...QUESTIONS.easy]
      : sanity >= 60 ? [...QUESTIONS.easy, ...QUESTIONS.hard]
      : sanity >= 40 ? [...QUESTIONS.hard]
      : sanity >= 20 ? [...QUESTIONS.hard, ...QUESTIONS.niche]
        : [...QUESTIONS.niche];
    const qs = [...pool].sort(() => Math.random() - 0.5).slice(0, 5);
    let qi = 0, correct = 0, selected = null, delay = 0, finished = false;

    const choose = (i) => {
      if (selected != null || finished) return;
      selected = i; delay = 0;
      if (i === qs[qi][2]) { correct++; api.sfx('good'); api.flash('#b8ebcf'); }
      else { api.sfx('bad'); api.shake(7); }
    };
    api.onPointer((type, x, y) => {
      if (type !== 'down' || selected != null) return;
      for (let i = 0; i < 4; i++) {
        const y0 = 188 + i * 68;
        if (x > 80 && x < W - 80 && y > y0 && y < y0 + 52) choose(i);
      }
    });
    api.onKey((e) => { if (/^[1-4]$/.test(e.key)) choose(+e.key - 1); });
    api.onTimeUp(() => api.finish({ won: correct >= 3, score: Math.round(correct / 5 * 100) }));

    api.loop((dt) => {
      ctx.fillStyle = '#f7f2ff'; ctx.fillRect(0, 0, W, H);
      if (finished) return;
      if (selected != null) {
        delay += dt;
        if (delay > 0.8) { qi++; selected = null; if (qi >= qs.length) { finished = true; const score = Math.round(correct / qs.length * 100); api.setScore(score); api.finish({ won: correct >= 3, score }); } }
      }
      if (qi >= qs.length) return;
      const [question, answers, answer] = qs[qi];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7b5a6e'; ctx.font = "800 18px 'Nunito', system-ui, sans-serif";
      ctx.fillText(`FINAL EXAM  ${qi + 1}/${qs.length}  ·  Sanity ${sanity}`, W / 2, 38);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d9c5ef'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(60, 65, W - 120, 105, 18) : ctx.rect(60, 65, W - 120, 105);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4e3d55'; ctx.font = "800 23px 'Nunito', system-ui, sans-serif";
      ctx.fillText(question, W / 2, 118);
      answers.forEach((text, i) => {
        const y = 188 + i * 68;
        const chosen = selected === i, right = i === answer && selected != null;
        ctx.fillStyle = right ? '#b8ebcf' : chosen ? '#ffd1df' : '#fff';
        ctx.strokeStyle = right ? '#54a87a' : chosen ? '#ff6f9c' : '#e0d1ec';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(80, y, W - 160, 52, 14) : ctx.rect(80, y, W - 160, 52);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#5d4764'; ctx.font = "800 17px 'Nunito', system-ui, sans-serif";
        ctx.textAlign = 'left'; ctx.fillText(`${i + 1}.  ${text}`, 105, y + 26); ctx.textAlign = 'center';
      });
    });
  },
};
