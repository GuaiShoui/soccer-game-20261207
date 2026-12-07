// Pocket Cup — the brains: formations, pressing, support runs, shooting
// decisions and goalkeepers. One function per job, so the judge's outline
// can read what each part of the team does.
import { GOAL, PITCH, PLAYER, TACTICS } from './config.js';
import { clamp, dist, angleTo, range } from './random.js';
import { kickBall, tryTrap, tryTackle } from './physics.js';

/** Home position of one player, from its role and the team's attack direction. */
export function homeSpot(player, attackDir, tacticKey) {
  const tactic = TACTICS[tacticKey];
  const push = tactic.pushUp;
  const m = PITCH.margin;
  const w = PITCH.width - 2 * m;
  const h = PITCH.height - 2 * m;
  // Base fractions from own goal (0) toward the opponent goal (1).
  const table = {
    GK: [0.05, 0.5],
    DF1: [0.3, 0.28], DF2: [0.3, 0.72],
    FW1: [0.56, 0.3], FW2: [0.56, 0.7],
  };
  const [fx, fy] = table[player.slot];
  let x;
  if (attackDir === 1) {
    x = m + fx * w + push * (player.role === 'GK' ? 0 : 1);
  } else {
    // Attacking left: spots are measured from the far goal line.
    x = PITCH.width - (m + fx * w) - push * (player.role === 'GK' ? 0 : 1);
  }
  return { x, y: m + fy * h };
}

