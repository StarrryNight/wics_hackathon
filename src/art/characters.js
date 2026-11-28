// Add a character = add an entry here; the start scene (src/start) lets the player pick.
// Each look is pure data: the palette feeds the pixel player sprite (src/art/sprites.js playerSprite).
//   palette: body / bodyLight (sphere shading), feet, sprout + leaf (head sprout), eye, blush, line (outline)
import { PLAYER } from './palette.js';

export const CHARACTERS = [
  { id: 'blob', name: 'Pink Blob', palette: { ...PLAYER } },
];
