// Harbor Cup — AI: what every player who is not the controlled one does.
// One job: decide where each AI player runs and when it passes, shoots or tackles.
// The controlled player is team 0's outfield player nearest the ball; everyone
// else follows simple, readable rules: press the carrier, mark goalside, support
// the attack, and shoot when the goal is open.

import { BALL, FORMATION, GOAL, PITCH, SPEED, STAMINA } from './config.js';
import { attackGoal, goalCenter } from './config.js';
import { clamp, dist, norm } from './physics.js';

function formationSpot(p, state) {
  // A player's home spot, flipped for the away team, nudged toward the ball.
  const f = FORMATION[p.slot];
  const left = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = p.team === 0 ? 1 : -1;
  const hx = left + dir * f.fx * PITCH.w;
  const hy = PITCH.y + f.fy * PITCH.h;
  const ball = state.ball;
  const pull = p.role === 'GK' ? 0.1 : 0.3;
  return {
    x: hx + (ball.x - hx) * pull * 0.55,
    y: hy + (ball.y - hy) * pull * 0.55,
  };
}

function moveToward(p, tx, ty, speed) {
  const d = norm(tx - p.x, ty - p.y);
  p.mx = d.x;
  p.my = d.y;
  p.speed = speed;
}

function stop(p) {
  p.mx = 0;
  p.my = 0;
  p.speed = 0;
}

function nearestToBall(players, team, ball) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return { player: best, dist: bd };
}

function openTeammate(p, players, ball) {
  // The teammate with the clearest lane forward: farthest from any opponent.
  let best = null;
  let bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== p.team || q === p) continue;
    let nearestOpp = Infinity;
    for (const o of players) {
      if (o.team === p.team) continue;
      nearestOpp = Math.min(nearestOpp, dist(q.x, q.y, o.x, o.y));
    }
    const forward = (q.x - p.x) * (p.team === 0 ? 1 : -1);
    const score = nearestOpp + forward * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

/**
 * Decide one AI player's movement and actions for this frame.
 * `act` is filled with at most one action: {type:'pass',to} | {type:'shoot'} |
 * {type:'tackle'} — the match module executes it, so AI never touches the ball.
 */
export function decideAI(p, state, dt) {
  const ball = state.ball;
  const goal = attackGoal(p.team);
  const ownGoal = goalCenter(p.team);
  const carrier = ball.owner;
  const myTeamHasBall = carrier && carrier.team === p.team;
  const oppHasBall = carrier && carrier.team !== p.team;
  const act = { type: null };

  if (p.role === 'GK') {
    // A keeper who catches the ball distributes at once to the nearest
    // outfield teammate: holding it would stall the game.
    if (carrier === p) {
      let best = null;
      let bd = Infinity;
      for (const q of state.players) {
        if (q.team !== p.team || q.role === 'GK') continue;
        const d = dist(q.x, q.y, p.x, p.y);
        if (d < bd) {
          bd = d;
          best = q;
        }
      }
      if (best) {
        act.type = 'pass';
        act.to = best;
        return act;
      }
    }
    // Stay on the goal line, shuffle with the ball, rush a close shot that is
    // actually travelling toward this goal. The rush holds the line and
    // shuffles to the ball's projected crossing point — a keeper who charged
    // straight at the ball would meet every shot head-on and save them all.
    const gx = ownGoal.x + (p.team === 0 ? 26 : -26);
    const gy = ownGoal.y + clamp(ball.y - ownGoal.y, -70, 70) * 0.45;
    const towardsMe = p.team === 0 ? ball.vx < -50 : ball.vx > 50;
    const shotComing =
      !carrier && towardsMe && dist(ball.x, ball.y, ownGoal.x, ownGoal.y) < 320 && Math.abs(ball.vx) > 200;
    if (shotComing) moveToward(p, gx, gy, SPEED.gk * 1.25);
    else if (dist(p.x, p.y, gx, gy) > 8) moveToward(p, gx, gy, SPEED.gk);
    else stop(p);
    return act;
  }

  if (carrier === p) {
    // I have the ball: dribble at the goal, pass if a teammate is wide open
    // or a defender is on top of me, shoot when I am close and central.
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const central = Math.abs(p.y - goal.y) < 140;
    const nearestOpp = nearestToBall(state.players, 1 - p.team, ball);
    const pressed = nearestOpp.player && nearestOpp.dist < 55;
    if (dGoal < 260 && central && Math.random() < dt * 0.9) {
      act.type = 'shoot';
      act.power = 0.55 + Math.random() * 0.45;
      return act;
    }
    const mate = openTeammate(p, state.players, ball);
    // Under pressure the ball moves on fast, before the tackle lands.
    if (mate && (pressed ? Math.random() < dt * 6 : Math.random() < dt * 0.8)) {
      act.type = 'pass';
      act.to = mate;
      return act;
    }
    // In space, run at the goal; under pressure, dribble and shield.
    const pace = nearestOpp.player && nearestOpp.dist > 90 ? SPEED.sprint : SPEED.dribble;
    moveToward(p, goal.x, goal.y + (Math.random() - 0.5) * 40, pace);
    return act;
  }

  if (myTeamHasBall) {
    // Support: push into space ahead of the carrier, stay onside of the ball.
    const spot = formationSpot(p, state);
    const ahead = carrier.x + (p.team === 0 ? 130 : -130);
    const tx = clamp(spot.x * 0.6 + ahead * 0.4, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const ty = clamp(spot.y, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    if (dist(p.x, p.y, tx, ty) > 14) moveToward(p, tx, ty, SPEED.jog);
    else stop(p);
    return act;
  }

  if (oppHasBall) {
    // Press: the nearest outfield player chases the carrier, the rest go
    // goalside of their marks so a pass does not cut straight through.
    const chase = nearestToBall(state.players, p.team, ball);
    if (chase.player === p) {
      moveToward(p, carrier.x, carrier.y, SPEED.sprint * 0.92);
      if (dist(p.x, p.y, carrier.x, carrier.y) < 34 && p.tackleCd <= 0) {
        act.type = 'tackle';
        p.tackleCd = 1.1;
      }
    } else {
      const mark = formationSpot(p, state);
      const gx = (mark.x + ownGoal.x) / 2;
      const gy = (mark.y + ownGoal.y) / 2;
      if (dist(p.x, p.y, gx, gy) > 16) moveToward(p, gx, gy, SPEED.jog);
      else stop(p);
    }
    return act;
  }

  // Loose ball: the nearest player on each side chases it, the rest hold shape.
  const chase = nearestToBall(state.players, p.team, ball);
  if (chase.player === p) {
    moveToward(p, ball.x, ball.y, SPEED.sprint * 0.95);
  } else {
    const spot = formationSpot(p, state);
    if (dist(p.x, p.y, spot.x, spot.y) > 16) moveToward(p, spot.x, spot.y, SPEED.jog);
    else stop(p);
  }
  return act;
}

/** Stamina: sprinting drains, jogging restores. Returns true if sprinting is allowed. */
export function updateStamina(p, sprinting, dt) {
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
    return p.stamina > 0;
  }
  p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.recover * dt);
  return false;
}