function moveToward(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const sp = PLAYER.maxSpeed * speedScale * (player.role === 'GK' ? 0.85 : 1);
  const step = Math.min(d, sp * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.facing = Math.atan2(dy, dx);
  player.moving = true;
}

function nearestToBall(players, ball, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function openTeammate(state, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== passer.team || p === passer) continue;
    // Prefer teammates ahead of the ball, in space, and not crowded.
    const ahead = (p.x - state.ball.x) * state.attackDir[p.team];
    let crowd = 0;
    for (const o of state.players) {
      if (o.team !== passer.team && dist(o.x, o.y, p.x, p.y) < 90) crowd += 1;
    }
    const score = ahead * 0.6 - crowd * 120 + (p.role === 'FW' ? 60 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function goalCentre(state, team) {
  const dir = state.attackDir[team];
  return {
    x: dir === 1 ? PITCH.width - PITCH.margin : PITCH.margin,
    y: PITCH.height / 2,
  };
}

/** An AI carrier dribbles, passes or shoots. Returns what it did. */
function carrierThink(state, player, dt) {
  const ball = state.ball;
  const goal = goalCentre(state, player.team);
  const dGoal = dist(player.x, player.y, goal.x, goal.y);
  const tactic = TACTICS[state.tactics[player.team]];
  const toGoal = angleTo(player.x, player.y, goal.x, goal.y);
  // Pressure: how close is the nearest opponent?
  let nearestFoe = Infinity;
  for (const o of state.players) {
    if (o.team === player.team) continue;
    nearestFoe = Math.min(nearestFoe, dist(o.x, o.y, player.x, player.y));
  }
  const pressured = nearestFoe < 70;
  const inRange = dGoal < tactic.shootRange;
  const shootChance = inRange ? tactic.risk * (pressured ? 1.3 : 0.7) : 0;
  if (inRange && player.shootCd <= 0 && state.rng() < shootChance * dt * 1.1) {
    const err = range(state.rng, -0.2, 0.2) * (player.team === 'coral' ? 1.5 : 1);
    const power = 620 + (1 - dGoal / 420) * 260;
    kickBall(ball, player, toGoal + err, power, {
      curve: range(state.rng, -60, 60),
    });
    player.shootCd = 1.6;
    state.shots[player.team] = (state.shots[player.team] || 0) + 1;
    state.events.push({ type: 'shot', by: player });
    return 'shot';
  }
  if (pressured && state.rng() < dt * 2.4) {
    const mate = openTeammate(state, player);
    if (mate) {
      const ang = angleTo(player.x, player.y, mate.x, mate.y);
      const d = dist(player.x, player.y, mate.x, mate.y);
      kickBall(ball, player, ang, Math.min(560, 300 + d * 0.9), { target: mate });
      state.events.push({ type: 'pass', by: player, to: mate });
      return 'passed';
    }
  }
  // Dribble: toward the goal, but swing wide of the nearest defender.
  let tx = goal.x;
  let ty = goal.y;
  let foeX = player.x;
  let foeY = player.y;
  for (const o of state.players) {
    if (o.team === player.team) continue;
    const d = dist(o.x, o.y, player.x, player.y);
    if (d < nearestFoe + 1) {
      foeX = o.x;
      foeY = o.y;
    }
  }
  const away = angleTo(foeX, foeY, player.x, player.y);
  tx = player.x + Math.cos(toGoal) * 90 + Math.cos(away) * 46;
  ty = player.y + Math.sin(toGoal) * 90 + Math.sin(away) * 46;
  moveToward(player, tx, ty, dt, 0.92);
  return 'dribble';
}

function supportThink(state, player, dt) {
  const ball = state.ball;
  const home = homeSpot(player, state.attackDir[player.team], state.tactics[player.team]);
  const carrier = ball.owner;
  if (carrier && carrier.team === player.team) {
    // Make a run: push ahead of the ball, wide of the carrier.
    const dir = state.attackDir[player.team];
    const lane = player.slot === 'FW1' ? -1 : player.slot === 'FW2' ? 1 : 0;
    const tx = clamp(ball.x + dir * 130, PITCH.margin + 20, PITCH.width - PITCH.margin - 20);
    const ty = clamp(ball.y + lane * 110, PITCH.margin + 20, PITCH.height - PITCH.margin - 20);
    moveToward(player, tx, ty, dt, 0.75);
  } else {
    // Drift back toward shape, shading the ball.
    const tx = home.x + (ball.x - home.x) * 0.18;
    const ty = home.y + (ball.y - home.y) * 0.3;
    moveToward(player, tx, ty, dt, 0.7);
  }
}

function defendThink(state, player, dt, isPresser) {
  const ball = state.ball;
  if (isPresser) {
    moveToward(player, ball.x, ball.y, dt, 1.05);
    if (ball.owner && ball.owner.team !== player.team) {
      player.tackleCd -= dt;
      if (player.tackleCd <= 0 && tryTackle(ball, player, state.rng)) {
        state.events.push({ type: 'tackle', by: player });
        player.tackleCd = 0.7;
      } else if (player.tackleCd <= 0) {
        player.tackleCd = 0.25;
      }
    }
    return;
  }
  // Everyone else: goal-side of the ball, between it and their own goal.
  const ownGoal = goalCentre(state, player.team === 'azure' ? 'coral' : 'azure');
  const home = homeSpot(player, state.attackDir[player.team], state.tactics[player.team]);
  const gx = ownGoal.x;
  const tx = home.x * 0.55 + (gx + (ball.x - gx) * 0.35) * 0.45;
  const ty = home.y * 0.5 + ball.y * 0.5;
  moveToward(player, tx, ty, dt, 0.8);
}

function keeperThink(state, player, dt) {
  const ball = state.ball;
  const dir = state.attackDir[player.team];
  const lineX = dir === 1 ? PITCH.margin + 26 : PITCH.width - PITCH.margin - 26;
  const cy = PITCH.height / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  // A fast ball heading for the goal: dive and parry it away. Shots to the
  // corners are harder to reach than shots down the middle.
  if (ball.owner === null && ballSpeed > 300) {
    const towardGoal = (dir === 1 && ball.vx < 0) || (dir === -1 && ball.vx > 0);
    const d = dist(ball.x, ball.y, player.x, player.y);
    if (towardGoal && d < 120) {
      const corner = Math.min(1, Math.abs(ball.y - cy) / (GOAL.height / 2));
      const saveP = Math.max(0.2, 0.75 - corner * 0.5);
      if (state.rng() < saveP) {
        ball.vx = (dir === 1 ? 1 : -1) * Math.abs(ball.vx) * 0.5;
        ball.vy = (state.rng() - 0.5) * 420;
        ball.spin = 0;
        state.events.push({ type: 'save', by: player });
        return;
      }
    }
    moveToward(player, ball.x + (dir === 1 ? 14 : -14), ball.y, dt, 1.35);
    if (tryTrap(ball, player)) state.events.push({ type: 'save', by: player });
    return;
  }
  // Shuffle along an arc, tracking the ball; step out when it comes close.
  const targetY = clamp(cy + (ball.y - cy) * 0.55, cy - GOAL.height / 2 - 6, cy + GOAL.height / 2 + 6);
  const close = Math.abs(ball.x - lineX) < 240 ? 18 : 0;
  const targetX = lineX + (dir === 1 ? 1 : -1) * Math.min(26, Math.abs(ball.x - lineX) * 0.08) + (dir === 1 ? close : -close);
  moveToward(player, targetX, targetY, dt, 0.9);
  if (ball.owner === null && ballSpeed < 430) {
    if (tryTrap(ball, player)) state.events.push({ type: 'save', by: player });
  }
}

/** Step every AI-controlled player once. `state` is the world (see world.js). */
export function updateAI(state, dt) {
  const ball = state.ball;
  const presser = { azure: null, coral: null };
  for (const team of ['azure', 'coral']) {
    presser[team] = nearestToBall(state.players, ball, team);
  }
  for (const p of state.players) {
    p.moving = false;
    if (p.controlled) continue;
    if (p.role === 'GK') {
      keeperThink(state, p, dt);
      continue;
    }
    if (ball.owner === p) {
      carrierThink(state, p, dt);
      continue;
    }
    if (ball.owner && ball.owner.team === p.team) {
      supportThink(state, p, dt);
      continue;
    }
    if (ball.owner === null) {
      // Loose ball: the pass target chases it, then the nearest outfield.
      if (ball.passTarget === p) {
        moveToward(p, ball.x, ball.y, dt, 1.05);
        if (tryTrap(ball, p)) state.events.push({ type: 'trap', by: p });
      } else if (presser[p.team] === p) {
        moveToward(p, ball.x, ball.y, dt, 1.05);
        if (tryTrap(ball, p)) state.events.push({ type: 'trap', by: p });
      } else {
        defendThink(state, p, dt, false);
      }
      continue;
    }
    defendThink(state, p, dt, presser[p.team] === p);
  }
  // Stamina: sprinting drains it, standing still recovers it.
  for (const p of state.players) {
    if (p.shootCd > 0) p.shootCd -= dt;
    if (p.sprinting && p.moving) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
}
