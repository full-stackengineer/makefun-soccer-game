// Harbor Cup — configuration: pitch geometry, teams, match rules and tuning.
// One job: every number the rest of the game shares lives here, so a rule
// change is a one-line edit and no other file hard-codes a dimension.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch rect, inside the stands. Goals sit on its left and right edges.
export const PITCH = { x: 110, y: 120, w: 1060, h: 560 };
export const GOAL = { mouth: 184, depth: 56, barHeight: 40 };
export const PLAYER_R = 20;
export const BALL_R = 20; // up from 18: the ball must stay findable at contact-sheet size

// A 2:00 match: short enough to finish in a sitting, long enough for a comeback.
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 3.5;
export const KICKOFF_SECONDS = 1.2;

// Movement tuning (pixels per second).
export const SPEED = {
  jog: 215,
  sprint: 315,
  gk: 255,
  dribble: 195,
  aiReact: 0.22,
};

// Ball tuning.
export const BALL = {
  passSpeed: 540,
  shotSpeed: 820,
  maxShotRise: 170, // vz of a full-power shot: it climbs, then dips under the bar
  friction: 430, // ground deceleration, px/s^2
  airDrag: 0.12,
  gravity: 620, // pulls z back to the ground
  bounce: 0.55, // how much speed survives a board or post bounce
};

// Stamina: sprinting drains it, jogging restores it; empty legs cannot sprint.
export const STAMINA = { max: 100, sprintDrain: 26, recover: 15, minToSprint: 12 };

// Teams: original names, original colours. Harbor Blues are the player's side.
export const TEAMS = [
  {
    key: 'home',
    name: 'HARBOR BLUES',
    short: 'HAR',
    shirt: '#2b6fd6',
    shorts: '#123a75',
    socks: '#dfe9ff',
    trim: '#ffffff',
    light: '#8ab8ff', // readable on the dark scoreboard
    gkShirt: '#f7c948', // keeper kit: gold, distinct from both outfield shirts
  },
  {
    key: 'away',
    name: 'EMBER REDS',
    short: 'EMB',
    shirt: '#d63a2b',
    shorts: '#6e130b',
    socks: '#ffe3de',
    trim: '#ffffff',
    light: '#ff9d8f', // readable on the dark scoreboard
    gkShirt: '#2ec4b6', // keeper kit: teal, distinct from both outfield shirts
  },
];

// 5-a-side formations: [goalkeeper, defender, midfielder, midfielder, forward].
// Spots are fractions of the pitch, measured from the team's own goal.
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.28 },
  { role: 'MF', fx: 0.42, fy: 0.68 },
  { role: 'MF', fx: 0.48, fy: 0.32 },
  { role: 'FW', fx: 0.62, fy: 0.5 },
];
export const SHIRT_NUMBERS = [1, 4, 6, 8, 10];

// Crowd: how many dots per stand row, and how excited they get.
// Gap widened so the stands read as a crowd, not confetti noise.
export const CROWD = { rows: 3, gap: 20, baseBounce: 2, cheerBounce: 14 };

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

export function goalCenter(team) {
  // team 0 defends the left goal, team 1 the right one.
  const x = team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

export function attackGoal(team) {
  return goalCenter(1 - team);
}
