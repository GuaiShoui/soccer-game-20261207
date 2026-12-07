// Pocket Cup — the match itself. Creates the state, steps it one frame at a
// time, and owns scoring, momentum, tackles, keeper parries and the clock.
// No DOM here: the browser loop and the Node harness both drive stepMatch.

import {
  BALL_R, CANVAS_H, CANVAS_W, GOAL_HALF, HALF_SECONDS, MOMENTUM_INTERCEPT,
  MOMENTUM_PASS, MOMENTUM_TACKLE, PITCH, PLAYER_R, TACTICS,
} from './config.js';
import { clamp, dist, makeRng, pick, range } from './random.js';
import {
  attackDir, defendedGoalX, drivePlayer, goalCenterY, goalTarget,
  separatePlayers, updateBall,
} from './physics.js';
import { decideAi, formationAnchor } from './ai.js';

// Formation spots as fractions from a team's own goal line.
const ROLES = [
  { role: 'GK', num: 1, fx: 0.05, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.24, fy: 0.72 },
  { role: 'MF', num: 4, fx: 0.45, fy: 0.3 },
  { role: 'FW', num: 7, fx: 0.66, fy: 0.62 },
  { role: 'FW', num: 9, fx: 0.62, fy: 0.22 },
];

const CONFETTI_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c', '#f4f6ff'];

export function sfx(state, name) {
  state.sfx.push(name);
}

export function createMatch(seed, opts = {}) {
  const rng = makeRng(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const r = ROLES[i];
      players.push({
        id: team * 5 + i, team, role: r.role, num: r.num,
        x: 0, y: 0, vx: 0, vy: 0,
        dirX: team === 0 ? 1 : -1, dirY: 0,
        stamina: 100, fx: r.fx, fy: r.fy,
        pressure: 0, distributeTimer: 0, aiCooldown: 0, sprinting: false,
      });
    }
  }
  const state = {
    seed, rng, weather: opts.weather ?? 'day',
    phase: 'title', half: 1, clock: 0,
    score: { home: 0, away: 0 },
    tactic: 'balanced', awayTactic: 'balanced',
    momentum: 0, thunderArmed: false,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    players, controlledId: 3,
    time: 0, shake: 0, flash: 0, crowdExcite: 0.12,
    goalTimer: 0, halftimeTimer: 0, message: '', messageTimer: 0,
    shotCharge: 0, charging: false, passFlight: null,
    autoPlay: opts.autoPlay ?? false,
    stats: { shots: 0, passes: 0, tackles: 0, interceptions: 0, parries: 0, shotsByTeam: [0, 0] },
    lastScorer: null, sfx: [], confetti: [], crowd: [],
  };
  for (let i = 0; i < 320; i++) {
    state.crowd.push({
      x: range(rng, 8, CANVAS_W - 8),
      y: rng() < 0.5 ? range(rng, 14, 62) : range(rng, 652, 706),
      c: pick(rng, ['#f4f6ff', '#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c']),
      ph: range(rng, 0, 6.28),
    });
  }
  startKickoff(state, 0);
  return state;
}

/** Put both teams on their spots and give the kickoff team the ball. */
export function startKickoff(state, team) {
  for (const p of state.players) {
    const a = formationAnchor(state, p);
    p.x = a.x;
    p.y = a.y;
    p.vx = 0;
    p.vy = 0;
    p.dirX = attackDir(p.team, state.half);
    p.dirY = 0;
    p.pressure = 0;
  }
  const kicker = state.players[team * 5 + 3];
  const ball = state.ball;
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = goalCenterY();
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = kicker;
  ball.lastTouch = team;
  state.passFlight = null;
  state.charging = false;
  state.shotCharge = 0;
  state.controlledId = 3;
}

export function setTactic(state, key) {
  if (!TACTICS[key]) return;
  state.tactic = key;
  state.awayTactic = key === 'attack' ? 'defend' : key === 'defend' ? 'attack' : 'balanced';
  sfx(state, 'click');
}

export function startSecondHalf(state) {
  state.half = 2;
  state.clock = 0;
  startKickoff(state, 1);
  state.phase = 'play';
  state.message = 'SECOND HALF';
  state.messageTimer = 2.2;
  sfx(state, 'whistle');
}

