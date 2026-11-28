// Interview — a CHANCE minigame (launched by the Co-op Interview event, src/events/interview.js).
// Answer two buzzword questions (click or 1/2/3; each answer nudges the odds a little, shown openly),
// then spin the wheel (click / Space, or it auto-spins). The green slice = your chance =
// game.interviewChance() + answer nudges (clamped 5–95%). The roll decides `won`; score = chance %.
// All tuning numbers live in INTERVIEW / QUESTIONS in src/events/interview.js.
import { INTERVIEW, QUESTIONS, chanceBreakdown, interviewRewards, fmtPct } from '../../events/interview.js';

const FONT = "'Nunito', system-ui, sans-serif";
const PLUM = '#7b5a6e', PINK = '#ff6f9c', MINT = '#7ed9b0', ROSE = '#ffc2d4';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

export default {
  id: 'interview',
  title: 'Co-op Interview',
  description: 'Say the right buzzwords, then pray to the hiring wheel.',
  icon: INTERVIEW.icon,
  howTo: ['Answer 2 questions (click or 1 / 2 / 3)', 'Answers nudge your odds a little', 'Spin the wheel (click or Space) — the rest is luck'],
  winText: 'Offer received! 🎉',
  loseText: '"We\'ve decided to move forward with other candidates."',
  rewards: (r) => interviewRewards(r.won),
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const qs = [...QUESTIONS].sort(() => Math.random() - 0.5).slice(0, INTERVIEW.questionsPerInterview)
      .map((q) => ({ q: q.q, a: [...q.a].sort(() => Math.random() - 0.5) }));
    let qi = 0, nudge = 0, picked = null, pickT = 0;
    let phase = 'ask', idle = 0; // ask → wheel → spin → done
    let rot = 0, from = 0, to = 0, spinT = 0, roll = 0, won = false;
    const spinDur = api.reduceMotion ? 0.6 : 2.6;
    const btn = (k) => ({ x: 70, y: 210 + k * 82, w: W - 140, h: 64 });

    const choose = (k) => {
      if (phase !== 'ask' || picked != null || !qs[qi].a[k]) return;
      picked = k; pickT = 0; nudge += qs[qi].a[k].nudge;
      api.sfx(qs[qi].a[k].nudge > 0 ? 'good' : qs[qi].a[k].nudge < 0 ? 'bad' : 'pop');
    };
    const spin = () => {
      if (phase !== 'wheel') return;
      const c = chanceBreakdown(nudge).chance;
      roll = Math.random(); won = roll < c;
      api.setScore(Math.round(c * 100));
      // success slice covers wheel fractions [0, c) starting at the top pointer; land on fraction `roll`
      from = rot; to = -roll * Math.PI * 2 - Math.PI * 2 * 5; spinT = 0; phase = 'spin'; api.sfx('jump');
    };
    api.onPointer((type, x, y) => {
      if (type !== 'down') return;
      if (phase === 'ask') for (let k = 0; k < 3; k++) { const b = btn(k); if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) choose(k); }
      else spin();
    });
    api.onKey((e) => { if (['1', '2', '3'].includes(e.key)) choose(+e.key - 1); else if (e.key === ' ' || e.key === 'Enter') spin(); });

    api.loop((dt) => {
      ctx.fillStyle = '#fff6fa'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (phase === 'ask') {
        const q = qs[qi];
        if (picked != null && (pickT += dt) > 1.1) { picked = null; if (++qi >= qs.length) { phase = 'wheel'; idle = 0; } }
        if (phase === 'ask') {
          ctx.font = `48px ${FONT}`; ctx.fillText('🧑‍💼', 90, 100);
          rr(ctx, 140, 55, W - 190, 90, 22); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd1df'; ctx.stroke();
          ctx.fillStyle = PLUM; ctx.font = `800 24px ${FONT}`; ctx.fillText(`"${q.q}"`, 140 + (W - 190) / 2, 100);
          ctx.font = `700 15px ${FONT}`; ctx.fillText(`Question ${qi + 1} / ${qs.length}`, W / 2, 30);
          q.a.forEach((a, k) => {
            const b = btn(k), sel = picked === k;
            rr(ctx, b.x, b.y, b.w, b.h, 18); ctx.fillStyle = sel ? '#ffe3ec' : '#fff'; ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = sel ? PINK : '#ffd1df'; ctx.stroke();
            ctx.fillStyle = PLUM; ctx.font = `800 20px ${FONT}`; ctx.textAlign = 'left';
            ctx.fillText(`${k + 1}.  ${a.t}`, b.x + 22, b.y + b.h / 2);
            if (sel) { ctx.textAlign = 'right'; ctx.fillStyle = a.nudge > 0 ? '#2fa874' : a.nudge < 0 ? '#e0588a' : PLUM; ctx.fillText(`${a.nudge >= 0 ? '+' : '−'}${Math.abs(a.nudge)}% odds`, b.x + b.w - 22, b.y + b.h / 2); }
            ctx.textAlign = 'center';
          });
        }
        return;
      }
      // ---- wheel + transparent math ----
      const b = chanceBreakdown(nudge), c = b.chance;
      if (phase === 'wheel' && (idle += dt) > 3) spin();
      if (phase === 'spin') {
        spinT += dt; const t = Math.min(1, spinT / spinDur);
        rot = from + (to - from) * (1 - (1 - t) ** 3);
        if (t >= 1) { phase = 'done'; api.flash(won ? MINT : ROSE); api.after(1200, () => api.finish({ won, score: Math.round(c * 100) })); }
      }
      ctx.textAlign = 'left'; ctx.fillStyle = PLUM; ctx.font = `800 22px ${FONT}`; ctx.fillText('Your odds', 50, 80);
      ctx.font = `700 18px ${FONT}`;
      [['Base', fmtPct(b.base)], ['LinkedIn prep', fmtPct(b.prep, true)], ['Anxiety', fmtPct(b.anxiety, true)], ['Your answers', fmtPct(b.nudge, true)]]
        .forEach(([l, v], i) => { ctx.textAlign = 'left'; ctx.fillText(l, 50, 125 + i * 34); ctx.textAlign = 'right'; ctx.fillText(v, 300, 125 + i * 34); });
      ctx.fillRect(50, 255, 250, 3);
      ctx.font = `900 28px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('Chance', 50, 285); ctx.textAlign = 'right'; ctx.fillStyle = '#2fa874'; ctx.fillText(fmtPct(c), 300, 285);
      ctx.fillStyle = PLUM; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'left';
      if (b.clamped) ctx.fillText('(capped to 5–95%)', 50, 315);
      ctx.fillText(phase === 'wheel' ? 'Click or Space to spin!' : phase === 'spin' ? 'HR is "circling back"…' : `Rolled ${Math.round(roll * 100)} — needed under ${Math.round(c * 100)}`, 50, 350);
      if (phase === 'done') { ctx.font = `900 30px ${FONT}`; ctx.fillStyle = won ? '#2fa874' : '#e0588a'; ctx.fillText(won ? 'OFFER! 💌' : 'REJECTED 📧', 50, 400); }

      const cx = 570, cy = 260, R = 180;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      const a0 = -Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + c * Math.PI * 2); ctx.closePath(); ctx.fillStyle = MINT; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0 + c * Math.PI * 2, a0 + Math.PI * 2); ctx.closePath(); ctx.fillStyle = ROSE; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.font = `800 18px ${FONT}`; ctx.fillStyle = PLUM; ctx.textAlign = 'center';
      for (const [mid, txt] of [[c / 2, 'OFFER 💌'], [(1 + c) / 2, 'REJECTED']]) {
        const ang = a0 + mid * Math.PI * 2; ctx.save(); ctx.rotate(ang); ctx.fillText(txt, R * 0.6, 0); ctx.restore();
      }
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd1df'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 16, cy - R - 22); ctx.lineTo(cx + 16, cy - R - 22); ctx.lineTo(cx, cy - R + 8); ctx.closePath(); ctx.fillStyle = PINK; ctx.fill();
    });
  },
};
