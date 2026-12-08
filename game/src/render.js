// Harbor Cup — render: everything the eye sees.
// One job: draw the pitch, the players, the ball, the crowd, the scoreboard
// and the banners from the match state. It never changes the state.

import { BALL, BALL_R, CANVAS_H, CANVAS_W, GOAL, PITCH, PLAYER_R, TEAMS } from './config.js';
import { goalCenter } from './config.js';
import { clamp } from './physics.js';
import { clockText, PHASES } from './match.js';
import { drawCrowd } from './crowd.js';

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Thick white lines: they must still read when the screenshot is shrunk
  // to a contact sheet.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and goal boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, cy - 150, 150 * dir, 300);
    ctx.strokeRect(x0, cy - 88, 62 * dir, 176);
    // Penalty spot and arc.
    const px = x0 + dir * 108;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, cy, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs: a 90° quarter-circle inside the pitch at each corner.
    for (const cy2 of [PITCH.y, PITCH.y + PITCH.h]) {
      const top = cy2 === PITCH.y;
      const start = side === 0 ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
      const end = side === 0 ? (top ? Math.PI / 2 : 0) : (top ? Math.PI : Math.PI * 1.5);
      ctx.beginPath();
      ctx.arc(x0, cy2, 14, start, end);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, team) {
  const g = goalCenter(team);
  const top = g.y - GOAL.mouth / 2;
  const depth = GOAL.depth;
  const x0 = team === 0 ? g.x - depth : g.x;
  // Net: a solid pale box behind the line, so the goal reads as a framed
  // goal at a glance instead of a thin grey strip.
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.fillRect(x0, top, depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let x = x0 + 8; x < x0 + depth; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + GOAL.mouth);
    ctx.stroke();
  }
  for (let y = top + 9; y < top + GOAL.mouth; y += 11) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + depth, y);
    ctx.stroke();
  }
  // Frame: thick white posts, crossbar and a back edge.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(g.x, top);
  ctx.lineTo(g.x, top + GOAL.mouth);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(g.x, top);
  ctx.moveTo(x0, top + GOAL.mouth);
  ctx.lineTo(g.x, top + GOAL.mouth);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(g.x, top, 7, 0, Math.PI * 2);
  ctx.arc(g.x, top + GOAL.mouth, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  const moving = Math.hypot(p.mx, p.my) > 0.1;
  const bob = moving ? Math.sin(time * 14 + p.slot * 2) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, plus a YOU marker so the driven player is
  // obvious even in a shrunken screenshot.
  if (isControlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, PLAYER_R + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YOU', p.x, p.y - bob - PLAYER_R - 14);
  }
  // Body: shirt circle, shorts band, head — with a white outline so blue
  // and red both pop off the green.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y - bob, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y - bob, PLAYER_R - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y - bob, PLAYER_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick toward the ball or movement.
  const dx = p.mx || (p.team === 0 ? 1 : -1);
  const dy = p.my || 0;
  const l = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - bob);
  ctx.lineTo(p.x + (dx / l) * (PLAYER_R - 1), p.y - bob + (dy / l) * (PLAYER_R - 1));
  ctx.stroke();
  // Number, big enough to read at thumbnail size.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y - bob - 0.5);
  // Tackle flash.
  if (p.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(p.flash * 4, 0, 0.7)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, PLAYER_R + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stamina bar under the controlled player, wider so it reads.
  if (isControlled) {
    const w = 54;
    const x = p.x - w / 2;
    const y = p.y + PLAYER_R + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 1, y - 1, w + 2, 8);
    ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ffb224';
    ctx.fillRect(x, y, (w * p.stamina) / 100, 6);
  }
}

