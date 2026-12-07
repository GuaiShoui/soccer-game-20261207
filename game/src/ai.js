// Pocket Cup — team brains. Every player the human does not control is driven
// here: keepers hold the line and dive at danger, carriers dribble and shoot,
// the rest press or hold their shape. Tactics shift the anchors and the urge.

import { GOAL_HALF, PITCH, TACTICS } from './config.js';
import { clamp, dist } from './random.js';
import { attackDir, defendedGoalX, goalCenterY, goalTarget } from './physics.js';

/** A player's home spot on the pitch, shifted by the team's tactic. */
export function formationAnchor(state, p) {
  const dir = attackDir(p.team, state.half);
  const tactic = p.team === 0 ? TACTICS[state.tactic] : TACTICS[state.awayTactic];
  const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const push = p.role === 'GK' ? 0 : tactic.push;
  const ax = ownGoalX + dir * (p.fx * PITCH.w + push);
  const ay = PITCH.y + p.fy * PITCH.h;
  return {
    x: clamp(ax, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(ay, PITCH.y + 20, PITCH.y + PITCH.h - 20),
  };
}

function nearestOpponent(state, p) {
  let best = null;
  let bestD = 1e9;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best === null ? null : { player: best, d: bestD };
}

function nearestOfTeam(state, team, x, y, skipKeeper) {
  const list = state.players
    .filter((q) => q.team === team && !(skipKeeper && q.role === 'GK'))
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
  return list[0] ?? null;
}

/**
 * Decide one AI player's move for this frame. Returns a steering direction
 * (mx, my in -1..1) plus at most one action: shoot, pass or chip.
 */
export function decideAi(state, p, dt) {
  const ball = state.ball;
  const rng = state.rng;
  const target = goalTarget(p.team, state.half);
  const tactic = p.team === 0 ? TACTICS[state.tactic] : TACTICS[state.awayTactic];
  const intent = { mx: 0, my: 0, shoot: false, shootPower: 0.6, pass: false, chip: false };
  p.aiCooldown = Math.max(0, (p.aiCooldown ?? 0) - dt);

  const ballFree = ball.owner === null;
  const iHaveIt = ball.owner === p;
  const mateHasIt = ball.owner !== null && ball.owner.team === p.team;
  const foeHasIt = ball.owner !== null && ball.owner.team !== p.team;

  if (p.role === 'GK') {
    if (iHaveIt) {
      p.distributeTimer = (p.distributeTimer ?? 0) + dt;
      if (p.distributeTimer > 0.9) {
        intent.pass = true;
        p.distributeTimer = 0;
      }
      return intent;
    }
    if (ballFree) {
      const headingHome = (p.team === 0 && ball.vx < -160) || (p.team === 1 && ball.vx > 160);
      const close = Math.abs(ball.x - defendedGoalX(p.team)) < 340;
      if (headingHome && close && ball.z < 70) {
        // Rush the danger line: cut the angle and meet the ball.
        const t = clamp((defendedGoalX(p.team) - ball.x) / (ball.vx || 1), 0, 1.2);
        intent.mx = clamp((ball.x - p.x) * 0.03, -1, 1);
        intent.my = clamp((ball.y + ball.vy * t - p.y) * 0.06, -1, 1);
        return intent;
      }
      if (dist(ball.x, ball.y, p.x, p.y) < 70 && Math.hypot(ball.vx, ball.vy) < 260) {
        intent.mx = clamp((ball.x - p.x) * 0.05, -1, 1);
        intent.my = clamp((ball.y - p.y) * 0.05, -1, 1);
        return intent;
      }
    }
    // Hold the line, shuffling with the ball.
    const gx = defendedGoalX(p.team) + (p.team === 0 ? 16 : -16);
    const gy = clamp(ball.y, goalCenterY() - 64, goalCenterY() + 64);
    intent.mx = clamp((gx - p.x) * 0.06, -1, 1);
    intent.my = clamp((gy - p.y) * 0.06, -1, 1);
    return intent;
  }

  if (iHaveIt) {
    const dGoal = dist(p.x, p.y, target.x, target.y);
    const foe = nearestOpponent(state, p);
    if (dGoal < tactic.shootRange && p.aiCooldown <= 0) {
      intent.shoot = true;
      intent.shootPower = 0.55 + rng() * 0.35;
      p.aiCooldown = 2.4;
      return intent;
    }
    if (foe && foe.d < 46 && p.aiCooldown <= 0) {
      intent.pass = true;
      p.aiCooldown = 1.2;
      return intent;
    }
    // Dribble at goal with a little weave so the run is not a straight line.
    const wob = Math.sin(state.time * 2.1 + p.id * 1.3) * 0.4;
    const ang = Math.atan2(target.y - p.y, target.x - p.x) + wob * 0.35;
    intent.mx = Math.cos(ang);
    intent.my = Math.sin(ang);
    return intent;
  }

  if (mateHasIt) {
    // Support the carrier: hold a lane goal-side of the ball.
    const a = formationAnchor(state, p);
    const tx = a.x + (target.x - a.x) * 0.18;
    const ty = a.y + (ball.y - a.y) * 0.25;
    intent.mx = clamp((tx - p.x) * 0.04, -1, 1);
    intent.my = clamp((ty - p.y) * 0.04, -1, 1);
    return intent;
  }

  if (foeHasIt) {
    // The closest outfielders press the carrier; the rest hold a goal-side shape.
    const pressers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
      .slice(0, tactic.pressers);
    if (pressers.includes(p)) {
      intent.mx = clamp((ball.x - p.x) * 0.05, -1, 1);
      intent.my = clamp((ball.y - p.y) * 0.05, -1, 1);
    } else {
      const a = formationAnchor(state, p);
      const tx = a.x + (ball.x - a.x) * 0.2;
      intent.mx = clamp((tx - p.x) * 0.04, -1, 1);
      intent.my = clamp((a.y - p.y) * 0.04, -1, 1);
    }
    return intent;
  }

  // Loose ball: the nearest outfielder chases it, the rest shape up.
  const chaser = nearestOfTeam(state, p.team, ball.x, ball.y, true);
  if (chaser === p) {
    intent.mx = clamp((ball.x - p.x) * 0.06, -1, 1);
    intent.my = clamp((ball.y - p.y) * 0.06, -1, 1);
  } else {
    const a = formationAnchor(state, p);
    intent.mx = clamp((a.x - p.x) * 0.04, -1, 1);
    intent.my = clamp((a.y - p.y) * 0.04, -1, 1);
  }
  return intent;
}
