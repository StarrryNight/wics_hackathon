// Playable students (from the team's character sheet: five chibi pixel students, ~2.5 heads tall,
// big head, dark 1-px outline, front-facing). Scene illustrations draw the protagonist with the
// palette + hair style of the selected character, so every scene works for all five.
// Colours are approximations of the reference sheet — tune here in one place.
//
// hair styles:
//   'long'     — straight, shoulder-length, full blunt bangs (char 1)
//   'messy'    — short, tousled, swept fringe (char 2)
//   'curly'    — big rounded curly/coily volume (char 3)
//   'side'     — short side-parted, a bit fluffy (char 4)
//   'topknot'  — hair pulled up into a high top-knot / ponytail on top (char 5)
export const CHARACTERS = [
  { id: 'teal', name: 'Teal Jacket', hairStyle: 'long',
    skin: '#f2c9a8', skinShade: '#dba98a', hair: '#1f1b24', hairLight: '#3a3442',
    top: '#2f8f8f', topShade: '#226b6b', inner: '#f4f1ea', bottom: '#2b2a33', bottomShade: '#1d1c24',
    shoes: '#e9e2d0', outline: '#1b1620' },
  { id: 'orange', name: 'Orange Vest', hairStyle: 'messy',
    skin: '#f0c39c', skinShade: '#d6a37d', hair: '#7a4a2a', hairLight: '#9a6440',
    top: '#efe6d6', topShade: '#cfc3ad', inner: '#e98a2b', bottom: '#3a2c3a', bottomShade: '#281e28',
    shoes: '#efe6d6', outline: '#2a1d1a' },
  { id: 'lavender', name: 'Lavender Hoodie', hairStyle: 'curly',
    skin: '#8a5a3c', skinShade: '#6e4630', hair: '#2a1d1a', hairLight: '#43302a',
    top: '#9d8ac4', topShade: '#7d6aa6', inner: '#9d8ac4', bottom: '#3a3540', bottomShade: '#2a2630',
    shoes: '#f0eee8', outline: '#1e1614' },
  { id: 'green', name: 'Green Sweater', hairStyle: 'side',
    skin: '#f2c9a8', skinShade: '#dba98a', hair: '#c98a4a', hairLight: '#e0a868',
    top: '#3f6b3a', topShade: '#2f5230', inner: '#3f6b3a', bottom: '#c9b48a', bottomShade: '#a8936c',
    shoes: '#6b4a32', outline: '#2a1d14' },
  { id: 'red', name: 'Red Jacket', hairStyle: 'topknot',
    skin: '#e8b48f', skinShade: '#cc9470', hair: '#5a3424', hairLight: '#7a4a34',
    top: '#c8433a', topShade: '#9e322c', inner: '#f4f1ea', bottom: '#2c3a5c', bottomShade: '#1f2a44',
    shoes: '#2b2a33', outline: '#24161a' },
];

// eye/blush are shared
export const FACE = { eye: '#1b1620', blush: '#f29a9a' };

// The protagonist for scenes: the selected character (game.player.character) if it matches one of
// these ids, else the first.
// Start-screen character ids (src/art/characters.js) -> scene hero ids, matched by outfit/skin/hair.
export const START_TO_HERO = { maya: 'teal', jamie: 'orange', jules: 'lavender', owen: 'green', nina: 'red' };

export function heroFor(id) {
  const key = START_TO_HERO[id] || id;
  return CHARACTERS.find((c) => c.id === key) || CHARACTERS[0];
}
export const HERO = CHARACTERS[0];
