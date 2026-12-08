// Harbor Cup — match: the state machine of one game.
// One job: own the score, the clock, the phases and who holds the ball, and
// turn player intentions (pass, shoot, tackle) into ball movement.
// Rendering lives in render.js, decisions in ai.js, motion in physics.js.

import {
  BALL,
  FORMATION,
  GOAL,
  MATCH_SECONDS,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_SECONDS,
  PITCH,
  SHIRT_NUMBERS,
  SPEED,
  STAMINA,
} from './config.js';
import { attackGoal, goalCenter, pitchCenter } from './config.js';
import { canTakeBall, clamp, dist, kick, makeBall, norm, stepBall, stepPlayer, separatePlayers } from './physics.js';
import { decideAI, updateStamina } from './ai.js';
import { bumpExcitement, launchConfetti, setExcitement } from './crowd.js';

export const PHASES = { TITLE: 'title', KICKOFF: 'kickoff', PLAY: 'play', GOAL: 'goal', FULLTIME: 'fulltime' };

function makePlayer(team, slot) {
  return {
    team,
    slot,
    role: FORMATION[slot].role,
    num: SHIRT_NUMBERS[slot],
    x: 0,
    y: 0,
    mx: 0,
    my: 0,
    speed: 0,
    stamina: STAMINA.max,
    tackleCd: 0,
    flash: 0, // white flash frames after a tackle
  };
}

export function makeMatch() {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let s = 0; s < 5; s++) players.push(makePlayer(t, s));
  }
  const c = pitchCenter();
  return {
    players,
    ball: makeBall(c.x, c.y),
    phase: PHASES.TITLE,
    phaseT: 0,
    clock: MATCH_SECONDS, // counts down
    score: [0, 0],
    controlled: null, // the team-0 outfield player the human drives
    scorer: null,
    message: '',
    messageT: 0,
    shotPower: 0, // charge shown while Space is held
    stats: { shots: [0, 0], possession: [0, 0] }, // live match stats for the scoreboard
    demo: false, // frozen showcase state for screenshots
    started: false,
  };
}

function placeFormation(state, kickoffTeam) {
  // Both teams take their spots; the kickoff team's forwards stand by the ball.
  const c = pitchCenter();
  for (const p of state.players) {
    const f = FORMATION[p.slot];
    const left = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = p.team === 0 ? 1 : -1;
    p.x = left + dir * f.fx * PITCH.w;
    p.y = PITCH.y + f.fy * PITCH.h;
    p.mx = 0;
    p.my = 0;
    p.speed = 0;
    p.stamina = STAMINA.max;
    p.tackleCd = 0;
  }
  const fw = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const mf = state.players.find((p) => p.team === kickoffTeam && p.slot === 3);
  // Stand clear of the ball: players and ball are bigger now, so 26px apart
  // would overlap.
  fw.x = c.x - (kickoffTeam === 0 ? 38 : -38);
  fw.y = c.y;
  mf.x = c.x + (kickoffTeam === 0 ? 38 : -38);
  mf.y = c.y + 34;
  state.ball = makeBall(c.x, c.y);
  state.ball.owner = fw;
  // Control always sits on a Blue outfield player, whoever kicks off.
  state.controlled = state.players.find((p) => p.team === 0 && p.role === 'FW');
}

export function startMatch(state) {
  state.score = [0, 0];
  state.clock = MATCH_SECONDS;
  state.scorer = null;
  state.message = '';
  state.stats = { shots: [0, 0], possession: [0, 0] };
  placeFormation(state, 0);
  state.phase = PHASES.KICKOFF;
  state.phaseT = KICKOFF_SECONDS;
  state.started = true;
}

function toKickoff(state, team) {
  placeFormation(state, team);
  state.phase = PHASES.KICKOFF;
  state.phaseT = KICKOFF_SECONDS;
  state.message = team === 0 ? 'KICK OFF — HARBOR BLUES' : 'KICK OFF — EMBER REDS';
  state.messageT = 1.4;
}

export function fullTimeText(state) {
  if (state.score[0] > state.score[1]) return 'FULL TIME — HARBOR BLUES WIN';
  if (state.score[1] > state.score[0]) return 'FULL TIME — EMBER REDS WIN';
  return 'FULL TIME — A DRAW';
}

