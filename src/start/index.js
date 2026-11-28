// Start scene + character select — entry point (loaded via src/plugins.js).
// Contract (see src/game/api.js header and AGENTS.md):
//   • On load: game.lockInput('start-scene') and show the start screen as a full-screen overlay.
//   • On pick: game.setCharacter(id)  (persists store key 'character'; renderer draws that look),
//              then game.unlockInput('start-scene') and game.emit('game:start', { character }).
//   • Available looks: game.characters() → [{ id, name, … }] (defined in src/art/characters.js).
import { game } from '../game/api.js';

export {};
void game;
