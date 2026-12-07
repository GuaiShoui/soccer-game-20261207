// Pocket Cup — ball physics: friction, bouncing off the posts, the goal
// mouth, and players trapping a slow ball. Everything here is pure numbers,
// so the screenshot scenes can step it headlessly.
import { BALL, GOAL, PITCH } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return {
    x: PITCH.width / 2, y: PITCH.height / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, // the player dribbling it, or null when it is loose
    lastTouch: null,
    passTarget: null, // the teammate a pass was aimed at; they chase it
    spin: 0, // lateral curve while the ball flies (set by a moving shooter)
  };
}

/** Goal mouth for a side: 'left' defends x = margin, 'right' defends the far end. */
export function goalMouth(side) {
  const cy = PITCH.height / 2;
  if (side === 'left') {
    return { x: PITCH.margin, top: cy - GOAL.height / 2, bottom: cy + GOAL.height / 2, cx: PITCH.margin };
  }
  return { x: PITCH.width - PITCH.margin, top: cy - GOAL.height / 2, bottom: cy + GOAL.height / 2, cx: PITCH.width - PITCH.margin };
}

/** The two posts of a goal mouth, as circles the ball bounces off. */
export function goalPosts(side) {
  const m = goalMouth(side);
  return [
    { x: m.x, y: m.top, r: 6 },
    { x: m.x, y: m.bottom, r: 6 },
  ];
}

function inMouth(mouth, y) {
  return y > mouth.top + 2 && y < mouth.bottom - 2;
}

/**
 * Step the ball one fixed step. Returns 'goal-left' / 'goal-right' when the
 * ball crossed a goal line inside the posts, or null. `onPost` / `onBounce`
 * are called for sounds.
 */
export function stepBall(ball, dt, onPost, onBounce) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner.
    ball.x = ball.owner.x + Math.cos(ball.owner.facing) * (ball.owner.radius + BALL.radius + 1);
    ball.y = ball.owner.y + Math.sin(ball.owner.facing) * (ball.owner.radius + BALL.radius + 1);
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    return null;
  }
  // Curve: a shot struck while its shooter was moving sideways bends.
  if (ball.spin !== 0) {
    const speed = Math.hypot(ball.vx, ball.vy) || 1;
    const nx = -ball.vy / speed;
    const ny = ball.vx / speed;
    ball.vx += nx * ball.spin * dt;
    ball.vy += ny * ball.spin * dt;
    ball.spin *= 0.985;
    if (Math.abs(ball.spin) < 4) ball.spin = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Chip shots arc: z rises and falls, and land back at 0.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      if (onBounce) onBounce();
    }
  }
  // Posts: bounce, with a little energy lost.
  for (const side of ['left', 'right']) {
    for (const post of goalPosts(side)) {
      const d = dist(ball.x, ball.y, post.x, post.y);
      const min = BALL.radius + post.r;
      if (d < min && d > 0.01) {
        const nx = (ball.x - post.x) / d;
        const ny = (ball.y - post.y) / d;
        ball.x = post.x + nx * min;
        ball.y = post.y + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= BALL.postBounce;
          ball.vy *= BALL.postBounce;
          ball.spin *= 0.4;
          if (onPost) onPost();
        }
      }
    }
  }
  const left = goalMouth('left');
  const right = goalMouth('right');
  const top = PITCH.margin;
  const bottom = PITCH.height - PITCH.margin;
  // Goal lines: inside the mouth is a goal, outside it the ball stays in
  // play off the wall behind the goal (5-a-side boards) — only the touchlines
  // stop play.
  if (ball.x - BALL.radius < left.x && inMouth(left, ball.y)) return 'goal-left';
  if (ball.x + BALL.radius > right.x && inMouth(right, ball.y)) return 'goal-right';
  if (ball.x - BALL.radius < left.x) {
    ball.x = left.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL.radius > right.x) {
    ball.x = right.x - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  // Touchlines are boards in 5-a-side: the ball bounces and play goes on.
  if (ball.y - BALL.radius < top) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL.radius > bottom) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

/** A player close to a loose, slow ball traps it and starts dribbling. */
export function tryTrap(ball, player) {
  if (ball.owner || ball.z > 26) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 430) return false;
  if (dist(ball.x, ball.y, player.x, player.y) > player.radius + BALL.radius + 6) return false;
  ball.owner = player;
  ball.lastTouch = player;
  ball.passTarget = null;
  return true;
}

/** Kick a loose or owned ball from `player` toward `angle` at `power`. */
export function kickBall(ball, player, angle, power, opts = {}) {
  const p = Math.min(power, BALL.maxSpeed);
  ball.owner = null;
  ball.vx = Math.cos(angle) * p;
  ball.vy = Math.sin(angle) * p;
  ball.lastTouch = player;
  ball.passTarget = opts.target || null;
  ball.spin = opts.curve || 0;
  if (opts.chip) {
    ball.z = 1;
    ball.vz = 340;
  }
}

/** Steal: a defender within range knocks a dribbled ball loose. */
export function tryTackle(ball, defender, rng) {
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return false;
  if (dist(ball.x, ball.y, defender.x, defender.y) > defender.radius + BALL.radius + 12) return false;
  if (rng() < 0.62) {
    const angle = Math.atan2(defender.y - carrier.y, defender.x - carrier.x) + (rng() - 0.5) * 0.9;
    ball.owner = null;
    ball.vx = Math.cos(angle) * 240;
    ball.vy = Math.sin(angle) * 240;
    ball.lastTouch = defender;
    return true;
  }
  return false;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function clampToPitch(x, y, radius) {
  return {
    x: clamp(x, PITCH.margin + radius, PITCH.width - PITCH.margin - radius),
    y: clamp(y, PITCH.margin + radius, PITCH.height - PITCH.margin - radius),
  };
}
