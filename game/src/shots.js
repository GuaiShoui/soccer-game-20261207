// Pocket Cup — the screenshot scenes behind ?shot=start|play|goal|end.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot that chases the ball and
// shoots when it is close, so the frame is what a real match looks like and
// the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { dist } from './random.js';
import { makeRng } from './random.js';
import { restartMatch, startSecondHalf } from './world.js';
import { celebrate } from './render.js';

const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 420;
const END_LIMIT_SECONDS = 600;
const CHARGE_STEPS = 34;

/** Keys the autopilot holds this step, driving the same Input a human uses. */
function autopilotKeys(world, state) {
  const p = world.controlled;
  const ball = world.ball;
  if (!p) return [];
  if (ball.owner === p) {
    const dir = world.attackDir[p.team];
    const gx = dir === 1 ? PITCH.width - PITCH.margin : PITCH.margin;
    const gy = PITCH.height / 2;
    const dGoal = dist(p.x, p.y, gx, gy);
    if (dGoal < 250) {
      if (state.charge < CHARGE_STEPS) {
        state.charge += 1;
        return [' '];
      }
      state.charge = 0;
      return []; // let go of Space: the charged shot flies
    }
    return keysToward(p, gx, gy, 260);
  }
  return keysToward(p, ball.x, ball.y, 240);
}

function keysToward(p, tx, ty, sprintBeyond) {
  const keys = [];
  const dx = tx - p.x;
  const dy = ty - p.y;
  if (dx > 14) keys.push('d');
  else if (dx < -14) keys.push('a');
  if (dy > 14) keys.push('s');
  else if (dy < -14) keys.push('w');
  if (Math.hypot(dx, dy) > sprintBeyond) keys.push('shift');
  return keys;
}

/** Step the world with the autopilot driving the controlled player. */
function autoStep(world, input, state, stepFn) {
  input.drive(autopilotKeys(world, state));
  stepFn(world, STEP, input);
  input.endFrame();
}

/** Force a goal when the autopilot could not score one on its own. */
function forceGoal(world, input, stepFn) {
  const dir = world.attackDir.azure;
  const gx = dir === 1 ? PITCH.width - PITCH.margin : PITCH.margin;
  const ball = world.ball;
  ball.owner = null;
  ball.x = gx - dir * 210;
  ball.y = PITCH.height / 2 + 20;
  ball.vx = dir * 700;
  ball.vy = -40;
  ball.lastTouch = world.controlled;
  for (let i = 0; i < 240; i += 1) {
    stepFn(world, STEP, input);
    if (world.phase === 'goal') break;
  }
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and freeze it there for the screenshot.
 */
export function stageShot(name, world, input, stepFn) {
  const state = { charge: 0 };
  if (name === 'play') {
    world.weather = world.weatherPick;
    restartMatch(world);
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      autoStep(world, input, state, stepFn);
      if (world.phase !== 'play') break;
    }
    return;
  }
  if (name === 'goal') {
    world.weather = world.weatherPick;
    restartMatch(world);
    let scored = false;
    for (let attempt = 0; attempt < 3 && !scored; attempt += 1) {
      for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
        if (world.phase === 'halftime') {
          world.tactics.azure = 'attack';
          startSecondHalf(world);
          continue;
        }
        if (world.phase === 'fulltime') break;
        autoStep(world, input, state, stepFn);
        if (world.phase === 'goal') {
          scored = true;
          break;
        }
      }
      // No goal in the whole match: start over with a fresh roll.
      if (!scored && world.phase !== 'goal') {
        world.rng = makeRng(world.seed + attempt + 11);
        restartMatch(world);
      }
    }
    if (!scored && world.phase === 'play') forceGoal(world, input, stepFn);
    // Let the celebration run a beat so the banner and confetti show.
    if (world.phase === 'goal') {
      celebrate(world.ball.x, world.ball.y, world.banner ? world.banner.team : 'azure');
      world.phaseT = 1.1;
      for (let i = 0; i < 30; i += 1) stepFn(world, 0, input);
    }
    return;
  }
  if (name === 'end') {
    world.weather = world.weatherPick;
    restartMatch(world);
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.phase === 'halftime') {
        world.tactics.azure = 'attack';
        startSecondHalf(world);
        continue;
      }
      if (world.phase === 'fulltime') break;
      autoStep(world, input, state, stepFn);
    }
    return;
  }
  // start: the title screen, players on their kickoff spots.
}