function nearestOutfieldToBall(state, team) {
  let best = null;
  let bd = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function switchControl(state) {
  // Control follows the ball: whoever on the Blues is nearest to it, unless
  // the current controlled player still has it. The goalkeeper never takes
  // control: they distribute and the nearest outfield player takes over.
  if (state.ball.owner && state.ball.owner.team === 0 && state.ball.owner.role !== 'GK') {
    state.controlled = state.ball.owner;
    return;
  }
  const next = nearestOutfieldToBall(state, 0);
  if (next && next !== state.controlled) state.controlled = next;
}

function doPass(state, from, target) {
  if (!target) return false;
  const b = state.ball;
  const lead = 0.35; // pass ahead of a moving teammate
  const tx = target.x + target.mx * target.speed * lead;
  const ty = target.y + target.my * target.speed * lead;
  kick(b, tx, ty, BALL.passSpeed, 26, from);
  b.trail = [];
  return true;
}

function passTargetInDirection(state, from, dx, dy) {
  // The teammate best aligned with the aim direction (keys, or a mouse click).
  let best = null;
  let bestScore = -Infinity;
  for (const q of state.players) {
    if (q.team !== from.team || q === from) continue;
    const vx = q.x - from.x;
    const vy = q.y - from.y;
    const d = Math.hypot(vx, vy);
    if (d < 1) continue;
    const align = (vx * dx + vy * dy) / d;
    const score = align * 2 - d / 900;
    if (align > 0.1 && score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  if (best) return best;
  // Fallback: the nearest teammate other than the passer — never the passer,
  // who stands on the ball and would pass to themselves.
  let fallback = null;
  let fd = Infinity;
  for (const q of state.players) {
    if (q.team !== from.team || q === from) continue;
    const d = dist(q.x, q.y, from.x, from.y);
    if (d < fd) {
      fd = d;
      fallback = q;
    }
  }
  return fallback;
}

function doShoot(state, from, power) {
  const goal = attackGoal(from.team);
  const b = state.ball;
  state.stats.shots[from.team]++; // every shot on goal counts, scored or saved
  const aimY = goal.y + (Math.random() - 0.5) * (GOAL.mouth * 0.55);
  const speed = BALL.shotSpeed * (0.55 + power * 0.6);
  const rise = BALL.maxShotRise * power;
  kick(b, goal.x, aimY, speed, rise, from);
  b.trail = [];
  return true;
}

function doTackle(state, from) {
  // A tackle is a lunge: a short burst toward the ball with a cooldown.
  // It does not always come off — a mistimed lunge whiffs and the tackler
  // sails past, so a carrier who shields the ball can beat the press.
  const b = state.ball;
  const carrier = b.owner;
  if (!carrier || carrier.team === from.team) return false;
  if (dist(from.x, from.y, carrier.x, carrier.y) > 46) return false;
  from.tackleCd = 1.4;
  from.flash = 0.18;
  const d = norm(carrier.x - from.x, carrier.y - from.y);
  from.mx = d.x;
  from.my = d.y;
  from.speed = SPEED.sprint * 1.25;
  if (Math.random() > 0.65) return false; // whiff: the ball stays put
  b.owner = null;
  kick(b, from.x + d.x * 60, from.y + d.y * 60, 260, 40, from);
  // The tackled player may not catch the ball straight back either.
  b.noTake = [from, carrier];
  return true;
}

function onGoal(state, scoringTeam, crowd, audio) {
  state.score[scoringTeam]++;
  state.scorer = null;
  // The team that conceded kicks off: the scorer's ball had no owner when it
  // crossed the line, so the kickoff team cannot be read off the ball.
  state.nextKickoff = 1 - scoringTeam;
  state.phase = PHASES.GOAL;
  state.phaseT = GOAL_CELEBRATION_SECONDS;
  state.message = `GOAL! ${scoringTeam === 0 ? 'HARBOR BLUES' : 'EMBER REDS'} — ${state.score[0]} : ${state.score[1]}`;
  state.messageT = GOAL_CELEBRATION_SECONDS;
  setExcitement(crowd, 1);
  launchConfetti(crowd);
  audio.goalJingle();
  audio.startCheer();
  audio.whistle();
}

function onFullTime(state, audio) {
  state.phase = PHASES.FULLTIME;
  state.phaseT = 0;
  state.ball.owner = null;
  state.message = fullTimeText(state);
  state.messageT = 999;
  audio.whistle(true);
  audio.stopCheer();
}

/** One frame of match logic. `input` is the polled input state; `audio` and `crowd` are wired in. */
export function updateMatch(state, input, audio, crowd, dt) {
  if (state.demo) return; // showcase states never advance on their own
  if (state.phase === PHASES.TITLE) {
    if (input.passPressed || input.shootReleased || input.restartPressed || input.click) {
      startMatch(state);
      audio.unlock();
      audio.whistle();
    }
    return;
  }
  if (state.phase === PHASES.FULLTIME) {
    if (input.restartPressed) {
      startMatch(state);
      audio.whistle();
    }
    return;
  }

  state.messageT = Math.max(0, state.messageT - dt);

  if (state.phase === PHASES.KICKOFF) {
    state.phaseT -= dt;
    if (state.phaseT <= 0) {
      state.phase = PHASES.PLAY;
      state.message = '';
    }
    return;
  }

  if (state.phase === PHASES.GOAL) {
    state.phaseT -= dt;
    if (state.phaseT <= 0) {
      audio.stopCheer();
      toKickoff(state, state.nextKickoff ?? 0);
    }
    return;
  }

  // PLAY
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    onFullTime(state, audio);
    return;
  }

  const ctrl = state.controlled;
  const ball = state.ball;

  // Human input drives the controlled player.
  if (ctrl) {
    const sprinting = input.sprint && (input.moveX !== 0 || input.moveY !== 0);
    const canSprint = updateStamina(ctrl, sprinting, dt);
    const speed = sprinting && canSprint ? SPEED.sprint : ball.owner === ctrl ? SPEED.dribble : SPEED.jog;
    ctrl.mx = input.moveX;
    ctrl.my = input.moveY;
    ctrl.speed = input.moveX || input.moveY ? speed : 0;
    state.shotPower = input.shootHeld ? input.shootPower : 0;

    if (ball.owner === ctrl) {
      if (input.passPressed) {
        const dir = input.moveX || input.moveY ? { x: input.moveX, y: input.moveY } : norm(attackGoal(0).x - ctrl.x, attackGoal(0).y - ctrl.y);
        const target = input.click
          ? passTargetInDirection(state, ctrl, input.click.x - ctrl.x, input.click.y - ctrl.y)
          : passTargetInDirection(state, ctrl, dir.x, dir.y);
        if (doPass(state, ctrl, target)) audio.pass();
      } else if (input.shootReleased) {
        doShoot(state, ctrl, Math.max(0.25, input.shootPower));
        audio.kick(input.shootPower);
        bumpExcitement(crowd, 0.35);
      } else if (input.click) {
        // A click toward the goal is a shot; anywhere else, a pass that way.
        const goal = attackGoal(0);
        const toGoal = Math.abs(input.click.x - goal.x) < 90 && Math.abs(input.click.y - goal.y) < GOAL.mouth;
        if (toGoal) {
          doShoot(state, ctrl, 0.7);
          audio.kick(0.7);
          bumpExcitement(crowd, 0.35);
        } else {
          const target = passTargetInDirection(state, ctrl, input.click.x - ctrl.x, input.click.y - ctrl.y);
          if (doPass(state, ctrl, target)) audio.pass();
        }
      }
    } else if (input.tacklePressed || (input.click && ball.owner && ball.owner.team !== 0)) {
      if (doTackle(state, ctrl)) audio.kick(0.4);
    }
    if (input.shootReleased) state.shotPower = 0;
  }

  // AI for everyone else.
  for (const p of state.players) {
    if (p === ctrl) continue;
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    const act = decideAI(p, state, dt);
    if (act.type === 'pass' && ball.owner === p) {
      if (doPass(state, p, act.to)) audio.pass();
    } else if (act.type === 'shoot' && ball.owner === p) {
      doShoot(state, p, act.power ?? 0.7);
      audio.kick(act.power ?? 0.7);
      bumpExcitement(crowd, 0.35);
    } else if (act.type === 'tackle') {
      doTackle(state, p);
    }
    updateStamina(p, false, dt);
  }
  if (ctrl) ctrl.tackleCd = Math.max(0, ctrl.tackleCd - dt);

  // Move players, then the ball.
  for (const p of state.players) {
    stepPlayer(p, dt);
    p.flash = Math.max(0, p.flash - dt);
  }
  separatePlayers(state.players);

  const result = stepBall(ball, dt);
  if (result === 'goal-home') onGoal(state, 0, crowd, audio);
  else if (result === 'goal-away') onGoal(state, 1, crowd, audio);
  else if (result === 'post') audio.post();

  // The save: a fast, low ball that reaches a keeper is parried back upfield
  // instead of flying past them. Without this every shot on target scores.
  if (!ball.owner && ball.z < 34) {
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 260) {
      for (const gk of state.players) {
        if (gk.role !== 'GK') continue;
        if (dist(gk.x, gk.y, ball.x, ball.y) < 22) {
          const dir = gk.team === 0 ? 1 : -1;
          ball.vx = dir * (220 + Math.random() * 120);
          ball.vy = (Math.random() - 0.5) * 260;
          ball.vz = 70;
          ball.trail = [];
          ball.noTake = [gk];
          ball.noTakeT = 0.35;
          audio.bounce();
          bumpExcitement(crowd, 0.15);
          break;
        }
      }
    }
  }

  // Pickups: whoever reaches a loose ball first takes it — except the player
  // who just kicked it, until their no-take window runs out. A fast ball
  // (a pass or a shot) can only be taken clean by the kicking team: an
  // opponent standing in the lane cannot catch a rocket, or no shot on goal
  // would ever reach the keeper. Once the ball slows, anyone may take it.
  ball.noTakeT = Math.max(0, (ball.noTakeT || 0) - dt);
  if (!ball.owner && ball.z <= 16) {
    const sp = Math.hypot(ball.vx, ball.vy);
    const takers = [...state.players].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    for (const p of takers) {
      if (ball.noTakeT > 0 && ball.noTake.includes(p)) continue;
      if (sp > 260 && ball.lastKickTeam !== null && p.team !== ball.lastKickTeam) continue;
      // A keeper never catches a rocket: fast balls are parried by the save
      // above, or they go in. Only a slow ball is caught clean.
      if (p.role === 'GK' && Math.hypot(ball.vx, ball.vy) > 260) continue;
      if (canTakeBall(p, ball)) {
        ball.owner = p;
        ball.trail = [];
        break;
      }
    }
  }

  // Possession: whoever holds the ball owns the clock.
  if (ball.owner) state.stats.possession[ball.owner.team] += dt;

  switchControl(state);
}

/** Clock text: 02:00 counts down to 00:00. */
export function clockText(state) {
  const t = Math.max(0, Math.ceil(state.clock));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Live match stats line for the scoreboard and the full-time banner. */
export function statsText(state) {
  const s = state.stats;
  const shots = `SHOTS ${s.shots[0]} – ${s.shots[1]}`;
  const total = s.possession[0] + s.possession[1];
  if (total < 1) return shots; // nothing held yet: possession has no meaning
  const p0 = Math.round((s.possession[0] / total) * 100);
  return `${shots}  ·  POSSESSION ${p0}% – ${100 - p0}%`;
}

// ---- Showcase states: deterministic setups for the screenshots. ----

function scatterForShot(state, spots) {
  // spots: [[team, slot, fx, fy], ...] in pitch fractions.
  for (const [team, slot, fx, fy] of spots) {
    const p = state.players.find((q) => q.team === team && q.slot === slot);
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + fy * PITCH.h;
    p.mx = 0;
    p.my = 0;
    p.speed = 0;
    p.stamina = 60 + slot * 8;
  }
}

export function setupShot(state, shot, crowd) {
  state.demo = true;
  state.started = true;
  const c = pitchCenter();
  if (shot === 'kickoff') {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    placeFormation(state, 0);
    state.phase = PHASES.KICKOFF;
    state.phaseT = KICKOFF_SECONDS;
    state.message = 'KICK OFF — HARBOR BLUES';
    state.messageT = 999;
    setExcitement(crowd, 0.25);
  } else if (shot === 'play') {
    state.score = [1, 0];
    state.clock = 72; // 01:12 left
    // An attack in full flow: the Blues' No. 8 drives at the Ember goal with
    // a pass fizzing ahead to the No. 10, a Red chasing back. Tightened
    // toward the goal so the ball, the pass and the keeper all read in one
    // glance at thumbnail size.
    scatterForShot(state, [
      [0, 0, 0.05, 0.5],
      [0, 1, 0.3, 0.25],
      [0, 2, 0.45, 0.7],
      [0, 3, 0.62, 0.42],
      [0, 4, 0.84, 0.5],
      [1, 0, 0.95, 0.5],
      [1, 1, 0.74, 0.3],
      [1, 2, 0.68, 0.68],
      [1, 3, 0.56, 0.54],
      [1, 4, 0.38, 0.5],
    ]);
    const carrier = state.players.find((p) => p.team === 0 && p.slot === 3);
    carrier.mx = 1;
    carrier.my = 0.1;
    carrier.speed = SPEED.sprint;
    const target = state.players.find((p) => p.team === 0 && p.slot === 4);
    target.mx = 1;
    target.my = 0;
    target.speed = SPEED.sprint;
    // Ball fizzing ahead of the carrier toward the No. 10, with a long trail.
    state.ball = makeBall(carrier.x + 120, carrier.y - 6);
    state.ball.vx = 560;
    state.ball.vy = -40;
    state.ball.trail = [
      { x: carrier.x - 40, y: carrier.y + 8 },
      { x: carrier.x, y: carrier.y + 4 },
      { x: carrier.x + 40, y: carrier.y },
      { x: carrier.x + 70, y: carrier.y - 3 },
      { x: carrier.x + 96, y: carrier.y - 5 },
      { x: carrier.x + 110, y: carrier.y - 6 },
    ];
    state.controlled = carrier;
    carrier.stamina = 64;
    state.phase = PHASES.PLAY;
    state.message = '';
    // Staged stats so the scoreboard's stats row reads in this screenshot,
    // and a half-charged shot so the SHOT POWER meter shows too.
    state.stats = { shots: [3, 1], possession: [48, 32] };
    state.shotPower = 0.55;
    setExcitement(crowd, 0.45);
  } else if (shot === 'goal') {
    state.score = [2, 1];
    state.clock = 13; // 00:13 left, a late winner
    scatterForShot(state, [
      [0, 0, 0.06, 0.5],
      [0, 1, 0.28, 0.3],
      [0, 2, 0.5, 0.72],
      [0, 3, 0.72, 0.4],
      [0, 4, 0.9, 0.52],
      [1, 0, 0.96, 0.58],
      [1, 1, 0.78, 0.28],
      [1, 2, 0.62, 0.6],
      [1, 3, 0.55, 0.42],
      [1, 4, 0.4, 0.5],
    ]);
    const scorer = state.players.find((p) => p.team === 0 && p.slot === 4);
    // Ball bulging the net just past the goal line, inside the striped frame.
    // Deep in the net (net is 56px deep now) so it reads as a goal, not a
    // ball sitting on the line.
    state.ball = makeBall(PITCH.x + PITCH.w + 34, c.y + 6);
    state.ball.trail = [
      { x: PITCH.x + PITCH.w - 260, y: c.y - 40 },
      { x: PITCH.x + PITCH.w - 180, y: c.y - 22 },
      { x: PITCH.x + PITCH.w - 100, y: c.y - 8 },
      { x: PITCH.x + PITCH.w - 40, y: c.y + 2 },
    ];
    state.scorer = scorer;
    state.controlled = scorer;
    state.nextKickoff = 1; // the Reds kick off — and the Blues celebrate
    state.phase = PHASES.GOAL;
    state.phaseT = GOAL_CELEBRATION_SECONDS;
    state.message = 'GOAL! HARBOR BLUES — 2 : 1';
    state.messageT = 999;
    state.stats = { shots: [5, 3], possession: [58, 42] };
    setExcitement(crowd, 1);
    launchConfetti(crowd);
  } else if (shot === 'fulltime') {
    state.score = [2, 1];
    state.clock = 0;
    scatterForShot(state, [
      [0, 0, 0.05, 0.5],
      [0, 1, 0.32, 0.28],
      [0, 2, 0.48, 0.66],
      [0, 3, 0.58, 0.38],
      [0, 4, 0.7, 0.55],
      [1, 0, 0.95, 0.5],
      [1, 1, 0.74, 0.3],
      [1, 2, 0.6, 0.68],
      [1, 3, 0.52, 0.44],
      [1, 4, 0.4, 0.52],
    ]);
    // Ball parked low-left of centre, clear of the FULL TIME banner.
    state.ball = makeBall(c.x - 300, c.y + 150);
    state.controlled = state.players.find((p) => p.team === 0 && p.slot === 4);
    state.phase = PHASES.FULLTIME;
    state.message = fullTimeText(state);
    state.messageT = 999;
    state.stats = { shots: [7, 4], possession: [70, 50] };
    setExcitement(crowd, 0.8);
  }
}
