// PLACEHOLDER minigame used by activities.js until a real game with the intended id is registered.
// 7 seconds: click / tap / press Space as many times as you can. perf = taps / GOAL (capped at 1).
// activities.js renames it per run (def.title / def.description) so the player sees which game it stands in for.
const GOAL = 24;

export const placeholderMinigame = {
  id: 'placeholder',
  title: 'Minigame (placeholder)',
  description: 'The real minigame is not ready yet — mash to show how hard you try.',
  icon: '🚧',
  duration: 7,
  howTo: ['Click, tap or press Space as fast as you can', `${GOAL} taps = full marks`],
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    let taps = 0, pulse = 0;
    const tap = () => { taps++; pulse = 1; api.setScore(taps); api.sfx('pop'); if (taps >= GOAL) api.finish({ won: true, score: taps, perf: 1 }); };
    api.onPointer((type) => { if (type === 'down') tap(); });
    api.onKey((e) => { if (e.key === ' ' && !e.repeat) tap(); });
    api.onTimeUp(() => api.finish({ won: taps >= GOAL * 0.5, score: taps, perf: Math.min(1, taps / GOAL) }));
    api.loop((dt) => {
      pulse = Math.max(0, pulse - dt * 4);
      ctx.fillStyle = '#fff6fa'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7b5a6e';
      ctx.font = "800 26px 'Nunito', system-ui, sans-serif";
      ctx.fillText(api.options.label || 'Minigame', W / 2, 90);
      ctx.font = "700 16px 'Nunito', system-ui, sans-serif";
      ctx.fillText('(placeholder — mash Space / click!)', W / 2, 125);
      ctx.fillStyle = '#ffd1df'; ctx.fillRect(100, 240, W - 200, 36);
      ctx.fillStyle = '#ff6f9c'; ctx.fillRect(100, 240, (W - 200) * Math.min(1, taps / GOAL), 36);
      ctx.font = `${Math.round(60 + pulse * 18)}px sans-serif`; ctx.fillText('🚧', W / 2, 360);
    });
  },
};
