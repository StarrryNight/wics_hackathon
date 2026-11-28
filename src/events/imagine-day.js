// Imagine Day — booths along both sides of Main Mall. Pure data: edit / add booths here.
//
// Event
//   id, title, icon, place      place is what gets written to game.memory entries
//   mall                        name of the line(s) in public/ubc-2d.json the booths line up along
//   anchor                      building/place name the stretch is measured from (projected onto the mall)
//   stretch: [from, to]         which part of the mall, in metres from the anchor (+ = south-east,
//                               toward Henry Angus / the fountain; - = north-west)
//   intro                       optional memory record written the first time you talk to any booth
//   booths                      spread evenly over the stretch, alternating sides (or set `side`)
//
// Booth
//   id, name, icon, color       color = tent stripe colour
//   side?: 'left' | 'right'     force a side of the mall (default: alternate)
//   start                       first node id
//   after                       line shown if you come back after finishing it
//   nodes: { [id]: node }
//
// Node (a step in the chain)
//   say       string or [strings] — dialog pages (plain text)
//   choices   [{ label, next?, record?, id? }] — buttons on the last page; `record` is written when picked
//   next      node id to continue to automatically (no choices)
//   record    memory entry written when this node is reached
//   minigame  { id, won, lost, skip } — launches minigame `id`, then continues at node won/lost
//             (skip: node used when that minigame isn't registered or was quit; default = won)
//   goto      booth id — sets the pink goal heart on that booth (chain into another booth)
//   (a node with no choices / next / minigame ends the booth's chain)
//
// record = { kind?, title?, outcome, stats?, resume?, linkedin?, instagram? }
//   kind defaults to 'choice' for a picked choice and 'event' for a node. id/place/event/booth are
//   filled in automatically. stats keys: gpa, coop, extracurriculars, projects, connections, sanity.

