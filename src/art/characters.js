// Character looks and permanent gameplay configurations.
// The start scene previews these entries; confirmation initializes state through game.memory/store.
import { PLAYER } from './palette.js';

export const CHARACTERS = [
  {
    id: 'maya', name: 'Maya', archetype: 'The Academic Weapon',
    description: 'The syllabus is her favourite genre of literature.',
    sprite: 'maya', palette: { ...PLAYER, body: '#f2f2ea', bodyLight: '#fffaf2', feet: '#1f6e87', hair: '#32202f', hairLight: '#4a2e3f', skin: '#ffd0a8', shirt: '#fff7ec', jacket: '#246f86', pants: '#3e2a32', shoes: '#37252d', blush: '#ef9c8e', line: '#35202d' },
    startingStats: { gpa: 0, projects: 0, extracurriculars: 0, coop: 0, sanity: 100 },
    maxSanity: 100,
    costModifiers: { finalExam: -10, club: 5 },
    unlockOverrides: { mayaResearchProjects: true },
    advantage: 'Final exams cost 10 less sanity.',
    disadvantage: 'Club activities cost 5 more sanity.',
    special: 'Research-themed personal projects are available in Year 1. Reuse the standard personal project event.',
  },
  {
    id: 'jamie', name: 'Jamie', archetype: 'The Campus Celebrity',
    description: 'Knows everyone on campus except their professor.',
    sprite: 'jamie', palette: { ...PLAYER, body: '#df9a43', bodyLight: '#f7c17c', feet: '#9a86da', hair: '#713b24', hairLight: '#9a5a32', skin: '#f2b27e', shirt: '#d59a34', jacket: '#5d3159', pants: '#49312f', shoes: '#38272f', blush: '#dd7f72', line: '#38202d' },
    startingStats: { gpa: 0, projects: 0, extracurriculars: 1, coop: 0, sanity: 100 },
    maxSanity: 100,
    costModifiers: { club: -5, designTeam: -5, finalExam: 5 },
    unlockOverrides: { designTeamNeedsClub: false },
    advantage: 'Club and design team activities cost 5 less sanity.',
    disadvantage: 'Final exams cost 5 more sanity.',
    special: 'Design team participation does not require prior club participation.',
  },
  {
    id: 'jules', name: 'Jules', archetype: 'The Vibe Coder',
    description: 'Has 47 GitHub repositories and three functioning projects.',
    sprite: 'jules', palette: { ...PLAYER, body: '#7d5ba8', bodyLight: '#b59bd1', feet: '#719fd6', hair: '#3a292f', hairLight: '#54383e', skin: '#7a4a38', shirt: '#9c7ab5', jacket: '#5d426f', pants: '#473036', shoes: '#38272f', blush: '#b87364', line: '#35202d' },
    startingStats: { gpa: 0, projects: 1, extracurriculars: 0, coop: 0, sanity: 100 },
    maxSanity: 100,
    costModifiers: { personalProject: -5, hackathon: -5, coop: 5 },
    unlockOverrides: { hackathonYear1: true, hackathonNoProjectPrerequisite: true },
    advantage: 'Personal projects and hackathons cost 5 less sanity.',
    disadvantage: 'Co-op costs 5 more sanity.',
    special: 'Hackathons unlock in Year 1 without requiring prior personal project completion.',
  },
  {
    id: 'owen', name: 'Owen', archetype: 'The Corporate Hustler',
    description: 'Has been actively leveraging synergies since orientation.',
    sprite: 'owen', palette: { ...PLAYER, body: '#7a8c67', bodyLight: '#b8c5a3', feet: '#de9866', hair: '#6a3a24', hairLight: '#a66a3e', skin: '#f3b57f', shirt: '#65705a', jacket: '#344437', pants: '#bda267', shoes: '#49312f', blush: '#dc8875', line: '#35202d' },
    startingStats: { gpa: 0, projects: 0, extracurriculars: 0, coop: 1, sanity: 100 },
    maxSanity: 100,
    costModifiers: { careerFair: -5, coop: -5, personalProject: 5 },
    unlockOverrides: { coopYear2WithoutCareerFair: true },
    advantage: 'Career fairs and co-op cost 5 less sanity.',
    disadvantage: 'Personal projects cost 5 more sanity.',
    special: 'Co-op unlocks in Year 2 without a career fair prerequisite. The personal project prerequisite still applies.',
  },
  {
    id: 'nina', name: 'Nina', archetype: 'The Overachiever',
    description: 'Somehow has 26 hours in a day.',
    sprite: 'nina', palette: { ...PLAYER, body: '#a94e38', bodyLight: '#db8062', feet: '#d9b64a', hair: '#603020', hairLight: '#8a4b35', skin: '#c87550', shirt: '#f2ede3', jacket: '#9c3f2f', pants: '#3f4a73', shoes: '#38272f', blush: '#b96b5a', line: '#35202d' },
    startingStats: { gpa: 0, projects: 0, extracurriculars: 0, coop: 0, sanity: 110 },
    maxSanity: 110,
    costModifiers: {},
    unlockOverrides: {},
    advantage: 'Receives 110 sanity at the beginning of every academic year.',
    disadvantage: 'No activity-specific discounts or penalties.',
    special: 'Follows standard event unlock requirements.',
  },
];

export function getCharacter(id) {
  return CHARACTERS.find((character) => character.id === id) || CHARACTERS[0];
}

export function getActivityCost(characterId, activity, baseCost) {
  const character = getCharacter(characterId);
  const modifier = character.costModifiers?.[activity] || 0;
  return Math.max(0, baseCost + modifier);
}

export function isEventUnlocked(characterId, eventId, context = {}) {
  const character = getCharacter(characterId);
  const year = context.year || 1;
  const completed = context.completedEvents || [];
  const projects = context.projects || 0;
  const extracurriculars = context.extracurriculars || 0;

  if (eventId === 'design-team') {
    if (character.unlockOverrides.designTeamNeedsClub === false) return year >= 1 && year <= 2;
    return year >= 1 && year <= 2 && extracurriculars >= 1;
  }
  if (eventId === 'hackathon') {
    if (year < 2 && !(character.unlockOverrides.hackathonYear1 && year === 1)) return false;
    if (year > 4) return false;
    if (character.unlockOverrides.hackathonNoProjectPrerequisite) return true;
    return year >= 2 && projects >= 1;
  }
  if (eventId === 'coop') {
    const personalProjectReady = projects >= 1;
    if (year < 2) return false;
    if (character.unlockOverrides.coopYear2WithoutCareerFair) {
      return personalProjectReady;
    }
    return personalProjectReady && (completed.includes('career-fair') || year >= 3);
  }
  if (eventId === 'final-exam') return year >= 1 && year <= 4;
  if (eventId === 'personal-project') return year >= 1 && year <= 4;
  if (eventId === 'career-fair') return year >= 2 && year <= 4;
  if (eventId === 'club') return year >= 1 && year <= 4;
  return true;
}