function burstConfetti(state, x, y) {
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: x + range(state.rng, -30, 30),
      y: y + range(state.rng, -20, 20),
      vx: range(state.rng, -160, 160),
      vy: range(state.rng, -320, -60),
      rot: range(state.rng, 0, 6.28),
      vr: range(state.rng, -9, 9),
      c: pick(state.rng, CONFETTI_COLORS),
      size: range(state.rng, 5, 10),
      life: range(state.rng, 1.6, 2.6),
    });
  }
}

function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.vy += 300 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < CANVAS_H + 20);
}

function addMomentum(state, amount) {
  if (state.thunderArmed) return;
  state.momentum = Math.min(100, state.momentum + amount);
  state.thunderArmed = state.momentum >= 100;
}

/** Hand the ball to a player, settling pass and interception bonuses. */
function gainPossession(state, p) {
  const ball = state.ball;
  const flight = state.passFlight;
  if (flight) {
    if (p.team === flight.team) {
      if (p.id === flight.targetId && p.team === 0) addMomentum(state, MOMENTUM_PASS);
    } else if (p.team === 0) {
      addMomentum(state, MOMENTUM_INTERCEPT);
      state.stats.interceptions++;
    }
    state.passFlight = null;
  }
  ball.owner = p;
  ball.lastTouch = p.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  if (p.team === 0) state.controlledId = p.id;
  else {
    // The human loses the ball: hand them the nearest home outfielder.
    let best = null;
    let bestD = 1e9;
    for (const q of state.players) {
      if (q.team !== 0 || q.role === 'GK') continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    if (best) state.controlledId = best.id;
  }
}

function cycleControlled(state) {
  const home = state.players
    .filter((p) => p.team === 0 && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  if (home.length === 0) return;
  const idx = home.findIndex((p) => p.id === state.controlledId);
  state.controlledId = home[(idx + 1) % home.length].id;
  sfx(state, 'click');
}

export function doShoot(state, p, power, aim) {
  const ball = state.ball;
  if (ball.owner !== p) return false;
  const target = goalTarget(p.team, state.half);
  const rng = state.rng;
  const aimY = aim?.y ?? target.y + (rng() - 0.5) * GOAL_HALF * 1.5;
  const aimX = aim?.x ?? target.x;
  const dx = aimX - p.x;
  const dy = aimY - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const thunder = state.thunderArmed && power >= 0.95 && p.team === 0;
  const speed = thunder ? 980 : 440 + power * 380;
  // A shot on the run bends across the keeper.
  const runSpeed = Math.hypot(p.vx, p.vy);
  const curve = clamp(runSpeed / 300, 0, 1) * (rng() - 0.5) * 260;
  const nx = -dy / d;
  const ny = dx / d;
  ball.owner = null;
  ball.vx = (dx / d) * speed + nx * curve;
  ball.vy = (dy / d) * speed + ny * curve;
  ball.vz = thunder ? 30 : 110 + power * 170;
  ball.lastTouch = p.team;
  state.passFlight = null;
  state.stats.shots++;
  state.stats.shotsByTeam[p.team]++;
  if (thunder) {
    state.momentum = 0;
    state.thunderArmed = false;
    state.shake = 15;
    state.flash = 0.45;
    sfx(state, 'thunder');
  } else {
    sfx(state, 'kick');
  }
  return true;
}

function passToPoint(state, p, tx, ty) {
  const ball = state.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 2.4, 280, 480);
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 55;
  ball.lastTouch = p.team;
  state.passFlight = null;
  state.stats.passes++;
  sfx(state, 'kick');
  return true;
}

export function doPass(state, p, tx, ty) {
  const ball = state.ball;
  if (ball.owner !== p) return false;
  let target = null;
  if (tx !== undefined && ty !== undefined) {
    let bestD = 1e9;
    for (const q of state.players) {
      if (q.team !== p.team || q === p) continue;
      const d = dist(tx, ty, q.x, q.y);
      if (d < bestD) {
        bestD = d;
        target = q;
      }
    }
    if (!target || bestD > 320) return passToPoint(state, p, tx, ty);
  } else {
    const dir = attackDir(p.team, state.half);
    let bestScore = -1e9;
    for (const q of state.players) {
      if (q.team !== p.team || q === p) continue;
      const ahead = (q.x - p.x) * dir;
      const d = dist(p.x, p.y, q.x, q.y);
      const score = ahead * 1.4 - d * 0.55 + (q.role === 'FW' ? 25 : 0);
      if (score > bestScore) {
        bestScore = score;
        target = q;
      }
    }
  }
  if (!target) return false;
  const lead = 0.28;
  const px = target.x + target.vx * lead;
  const py = target.y + target.vy * lead;
  const dx = px - ball.x;
  const dy = py - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 2.6, 300, 520);
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 55;
  ball.lastTouch = p.team;
  state.passFlight = { team: p.team, targetId: target.id };
  state.stats.passes++;
  sfx(state, 'kick');
  return true;
}