export const IMAGINE_DAY = {
  id: 'imagine-day',
  title: 'Imagine Day',
  icon: '🎪',
  place: 'Main Mall',
  mall: 'Main Mall',
  anchor: 'Walter C. Koerner Library',
  stretch: [-40, 230],
  intro: {
    kind: 'event',
    outcome: 'attended',
    stats: { sanity: -2 },
    instagram: 'first day vibes ✨ #imagineday #blessed #lost',
  },
  booths: [
    {
      id: 'free-pizza',
      name: 'Free Pizza*',
      icon: '🍕',
      color: '#ffb36b',
      start: 'hello',
      after: '"Check your inbox! You have 41 new newsletters. 🍕"',
      nodes: {
        hello: {
          say: [
            'A hand-drawn sign reads: FREE PIZZA*',
            'The asterisk, in very small print: "*for your email, phone number, and a lifelong commitment to the club mailing list."',
          ],
          choices: [
            { label: 'Give my real email', next: 'real', record: { outcome: 'gave real email', stats: { sanity: -3, connections: 1 } } },
            { label: 'Give a fake email', next: 'fake', record: { outcome: 'gave fake email', stats: { sanity: 2 } } },
            { label: 'Walk away hungry', record: { outcome: 'resisted the pizza', stats: { sanity: -1 } } },
          ],
        },
        real: {
          say: 'You receive one (1) slice of cheese pizza, slightly cold. Your phone buzzes. And buzzes. And buzzes.',
          record: {
            outcome: 'subscribed to everything',
            resume: 'Active member of 14 student mailing lists',
            instagram: 'free pizza hits different 🍕 #imagineday',
          },
        },
        fake: {
          say: '"pizzalover@definitelyreal.ca? Perfect!" You get a slice. Nobody will ever email you. Freedom.',
          record: { outcome: 'free pizza, zero consequences', instagram: 'outsmarted capitalism today 🍕😌' },
        },
      },
    },
    {
      id: 'coop-booth',
      name: 'Co-op Info Booth',
      icon: '💼',
      color: '#8fc7ff',
      start: 'hello',
      after: '"Remember: your 300 applications start now!"',
      nodes: {
        hello: {
          say: [
            'A smiling advisor hands you a brochure titled "Your Career Starts Now (It Is Already Late)".',
            '"Have you considered co-op? Real work experience! Only 300 applications per placement, on average!"',
          ],
          choices: [
            { label: 'Sign me up!', next: 'signup' },
            { label: 'I\'m only in first year…', next: 'first-year' },
          ],
        },
        signup: {
          say: '"Wonderful! Step one: your résumé. Go see the Résumé Clinic booth just down the mall — they\'ll fix it right up."',
          record: {
            outcome: 'signed up for co-op info session',
            stats: { connections: 1, sanity: -3 },
            linkedin: 'Excited to begin my professional journey by attending a co-op information session 🚀 #grateful',
          },
          goto: 'resume-clinic',
        },
        'first-year': {
          say: '"Exactly! Your peers started networking in the womb." They hand you a pamphlet anyway.',
          record: { outcome: 'got a guilt pamphlet', stats: { sanity: -5 } },
        },
      },
    },
    {
      id: 'resume-clinic',
      name: 'Résumé Clinic',
      icon: '📄',
      color: '#b9a3ff',
      start: 'hello',
      after: '"Remember: one page. Font size 6 is still a font size."',
      nodes: {
        hello: {
          say: [
            'A volunteer squints at your résumé. It currently says "Name" and "Hobbies: sleeping".',
            '"Okay. We can work with this. Let\'s add some… impact."',
          ],
          choices: [
            { label: 'Add "Proficient in Microsoft Word"', next: 'word', record: { outcome: 'added a skill', resume: 'Skills: Proficient in Microsoft Word (both versions)' } },
            { label: 'Reframe "sleeping" as "rest optimization"', next: 'sleep', record: { outcome: 'reframed hobbies', stats: { sanity: 3 }, resume: 'Hobbies: data-driven rest optimization' } },
          ],
        },
        word: {
          say: '"Beautiful. Recruiters love that." You feel 4% more employable.',
          record: { outcome: 'résumé improved', stats: { connections: 1 }, linkedin: 'Just got my résumé reviewed by industry professionals. Never stop growing 🌱' },
        },
        sleep: {
          say: '"Very innovative. We\'ll call it a personal project." You are not sure that is allowed.',
          record: { outcome: 'résumé improved', stats: { projects: 1 }, resume: 'Personal project: longitudinal sleep study (n=1)' },
        },
      },
    },
    {
      id: 'robotics-club',
      name: 'Robotics Club',
      icon: '🤖',
      color: '#7fd6b2',
      start: 'hello',
      after: '"Team meeting is at 7 a.m. Saturday. Bring snacks. And a soldering iron."',
      nodes: {
        hello: {
          say: [
            'A robot rolls toward you, beeps, and drives into a table leg.',
            '"We build robots! Well, mostly we build spreadsheets about robots. Want to join?"',
          ],
          choices: [
            { label: 'Join the team', next: 'tryout' },
            { label: 'Just here for the stickers', record: { outcome: 'took stickers', stats: { sanity: 1 }, instagram: 'laptop sticker collection +1 🤖' } },
          ],
        },
        tryout: {
          say: '"Great! Quick tryout: help us fix the bot before the demo."',
          minigame: { id: 'robot-fix', won: 'joined', lost: 'joined-anyway', skip: 'joined' },
        },
        joined: {
          say: '"Welcome aboard! You\'re now Vice-Assistant Logistics Coordinator."',
          record: {
            outcome: 'joined robotics club',
            stats: { extracurriculars: 1, sanity: -5 },
            resume: 'Vice-Assistant Logistics Coordinator, Undergraduate Robotics Team',
            linkedin: 'Thrilled to announce I\'ve joined a world-class engineering design team 🤖 #leadership',
          },
        },
        'joined-anyway': {
          say: '"The bot is on fire, but honestly that happens every week. You\'re in!"',
          record: {
            outcome: 'joined robotics club (after setting robot on fire)',
            stats: { extracurriculars: 1, sanity: -8 },
            resume: 'Member, Undergraduate Robotics Team (hardware stress-testing)',
          },
        },
      },
    },
    {
      id: 'wellness',
      name: 'Wellness Booth',
      icon: '🧸',
      color: '#ff9fc0',
      start: 'hello',
      after: '"You\'re doing great. Drink some water!" 💧',
      nodes: {
        hello: {
          say: [
            'A booth with beanbags, tea, and a sign: "Take a breath. Your résumé can wait."',
            'Can it, though?',
          ],
          choices: [
            { label: 'Sit down for a minute', next: 'rest' },
            { label: 'No time, I have a career to build', record: { outcome: 'skipped self-care', stats: { sanity: -4, connections: 1 }, linkedin: 'Rest is for people without goals. #grindset' } },
          ],
        },
        rest: {
          say: 'You sip some tea and stare at the trees for a while. Nothing happens. It is lovely.',
          record: { outcome: 'took a break', stats: { sanity: 10 }, instagram: 'touching grass 🌿 #selfcare' },
        },
      },
    },
  ],
};
