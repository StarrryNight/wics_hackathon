// Loads feature modules. Each one registers itself through src/game/api.js.
// Order doesn't matter: modules use `await game.ready` and `await game.need('<service>')`.
import './ui/index.js';
import './events/index.js';
import './minigames/index.js';
import './phone/index.js';
import './nav/index.js';
import './start/index.js';