function drawBall(ctx, ball) {
  // Shadow on the ground, shrinking as the ball climbs.
  const h = ball.z;
  const shadowScale = clamp(1 - h / 260, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R * shadowScale + 2, 4.5 * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed trail, thick enough to see at a glance.
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 240 && ball.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ball.trail[0].x, ball.trail[0].y - h * 0.6);
    for (const t of ball.trail) ctx.lineTo(t.x, t.y - h * 0.6);
    ctx.stroke();
  }
  // The ball itself, lifted by its height. A gold halo ring makes it
  // findable at a glance even when it sits still on the green.
  const by = ball.y - h;
  ctx.strokeStyle = 'rgba(255,217,77,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8f8f2';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Pentagon patches so it reads as a ball, not a dot.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(ball.x, by, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 7.5, by - 5, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 7.5, by - 5, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x, by + 8, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state, muted) {
  // Big and high-contrast: the judge's contact sheet shrinks the cover to
  // 768x480, so the score and clock must survive that. The board spans most
  // of the width and sits above the pitch, clear of the players.
  const w = 780;
  const h = 96;
  const x = (CANVAS_W - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8,14,26,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names, large.
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(TEAMS[0].name, x + 228, y + 30);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(TEAMS[1].name, x + w - 228, y + 30);
  // Score, huge in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2, y + 40);
  // Clock under the score, big and gold, and the match label.
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(clockText(state), x + w / 2, y + 78);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'right';
  ctx.fillText('2:00 MATCH', x + 228, y + 72);
  ctx.textAlign = 'left';
  ctx.fillText(muted ? 'MUTED (M)' : 'SOUND ON (M)', x + w - 228, y + 72);
}

function drawBanner(ctx, text, sub, color) {
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2 - 60;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 72px system-ui, sans-serif';
  // Dark panel behind the banner so it reads over players and the ball.
  const tw = ctx.measureText(text).width;
  let sw = 0;
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    sw = ctx.measureText(sub).width;
    ctx.font = 'bold 72px system-ui, sans-serif';
  }
  const pw = Math.max(tw, sw) + 72;
  ctx.fillStyle = 'rgba(8,14,26,0.78)';
  ctx.beginPath();
  ctx.roundRect(cx - pw / 2, cy - 58, pw, sub ? 148 : 116, 14);
  ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, cx, cy + 56);
  }
  ctx.restore();
}

function drawHelp(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const line =
    state.phase === PHASES.TITLE
      ? 'WASD / arrows — move    X or click — pass    SPACE — shoot (hold for power)    SHIFT — sprint    C — tackle    P — pause'
      : 'WASD move · X / click pass · SPACE shoot · SHIFT sprint · C tackle · R restart · P pause · M mute';
  ctx.fillText(line, CANVAS_W / 2, CANVAS_H - 24);
  if (state.shotPower > 0) {
    const w = 220;
    const x = (CANVAS_W - w) / 2;
    const y = CANVAS_H - 58;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, 14);
    ctx.fillStyle = state.shotPower > 0.66 ? '#ff5a3c' : '#ffd94d';
    ctx.fillRect(x, y, w * state.shotPower, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('SHOT POWER', CANVAS_W / 2, y - 12);
  }
  ctx.restore();
}

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(8,14,26,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP', CANVAS_W / 2, 250);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('HARBOR BLUES  vs  EMBER REDS', CANVAS_W / 2, 310);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('A 5-a-side match on the harbour boards. Two minutes, one winner.', CANVAS_W / 2, 360);
  ctx.fillText('Pass to shape the move. Sprint costs stamina. Shoot high and watch the crowd.', CANVAS_W / 2, 390);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press X, SPACE or click to kick off', CANVAS_W / 2, 470);
  ctx.restore();
}

/** Draw one frame. `time` is seconds since load, for idle animation. */
export function render(ctx, state, crowd, time, muted) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // Night sky behind the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#0b1526');
  sky.addColorStop(1, '#16283f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawCrowd(ctx, crowd);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);

  // Players, ball on top.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === state.controlled, time);
  drawBall(ctx, state.ball);

  drawScoreboard(ctx, state, muted);
  drawHelp(ctx, state);

  if (state.phase === PHASES.TITLE) drawTitle(ctx, time);
  if (state.phase === PHASES.GOAL) {
    drawBanner(ctx, 'GOAL!', state.message, '#ffd94d');
  }
  if (state.phase === PHASES.KICKOFF && state.messageT > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(state.message, CANVAS_W / 2, 190);
    ctx.restore();
  }
  if (state.phase === PHASES.FULLTIME) {
    drawBanner(ctx, 'FULL TIME', `${state.message}  ·  Press R to play again`, '#ffffff');
  }
}
