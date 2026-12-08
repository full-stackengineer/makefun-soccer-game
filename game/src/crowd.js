// Harbor Cup — crowd: the stands around the pitch and the confetti.
// One job: a crowd that watches the ball and reacts when it crosses the line.
// The crowd is dots, not people: cheap to draw, loud when it matters.

import { CANVAS_W, CANVAS_H, CROWD, PITCH } from './config.js';
import { mulberry32 } from './physics.js';

// Mostly the two teams' colours plus white and gold: the stands should read
// as a crowd, not rainbow confetti competing with the pitch.
const SHIRT_COLORS = ['#e8e4d8', '#2b6fd6', '#d63a2b', '#e8b93c', '#3fae6a'];
const CONFETTI_COLORS = ['#2b6fd6', '#d63a2b', '#e8b93c', '#ffffff', '#3fae6a'];

/** Build the crowd once: fixed seats, fixed shirt colours, a random phase each. */
export function makeCrowd() {
  const rng = mulberry32(20261208);
  const seats = [];
  const rows = CROWD.rows;
  // Top and bottom stands.
  for (let r = 0; r < rows; r++) {
    const yTop = PITCH.y - 34 - r * 22;
    const yBottom = PITCH.y + PITCH.h + 34 + r * 22;
    for (let x = PITCH.x - 40; x <= PITCH.x + PITCH.w + 40; x += CROWD.gap) {
      seats.push({ x: x + rng() * 6, y: yTop, c: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)], ph: rng() * Math.PI * 2 });
      seats.push({ x: x + rng() * 6, y: yBottom, c: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)], ph: rng() * Math.PI * 2 });
    }
  }
  // Left and right stands, sparser so the goals stay visible.
  for (let r = 0; r < rows; r++) {
    const xLeft = PITCH.x - 56 - r * 22;
    const xRight = PITCH.x + PITCH.w + 56 + r * 22;
    for (let y = PITCH.y + 60; y <= PITCH.y + PITCH.h - 60; y += CROWD.gap) {
      seats.push({ x: xLeft, y: y + rng() * 6, c: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)], ph: rng() * Math.PI * 2 });
      seats.push({ x: xRight, y: y + rng() * 6, c: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)], ph: rng() * Math.PI * 2 });
    }
  }
  return { seats, excitement: 0.15, confetti: [], time: 0 };
}

/** Excitement 0..1: rises on shots and goals, decays back to a murmur. */
export function setExcitement(crowd, v) {
  crowd.excitement = Math.max(0, Math.min(1, v));
}

export function bumpExcitement(crowd, v) {
  setExcitement(crowd, crowd.excitement + v);
}

export function updateCrowd(crowd, dt) {
  crowd.time += dt;
  crowd.excitement = Math.max(0.12, crowd.excitement - dt * 0.12);
  for (const c of crowd.confetti) {
    c.vy += 110 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.life > 0 && c.y < CANVAS_H + 20);
}

/** A goal rains confetti from the top of the screen. */
export function launchConfetti(crowd, n = 200) {
  const rng = mulberry32((Math.random() * 1e9) | 0);
  for (let i = 0; i < n; i++) {
    crowd.confetti.push({
      x: rng() * CANVAS_W,
      y: -10 - rng() * 200,
      vx: (rng() - 0.5) * 60,
      vy: 30 + rng() * 70,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 8,
      w: 9 + rng() * 9,
      h: 6 + rng() * 6,
      c: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
      life: 5 + rng() * 2,
    });
  }
}

/** Draw the stands, the crowd and the confetti. */
export function drawCrowd(ctx, crowd) {
  // Stand slabs, banded into tiers so the stands read as a stadium, not a
  // flat dark frame.
  const tier = (x, y, w, h, horizontal) => {
    ctx.fillStyle = '#233047';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1b2637';
    if (horizontal) {
      ctx.fillRect(x, y + h / 3, w, 2);
      ctx.fillRect(x, y + (2 * h) / 3, w, 2);
    } else {
      ctx.fillRect(x + w / 3, y, 2, h);
      ctx.fillRect(x + (2 * w) / 3, y, 2, h);
    }
  };
  tier(PITCH.x - 92, PITCH.y - 96, PITCH.w + 184, 78, true);
  tier(PITCH.x - 92, PITCH.y + PITCH.h + 18, PITCH.w + 184, 78, true);
  tier(PITCH.x - 96, PITCH.y - 18, 78, PITCH.h + 36, false);
  tier(PITCH.x + PITCH.w + 18, PITCH.y - 18, 78, PITCH.h + 36, false);

  const ex = crowd.excitement;
  const bounce = CROWD.baseBounce + (CROWD.cheerBounce - CROWD.baseBounce) * ex;
  for (const s of crowd.seats) {
    const bob = Math.abs(Math.sin(crowd.time * (3 + ex * 7) + s.ph)) * bounce * (0.5 + ex);
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(s.x, s.y - bob, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const c of crowd.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}
