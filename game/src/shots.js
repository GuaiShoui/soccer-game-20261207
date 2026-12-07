// Pocket Cup — staged scenes for the screenshots. Each shot builds a
// deterministic moment from the seeded match: title, mid-match, goal and
// full time. Nothing here runs the clock, so the frame is identical every
// time the same URL is opened.

import { GOAL_HALF, PITCH } from './config.js';
import { clamp, range } from './random.js';
import { goalCenterY } from './physics.js';
import { formationAnchor } from './ai.js';
import { startKickoff } from './world.js';

/** Scatter the players around their anchors so a scene reads as mid-play. */
function scatter(state, spread) {
  for (const p of state.players) {
    const a = formationAnchor(state, p);
    p.x = clamp(a.x + range(state.rng, -spread, spread), PITCH.x + 20, PITCH.x + PITCH.w - 20);
    p.y = clamp(a.y + range(state.rng, -spread, spread), PITCH.y + 20, PITCH.y + PITCH.h - 20);
    p.vx = range(state.rng, -40, 40);
    p.vy = range(state.rng, -40, 40);
    const sp = Math.hypot(p.vx, p.vy) || 1;
    p.dirX = p.vx / sp;
    p.dirY = p.vy / sp;
  }
}

function burstAt(state, x, y) {
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c', '#f4f6ff'];
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: x + range(state.rng, -160, 160),
      y: y + range(state.rng, -140, 40),
      vx: range(state.rng, -60, 60),
      vy: range(state.rng, -40, 40),
      rot: range(state.rng, 0, 6.28),
      vr: range(state.rng, -9, 9),
      c: colors[i % colors.length],
      size: range(state.rng, 5, 10),
      life: 2.5,
    });
  }
}

export function applyShot(state, shot, weather) {
  state.weather = weather;
  const rng = state.rng;
  if (shot === 'start') {
    state.phase = 'title';
    state.half = 1;
    state.clock = 0;
    state.score = { home: 0, away: 0 };
    state.momentum = 0;
    startKickoff(state, 0);
    return;
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.half = 1;
    state.clock = 41;
    state.score = { home: 1, away: 0 };
    state.momentum = 64;
    state.time = 12.5;
    scatter(state, 90);
    // Azure's number 9 carries the ball through midfield.
    const carrier = state.players[3];
    carrier.x = PITCH.x + PITCH.w / 2 - 40;
    carrier.y = goalCenterY() + 30;
    carrier.dirX = 1;
    carrier.dirY = 0;
    state.ball.owner = carrier;
    state.ball.x = carrier.x + 18;
    state.ball.y = carrier.y;
    state.ball.z = 0;
    state.controlledId = 3;
    return;
  }
  if (shot === 'goal') {
    state.phase = 'goal';
    state.half = 1;
    state.clock = 58;
    state.score = { home: 2, away: 1 };
    state.momentum = 100;
    state.thunderArmed = true;
    state.time = 0.6;
    state.goalTimer = 2.2;
    state.message = 'GOAL!';
    state.messageTimer = 2.2;
    state.crowdExcite = 1;
    state.lastScorer = 0;
    scatter(state, 70);
    // The scorer wheels away by the right goal; the keeper is beaten on the turf.
    const scorer = state.players[3];
    scorer.x = PITCH.x + PITCH.w - 120;
    scorer.y = goalCenterY() - 90;
    const keeper = state.players[5];
    keeper.x = PITCH.x + PITCH.w - 36;
    keeper.y = goalCenterY() + 52;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w + 12;
    state.ball.y = goalCenterY() + 8;
    state.ball.z = 12;
    state.ball.vx = 40;
    state.ball.vy = 0;
    state.ball.vz = 0;
    burstAt(state, PITCH.x + PITCH.w - 60, goalCenterY());
    return;
  }
  if (shot === 'end') {
    state.phase = 'fulltime';
    state.half = 2;
    state.clock = 75;
    state.score = { home: 3, away: 2 };
    state.momentum = 35;
    state.time = 3;
    state.crowdExcite = 0.7;
    state.stats = { shots: 14, passes: 31, tackles: 9, interceptions: 4, parries: 3, shotsByTeam: [9, 5] };
    scatter(state, 60);
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = goalCenterY();
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    return;
  }
  // Unknown shot: fall back to the title screen.
  state.phase = 'title';
  startKickoff(state, 0);
}