/** A lobbed chip: high over a rushing keeper, dropping toward the goal. */
export function doChip(state, p) {
  const ball = state.ball;
  if (ball.owner !== p) return false;
  const target = goalTarget(p.team, state.half);
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * 360;
  ball.vy = (dy / d) * 360;
  ball.vz = 430;
  ball.lastTouch = p.team;
  state.passFlight = null;
  state.stats.shots++;
  state.stats.shotsByTeam[p.team]++;
  sfx(state, 'kick');
  return true;
}

/** A keeper meets a fierce shot and palms it away to the corners. */
function parryBall(state, keeper) {
  const ball = state.ball;
  ball.vx = -ball.vx * 0.5 + (keeper.team === 0 ? 130 : -130);
  ball.vy = (state.rng() - 0.5) * 520;
  ball.vz = 200 + state.rng() * 140;
  ball.owner = null;
  state.passFlight = null;
  state.crowdExcite = Math.max(state.crowdExcite, 0.55);
  state.stats.parries++;
  sfx(state, 'parry');
}

/** Resolve a free ball: goals, keeper parries, then the nearest trap. */
function resolveBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.dirX * 18;
    ball.y = ball.owner.y + ball.owner.dirY * 18;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  const line = updateBall(ball, dt);
  if (line) {
    // The teams swap ends at half time: the scorer is whoever attacks the
    // line the ball crossed in this half.
    const dir = line === 'right' ? 1 : -1;
    const scoringTeam = attackDir(0, state.half) === dir ? 0 : 1;
    onGoal(state, scoringTeam);
    return;
  }
  for (const p of state.players) {
    if (p.role !== 'GK') continue;
    const speed = Math.hypot(ball.vx, ball.vy);
    const toward = (p.team === 0 && ball.vx < 0) || (p.team === 1 && ball.vx > 0);
    if (speed > 380 && toward && dist(ball.x, ball.y, p.x, p.y) < 46 && ball.z < 90) {
      parryBall(state, p);
      return;
    }
  }
  let best = null;
  let bestD = 1e9;
  for (const p of state.players) {
    const d = dist(ball.x, ball.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (best && bestD < PLAYER_R + BALL_R + 5 && ball.z < 34 && (speed < 620 || best.role === 'GK')) {
    gainPossession(state, best);
  }
}

function onGoal(state, scoringTeam) {
  if (scoringTeam === 0) state.score.home++;
  else state.score.away++;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = 2.8;
  state.message = 'GOAL!';
  state.messageTimer = 2.8;
  state.crowdExcite = 1;
  const gx = scoringTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(state, gx, goalCenterY());
  sfx(state, 'goal');
}

/** Shoulder challenges: stand on the carrier long enough and the ball is yours. */
function resolveTackles(state, dt) {
  const ball = state.ball;
  if (!ball.owner) return;
  const carrier = ball.owner;
  let nearest = null;
  let nearestD = 1e9;
  for (const p of state.players) {
    if (p.team === carrier.team) continue;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  // Shoulder challenges need to reach past the pack's separation distance.
  if (nearest && nearestD < 34) {
    carrier.pressure += dt;
    if (carrier.pressure > 0.35 && state.rng() < dt * 2.4) {
      carrier.pressure = 0;
      if (nearest.team === 0) {
        addMomentum(state, MOMENTUM_TACKLE);
        state.stats.tackles++;
      }
      gainPossession(state, nearest);
      sfx(state, 'thud');
    }
  } else {
    carrier.pressure = Math.max(0, carrier.pressure - dt * 2);
  }
}

/**
 * One frame of the match. `input` carries the human's intents for this frame;
 * the harness passes an empty one and lets both teams play themselves.
 */
export function stepMatch(state, input, dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 26);
  state.flash = Math.max(0, state.flash - dt * 1.4);
  state.crowdExcite = Math.max(0.12, state.crowdExcite - dt * 0.25);
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }
  updateConfetti(state, dt);

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    // The ball settles in the net while the crowd celebrates.
    const ball = state.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.max(0, 1 - 2 * dt);
    ball.vy *= Math.max(0, 1 - 2 * dt);
    if (state.goalTimer <= 0) {
      startKickoff(state, state.lastScorer === 0 ? 1 : 0);
      state.phase = 'play';
    }
    return;
  }

  if (state.phase === 'halftime') {
    state.halftimeTimer += dt;
    if (input.tactic) setTactic(state, input.tactic);
    if (state.autoPlay && state.halftimeTimer > 1.2) {
      setTactic(state, 'balanced');
      startSecondHalf(state);
    } else if (input.confirm) {
      startSecondHalf(state);
    }
    return;
  }

  if (state.phase !== 'play') return;

  state.clock += dt;
  state.momentum = Math.max(0, state.momentum - dt * 1.5);
  state.thunderArmed = state.momentum >= 100;

  const controlled = state.players.find((p) => p.id === state.controlledId);
  const ball = state.ball;

  if (input.switchPressed) cycleControlled(state);

  // Hold Space to charge a shot; release to let it fly.
  if (ball.owner === controlled) {
    if (input.chargeHeld) {
      state.charging = true;
      state.shotCharge = Math.min(1, state.shotCharge + dt / 0.9);
    } else if (state.charging) {
      doShoot(state, controlled, state.shotCharge);
      state.charging = false;
      state.shotCharge = 0;
    } else {
      state.shotCharge = 0;
    }
  } else {
    state.charging = false;
    state.shotCharge = 0;
  }

  for (const p of state.players) {
    const isControlled = p === controlled && !state.autoPlay;
    let intent;
    if (isControlled) {
      intent = { mx: input.mx ?? 0, my: input.my ?? 0, shoot: false, pass: false, chip: false };
      const wantSprint = !!input.sprint && p.stamina > 1 && Math.hypot(intent.mx, intent.my) > 0.1;
      p.sprinting = wantSprint;
      if (wantSprint) p.stamina = Math.max(0, p.stamina - 32 * dt);
      else p.stamina = Math.min(100, p.stamina + 13 * dt);
    } else {
      intent = decideAi(state, p, dt);
      p.sprinting = false;
      p.stamina = Math.min(100, p.stamina + 10 * dt);
    }
    let speed = p.role === 'GK' ? 275 : 252;
    if (ball.owner === p) speed *= 0.88;
    if (p.sprinting) speed *= 1.32;
    drivePlayer(p, intent.mx, intent.my, speed, dt);

    if (ball.owner === p) {
      if (intent.shoot) doShoot(state, p, intent.shootPower);
      else if (intent.pass) doPass(state, p);
      else if (intent.chip) doChip(state, p);
    }
  }

  // The human's one-frame actions.
  if (controlled && ball.owner === controlled) {
    if (input.passPressed) doPass(state, controlled);
    else if (input.chipPressed) doChip(state, controlled);
    else if (input.mouseClick) {
      const click = input.mouseClick;
      const target = goalTarget(0, state.half);
      if (dist(click.x, click.y, target.x, target.y) < 200) {
        doShoot(state, controlled, 0.8, { x: click.x, y: click.y });
      } else {
        doPass(state, controlled, click.x, click.y);
      }
    }
  } else if (input.mouseClick && ball.owner && ball.owner.team === 0) {
    // Clicking while a teammate has it: pass toward the spot.
    doPass(state, ball.owner, input.mouseClick.x, input.mouseClick.y);
  }

  separatePlayers(state.players);
  resolveTackles(state, dt);
  resolveBall(state, dt);

  if (state.clock >= HALF_SECONDS) {
    if (state.half === 1) {
      state.phase = 'halftime';
      state.halftimeTimer = 0;
      state.message = 'HALF TIME';
      state.messageTimer = 3;
      sfx(state, 'whistle');
    } else {
      state.phase = 'fulltime';
      state.message = 'FULL TIME';
      state.crowdExcite = 0.8;
      sfx(state, 'whistle');
    }
  }
}
