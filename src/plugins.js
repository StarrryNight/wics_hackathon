// Loads feature modules. Each one registers itself through src/game/api.js.
// Order doesn't matter: modules use `await game.ready` and `await game.need('<service>')`.
// Each feature loads independently, so a broken feature (e.g. mid-edit) can't take the others
// (phone, UI, …) down with it — check the console for "[plugins] … failed to load".
// Adding a feature folder = one line here.
const features = {
  ui: () => import('./ui/index.js'),
  events: () => import('./events/index.js'),
  minigames: () => import('./minigames/index.js'),
  phone: () => import('./phone/index.js'),
  nav: () => import('./nav/index.js'),
  start: () => import('./start/index.js'),
  scenes: () => import('./scenes/index.js'),
  tasks: () => import('./tasks/index.js'),
  endings: () => import('./endings/index.js'),
  demo: () => import('./demo/index.js'),
};

for (const [name, load] of Object.entries(features)) {
  load().catch((err) => console.error(`[plugins] '${name}' failed to load — other features keep working`, err));
}
