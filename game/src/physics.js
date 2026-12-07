// Pocket Cup — ball and player physics. Pure functions over plain data, no DOM,
// so the same code runs in the browser and in a Node harness.

import { BALL_R, CROSSBAR_Z, GOAL_HALF, PITCH, PLAYER_R } from './config.js';
import { clamp } from './random.js';

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

/** The x of the goal a team defends: home defends the left goal, away the right. */
export function defendedGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

/** Which way a team attacks in a half: home attacks right in half 1, left in half 2. */
export function attackDir(team, half) {
  const homeRight = half === 1;
  if (team === 0) return homeRight ? 1 : -1;
  return homeRight ? -1 : 1;
}

/** The goal mouth a team is shooting at in this half. */
export function goalTarget(team, half) {
  const dir = attackDir(team, half);
  return { x: dir > 0 ? PITCH.x + PITCH.w : PITCH.x, y: goalCenterY() };
}

/**
 * Advance the ball one step. Returns 'left' when it crosses the left goal
 * line inside the mouth below the bar, 'right' for the right line, else
 * null. Which team that credits is the caller's job: the teams swap ends
 * at half time, so the line alone does not name the scorer.
 * The ball bounces off the touchlines and the posts, and off the goal line
 * everywhere except inside the mouth below the crossbar.
 */
export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 980 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.42 : 0;
    }
  }
  const drag = ball.z === 0 ? 0.55 : 0.12;
  const damp = Math.max(0, 1 - drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;

  const cy = goalCenterY();
  // The four posts are steel circles; the ball pings off them.
  for (const px of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const py of [cy - GOAL_HALF, cy + GOAL_HALF]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL_R + 7 && d > 0.01 && ball.z < CROSSBAR_Z + 8) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.82;
          ball.vy *= 0.82;
          ball.x = px + nx * (BALL_R + 7);
          ball.y = py + ny * (BALL_R + 7);
        }
      }
    }
  }

  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (ball.x < PITCH.x + BALL_R) {
    if (Math.abs(ball.y - cy) < GOAL_HALF - 2 && ball.z < CROSSBAR_Z) return 'left';
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (Math.abs(ball.y - cy) < GOAL_HALF - 2 && ball.z < CROSSBAR_Z) return 'right';
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return null;
}

/** Push overlapping players apart so the pack never collapses into one dot. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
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
}

export function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/**
 * Drive a player toward a velocity (mx, my), each in -1..1, at up to maxSpeed.
 * Accelerates smoothly instead of teleporting, so movement reads as running.
 */
export function drivePlayer(p, mx, my, maxSpeed, dt) {
  const len = Math.hypot(mx, my);
  let vx = 0;
  let vy = 0;
  if (len > 0.01) {
    const s = Math.min(1, len);
    vx = (mx / len) * maxSpeed * s;
    vy = (my / len) * maxSpeed * s;
  }
  const k = Math.min(1, 9 * dt);
  p.vx += (vx - p.vx) * k;
  p.vy += (vy - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 12) {
    p.dirX = p.vx / sp;
    p.dirY = p.vy / sp;
  }
  clampToPitch(p);
}
