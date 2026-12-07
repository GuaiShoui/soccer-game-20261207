// Pocket Cup — all drawing on one 2D canvas. Sky, stands and crowd, the
// striped pitch and its markings, the goals, the players, the ball, the
// scoreboard and every overlay: title, halftime tactics, goal, full time.
// Drawing is a pure function of state, so a staged scene renders the same
// frame every time.

import { CANVAS_H, CANVAS_W, GOAL_DEPTH, GOAL_HALF, HALF_SECONDS, PITCH, TACTICS, TEAMS, WEATHERS } from './config.js';
import { clamp } from './random.js';
import { goalCenterY } from './physics.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(state) {
  const t = Math.min(state.clock, HALF_SECONDS);
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function halfLabel(state) {
  return state.half === 1 ? '1ST HALF' : '2ND HALF';
}

function drawSkyAndStands(ctx, state) {
  const w = WEATHERS[state.weather];
  const sky = ctx.createLinearGradient(0, 0, 0, 96);
  sky.addColorStop(0, w.skyTop);
  sky.addColorStop(1, w.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 96);
  ctx.fillStyle = w.stand;
  ctx.fillRect(0, 8, CANVAS_W, 62);
  ctx.fillRect(0, 648, CANVAS_W, 72);
  // Floodlight glow at night and dusk.
  if (w.flood > 0) {
    for (const fx of [90, CANVAS_W - 90]) {
      const glow = ctx.createRadialGradient(fx, 26, 4, fx, 26, 150);
      glow.addColorStop(0, `rgba(255,244,200,${0.75 * w.flood})`);
      glow.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(fx - 160, 0, 320, 190);
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(fx, 26, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The crowd bounces when the excitement is up.
  for (let i = 0; i < state.crowd.length; i++) {
    const fan = state.crowd[i];
    const bounce = Math.abs(Math.sin(state.time * 9 + fan.ph)) * 7 * state.crowdExcite;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the pitch and the lower stand.
  ctx.fillStyle = w.board;
  ctx.fillRect(0, 630, CANVAS_W, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POCKET CUP  •  5-A-SIDE ARCADE SOCCER  •  MAKE.FUN', CANVAS_W / 2, 639);
}

function drawPitch(ctx, state) {
  const w = WEATHERS[state.weather];
  const stripes = 12;
  const sw = PITCH.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? w.pitchA : w.pitchB;
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  ctx.strokeStyle = w.line;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = w.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, goalCenterY() - 128, 150 * dir, 256);
    ctx.strokeRect(x0, goalCenterY() - 82, 68 * dir, 164);
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, goalCenterY(), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const cx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx, state) {
  const w = WEATHERS[state.weather];
  const cy = goalCenterY();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const out = side === 0 ? -GOAL_DEPTH : GOAL_DEPTH;
    // Net: a pale box behind the line with a loose mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + out), cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (out * i) / 4, cy - GOAL_HALF);
      ctx.lineTo(x0 + (out * i) / 4, cy + GOAL_HALF);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x0 + out), cy - GOAL_HALF + (GOAL_HALF * 2 * i) / 6);
      ctx.lineTo(Math.max(x0, x0 + out), cy - GOAL_HALF + (GOAL_HALF * 2 * i) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, cy - GOAL_HALF);
    ctx.lineTo(x0 + out, cy - GOAL_HALF);
    ctx.lineTo(x0 + out, cy + GOAL_HALF);
    ctx.lineTo(x0, cy + GOAL_HALF);
    ctx.stroke();
    ctx.fillStyle = w.line;
    ctx.beginPath();
    ctx.arc(x0, cy - GOAL_HALF, 5, 0, Math.PI * 2);
    ctx.arc(x0, cy + GOAL_HALF, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, state) {
  const controlled = state.players.find((p) => p.id === state.controlledId);
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player gets a white ring and a marker.
    if (p === controlled && state.phase === 'play') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30);
      ctx.lineTo(p.x - 6, p.y - 40);
      ctx.lineTo(p.x + 6, p.y - 40);
      ctx.closePath();
      ctx.fill();
    }
    // Kit.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.dirX * 13, p.y + p.dirY * 13);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Keeper gloves: a pale dot on each side of the keeper.
    if (p.role === 'GK') {
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(p.x - 13, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.arc(p.x + 13, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stamina bar under the controlled player.
    if (p === controlled && state.phase === 'play') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      rr(ctx, p.x - 20, p.y + 24, 40, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = p.stamina > 35 ? '#4ade80' : '#f87171';
      rr(ctx, p.x - 20, p.y + 24, 40 * clamp(p.stamina / 100, 0, 1), 5, 2.5);
      ctx.fill();
    }
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Shadow shrinks as the ball rises.
  const shScale = clamp(1 - ball.z / 220, 0.35, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 10 * shScale, 4 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // A fast ball leaves a streak behind it.
  if (speed > 620) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 34, ball.y - ball.z - (ball.vy / speed) * 34);
    ctx.lineTo(ball.x, ball.y - ball.z);
    ctx.stroke();
  }
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon dots so the ball reads at speed.
  ctx.fillStyle = '#1f2937';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + state.time * 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, by + Math.sin(a) * 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  const w = WEATHERS[state.weather];
  ctx.fillStyle = 'rgba(8,14,32,0.82)';
  rr(ctx, CANVAS_W / 2 - 300, 6, 600, 58, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home chip, score, away chip.
  ctx.fillStyle = TEAMS[0].kit;
  rr(ctx, CANVAS_W / 2 - 268, 20, 74, 30, 7);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].kit;
  rr(ctx, CANVAS_W / 2 + 194, 20, 74, 30, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('AZR', CANVAS_W / 2 - 231, 36);
  ctx.fillText('CRL', CANVAS_W / 2 + 231, 36);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.score.home}  –  ${state.score.away}`, CANVAS_W / 2, 36);
  // Clock and half.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText(state), CANVAS_W / 2 - 130, 36);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#c7d2fe';
  ctx.fillText(halfLabel(state), CANVAS_W / 2 + 130, 36);

  // Momentum bar: a pill low on the pitch, clear of the scoreboard.
  const mx = PITCH.x + 16;
  const my = PITCH.y + PITCH.h - 34;
  ctx.fillStyle = 'rgba(8,14,32,0.78)';
  rr(ctx, mx - 10, my - 12, 252, 26, 13);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, mx + 78, my - 5, 156, 10, 5);
  ctx.fill();
  const frac = state.momentum / 100;
  const grad = ctx.createLinearGradient(mx + 78, 0, mx + 234, 0);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(1, '#f97316');
  ctx.fillStyle = state.thunderArmed ? '#f97316' : grad;
  if (frac > 0) {
    rr(ctx, mx + 78, my - 5, 156 * frac, 10, 5);
    ctx.fill();
  }
  ctx.fillStyle = state.thunderArmed ? '#fdba74' : '#e5e7eb';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.thunderArmed ? '⚡ THUNDER READY' : 'MOMENTUM', mx, my + 4);
  // Weather and tactic: a pill at the opposite corner.
  const wx = PITCH.x + PITCH.w - 16;
  ctx.fillStyle = 'rgba(8,14,32,0.78)';
  rr(ctx, wx - 168, my - 12, 168, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${w.label}  •  ${TACTICS[state.tactic].label}  •  M mute`, wx - 10, my + 4);
  // Shot charge ring over the ball carrier.
  if (state.charging && state.ball.owner) {
    const o = state.ball.owner;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.shotCharge);
    ctx.stroke();
  }
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(5,10,24,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawTitle(ctx, state) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('POCKET CUP', CANVAS_W / 2, 190);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('5-A-SIDE ARCADE SOCCER  •  2 × 75 SECONDS', CANVAS_W / 2, 252);
  // Weather picker.
  const names = ['day', 'dusk', 'night'];
  const labels = ['1  Day', '2  Sunset', '3  Night'];
  for (let i = 0; i < 3; i++) {
    const x = CANVAS_W / 2 - 270 + i * 180;
    const sel = state.weather === names[i];
    ctx.fillStyle = sel ? '#facc15' : 'rgba(255,255,255,0.14)';
    rr(ctx, x, 300, 160, 54, 10);
    ctx.fill();
    ctx.fillStyle = sel ? '#1f2937' : '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(labels[i], x + 80, 328);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', CANVAS_W / 2, 408);
  ctx.fillStyle = '#d1d5db';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'Move  WASD / Arrows      Shoot  hold Space, release to strike      Pass  X      Chip  C',
    'Sprint  Shift (drains stamina)      Switch player  Q      Click the pitch to pass, click near the goal to shoot',
    'Passes, tackles and interceptions fill Momentum — a full meter arms the Thunder Shot.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 452 + i * 26));
}

function drawHalftime(ctx, state) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('HALF TIME', CANVAS_W / 2, 150);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`AZR ${state.score.home}  –  ${state.score.away} CRL`, CANVAS_W / 2, 210);
  ctx.fillStyle = '#d1d5db';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Pick your second-half tactic — it changes how both teams play:', CANVAS_W / 2, 258);
  const keys = ['attack', 'balanced', 'defend'];
  keys.forEach((key, i) => {
    const x = CANVAS_W / 2 - 330 + i * 230;
    const sel = state.tactic === key;
    ctx.fillStyle = sel ? '#facc15' : 'rgba(255,255,255,0.14)';
    rr(ctx, x, 300, 210, 110, 12);
    ctx.fill();
    ctx.fillStyle = sel ? '#1f2937' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${TACTICS[key].label}`, x + 105, 336);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#374151' : '#d1d5db';
    ctx.fillText(TACTICS[key].hint, x + 105, 368);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to start the second half', CANVAS_W / 2, 460);
}

function drawGoalBanner(ctx, state) {
  const progress = clamp(1 - state.goalTimer / 2.8, 0, 1);
  const pop = progress < 0.15 ? 0.7 + (progress / 0.15) * 0.5 : 1.2 - progress * 0.2;
  ctx.save();
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#facc15';
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  const scorer = state.lastScorer === 0 ? 'Azure' : 'Coral';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${scorer} find the net — ${state.score.home} : ${state.score.away}`, CANVAS_W / 2, 400);
}

function drawFulltime(ctx, state) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 210);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  const winner = state.score.home > state.score.away ? 'Azure win it!' : state.score.away > state.score.home ? 'Coral win it!' : 'Honours even — a draw!';
  ctx.fillText(`AZR ${state.score.home}  –  ${state.score.away} CRL`, CANVAS_W / 2, 290);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(winner, CANVAS_W / 2, 348);
  ctx.fillStyle = '#d1d5db';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    `Shots ${state.stats.shots}   •   Passes ${state.stats.passes}   •   Tackles ${state.stats.tackles}   •   Interceptions ${state.stats.interceptions}`,
    CANVAS_W / 2, 400,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R for a rematch', CANVAS_W / 2, 452);
}

/** Draw one frame of the game. */
export function draw(state, ctx) {
  ctx.save();
  if (state.shake > 0.2) {
    const s = state.shake;
    ctx.translate(Math.sin(state.time * 47) * s * 0.5, Math.cos(state.time * 53) * s * 0.5);
  }
  drawSkyAndStands(ctx, state);
  drawPitch(ctx, state);
  drawGoals(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  ctx.restore();

  drawHud(ctx, state);

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'halftime') drawHalftime(ctx, state);
  else if (state.phase === 'goal') drawGoalBanner(ctx, state);
  else if (state.phase === 'fulltime') drawFulltime(ctx, state);
  else if (state.message && state.messageTimer > 0 && state.phase === 'play') {
    ctx.fillStyle = 'rgba(8,14,32,0.7)';
    rr(ctx, CANVAS_W / 2 - 130, 92, 260, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, CANVAS_W / 2, 113);
  }

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${state.flash * 0.5})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}
