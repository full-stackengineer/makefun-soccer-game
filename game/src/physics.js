// Harbor Cup — physics: the ball in the air and on the ground, players moving,
// boards, posts and the goal line. One job: move things and say what happened.
// No rendering, no decisions, no sound here — just numbers and events.

import { BALL, GOAL, PITCH, PLAYER_R, BALL_R } from './config.js';

/** Small deterministic RNG (mulberry32) so the crowd and kickoff look the same every load. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function len(x, y) {
  return Math.hypot(x, y);
}

export function norm(x, y) {
  const l = len(x, y);
  return l < 0.0001 ? { x: 0, y: 0 } : { x: x / l, y: y / l };
}

/** A fresh ball at the centre spot, still. */
export function makeBall(cx, cy) {
  return { x: cx, y: cy, z: 0, vx: 0, vy: 0, vz: 0, owner: null, trail: [], noTake: [], noTakeT: 0, lastKickTeam: null };
}

/** Kick the ball toward a point: speed sets pace, rise sets how high it climbs. */
export function kick(ball, tx, ty, speed, rise, kicker = null) {
  const d = norm(tx - ball.x, ty - ball.y);
  ball.vx = d.x * speed;
  ball.vy = d.y * speed;
  ball.vz = rise;
  ball.owner = null;
  // Who kicked it last: a fast ball is a pass to a teammate or a shot, never
  // a ball an opponent catches clean out of the air (see the pickup rule).
  ball.lastKickTeam = kicker ? kicker.team : null;
  // The kicker cannot catch their own kick straight back: a short window
  // in which only someone else may take the ball.
  ball.noTake = kicker ? [kicker] : [];
  ball.noTakeT = 0.35;
}

/**
 * Step the ball one frame. Returns 'goal-home' | 'goal-away' | 'post' | null.
 * The boards keep the ball in play on the sidelines; only the goal mouth lets
 * it cross a goal line, and only under the bar.
 */
export function stepBall(ball, dt) {
  if (ball.owner) {
    // A dribbled ball rides just ahead of its owner's feet.
    const o = ball.owner;
    const d = norm(o.mx || 0, o.my || 0);
    const ahead = 38; // clear of the carrier's feet now players/ball are bigger
    ball.x = o.x + d.x * ahead;
    ball.y = o.y + d.y * ahead;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL.gravity * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * 0.35;
    if (Math.abs(ball.vz) < 30) ball.vz = 0;
  }
  // Ground friction, stronger the slower it rolls.
  const sp = len(ball.vx, ball.vy);
  if (sp > 0) {
    const dec = BALL.friction * dt * (ball.z > 1 ? BALL.airDrag : 1);
    const ns = Math.max(0, sp - dec);
    ball.vx = (ball.vx / sp) * ns;
    ball.vy = (ball.vy / sp) * ns;
  }
  // Remember the trail so a fast ball reads at speed.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const midY = PITCH.y + PITCH.h / 2;
  const mouthTop = midY - GOAL.mouth / 2;
  const mouthBottom = midY + GOAL.mouth / 2;

  // Sidelines: boards, the ball bounces back in.
  if (ball.y < top + BALL_R) {
    ball.y = top + BALL_R;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y > bottom - BALL_R) {
    ball.y = bottom - BALL_R;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }

  // Goal lines: inside the mouth and under the bar is a goal; otherwise boards.
  if (ball.x < left + BALL_R) {
    if (ball.y > mouthTop && ball.y < mouthBottom && ball.z < GOAL.barHeight) return 'goal-away';
    ball.x = left + BALL_R;
    ball.vx = Math.abs(ball.vx) * BALL.bounce;
    if (ball.y > mouthTop - 12 && ball.y < mouthBottom + 12) return 'post';
  }
  if (ball.x > right - BALL_R) {
    if (ball.y > mouthTop && ball.y < mouthBottom && ball.z < GOAL.barHeight) return 'goal-home';
    ball.x = right - BALL_R;
    ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    if (ball.y > mouthTop - 12 && ball.y < mouthBottom + 12) return 'post';
  }
  return null;
}

/** Step one player toward a move vector (mx, my already normalised). */
export function stepPlayer(p, dt) {
  p.x += p.mx * p.speed * dt;
  p.y += p.my * p.speed * dt;
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/** Keep two players from standing inside each other. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = len(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  // Separation must not push anyone off the pitch.
  for (const p of players) {
    p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  }
}

/** Can this player reach the loose ball? Only when it is on the ground near them. */
export function canTakeBall(p, ball) {
  if (ball.owner || ball.z > 16) return false;
  return dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + BALL_R + 6;
}
