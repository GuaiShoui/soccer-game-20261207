// Pocket Cup — the match itself: kickoff, halves, goals, the clock, the
// momentum meter, halftime tactics and the full-time whistle. Physics lives
// in physics.js, brains in ai.js; this file only runs the match.
import { HALF_MINUTES, HALF_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { makeRng, range } from './random.js';
import { kickBall, makeBall, stepBall, tryTackle, tryTrap } from './physics.js';
import { homeSpot, updateAI } from './ai.js';

const NAMES = {
  azure: ['Kai', 'Milo', 'Ren', 'Theo', 'Jules'],
  coral: ['Ash', 'Bram', 'Cleo', 'Dax', 'Finn'],
};
const SLOTS = ['GK', 'DF1', 'DF2', 'FW1', 'FW2'];

export function createWorld(seed = 1, weather = 'day') {
  const rng = makeRng(seed);
  const players = [];
  for (const team of ['azure', 'coral']) {
    for (let i = 0; i < 5; i += 1) {
      players.push({
        id: `${team}-${i}`,
        team,
        slot: SLOTS[i],
        role: SLOTS[i] === 'GK' ? 'GK' : SLOTS[i].startsWith('DF') ? 'DF' : 'FW',
        number: i + 1,
        name: NAMES[team][i],
        x: PITCH.width / 2, y: PITCH.height / 2,
        vx: 0, vy: 0,
        facing: team === 'azure' ? 0 : Math.PI,
        radius: PLAYER.radius,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        moving: false,
        controlled: false,
        tackleCd: 0,
        shootCd: 0,
        skin: TEAMS[team].skin[Math.floor(rng() * 3)],
      });
    }
  }
  const world = {
    seed, rng, weather,
    phase: 'title', // title | play | goal | halftime | fulltime
    phaseT: 0,
    half: 1,
    clock: 0,
    score: { azure: 0, coral: 0 },
    shots: { azure: 0, coral: 0 },
    passes: { azure: 0, completed: 0 },
    tackles: { azure: 0 },
    players,
    ball: makeBall(),
    attackDir: { azure: 1, coral: -1 },
    tactics: { azure: 'balanced', coral: 'balanced' },
    momentum: 0,
    powerReady: false,
    controlled: null,
    events: [],
    banner: null,
    scorer: null,
    shotCharge: 0,
    charging: false,
    looseTimer: 0,
    kickoffFreeze: 0,
    shake: 0,
    winner: null,
    weatherPick: weather,
  };
  resetPositions(world, 'azure');
  return world;
}

/** Put everyone on their formation spots and give `team` the kickoff. */
export function resetPositions(world, kickingTeam) {
  for (const p of world.players) {
    const spot = homeSpot(p, world.attackDir[p.team], world.tactics[p.team]);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = world.attackDir[p.team] === 1 ? 0 : Math.PI;
    p.controlled = false;
    p.stamina = PLAYER.staminaMax;
  }
  const kicker = world.players.find((p) => p.team === kickingTeam && p.slot === 'FW1');
  world.ball = makeBall();
  world.ball.owner = kicker;
  world.ball.lastTouch = kicker;
  world.controlled = null;
  if (kickingTeam === 'azure') setControlled(world, kicker);
  else setControlled(world, nearestAzureOutfield(world));
  world.kickoffFreeze = 0.9;
}

export function nearestAzureOutfield(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'azure' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function setControlled(world, player) {
  if (world.controlled) world.controlled.controlled = false;
  world.controlled = player;
  if (player) player.controlled = true;
}

function opponentGoal(world, team) {
  const dir = world.attackDir[team];
  return {
    x: dir === 1 ? PITCH.width - PITCH.margin : PITCH.margin,
    y: PITCH.height / 2,
  };
}

function bestPassTarget(world, passer, tx, ty) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of world.players) {
    if (p.team !== passer.team || p === passer || p.role === 'GK') continue;
    const d = dist(p.x, p.y, passer.x, passer.y);
    if (d < 30) continue;
    const ang = angleTo(passer.x, passer.y, p.x, p.y);
    const want = Math.atan2(ty - passer.y, tx - passer.x);
    let diff = Math.abs(ang - want);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const ahead = (p.x - world.ball.x) * world.attackDir[passer.team];
    const score = -diff * 160 + ahead * 0.5 - d * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function doPass(world, passer, tx, ty) {
  const target = bestPassTarget(world, passer, tx, ty);
  if (!target) return false;
  const ang = angleTo(passer.x, passer.y, target.x, target.y);
  const d = dist(passer.x, passer.y, target.x, target.y);
  kickBall(world.ball, passer, ang, Math.min(560, 300 + d * 0.9), { target });
  world.passes[passer.team] += 1;
  world.events.push({ type: 'pass', by: passer, to: target });
  return true;
}

function doShoot(world, shooter, charge, chip, thunder) {
  const goal = opponentGoal(world, shooter.team);
  let aim = angleTo(shooter.x, shooter.y, goal.x, goal.y);
  // Aim with the movement keys: up/down nudges the shot to a corner.
  const mv = world.lastMove || { x: 0, y: 0 };
  aim += mv.y * 0.22;
  const dGoal = dist(shooter.x, shooter.y, goal.x, goal.y);
  const err = range(world.rng, -0.1, 0.1) * (chip ? 1.7 : 1) * (thunder ? 0.5 : 1);
  let power;
  if (thunder) power = 980;
  else if (chip) power = 470;
  else power = 540 + charge * 360 + (1 - dGoal / 460) * 120;
  // Curve: a shooter running sideways bends the ball.
  const curve = mv.y * 160 * charge;
  kickBall(world.ball, shooter, aim + err, power, { curve, chip });
  world.shots[shooter.team] += 1;
  world.events.push({ type: chip ? 'chip' : thunder ? 'thunder' : 'shot', by: shooter });
}

function humanThink(world, dt, input) {
  const p = world.controlled;
  if (!p) return;
  const mv = input.moveVector();
  world.lastMove = mv;
  const sprinting = input.down('shift') && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  p.sprinting = sprinting;
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
  p.x += mv.x * speed * dt;
  p.y += mv.y * speed * dt;
  const clamped = { x: clamp(p.x, PITCH.margin + p.radius, PITCH.width - PITCH.margin - p.radius), y: clamp(p.y, PITCH.margin + p.radius, PITCH.height - PITCH.margin - p.radius) };
  p.x = clamped.x;
  p.y = clamped.y;
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) p.facing = Math.atan2(mv.y, mv.x);
  if (world.kickoffFreeze > 0) return;

  // Switch control.
  if (input.hit('q', 'tab')) {
    const next = nearestAzureOutfield(world);
    if (next && next !== p) setControlled(world, next);
  }
  const ball = world.ball;
  if (ball.owner === p) {
    // Charge a shot with Space; release to shoot, or hold to full and it
    // fires on its own — a full charge with a full meter is a Thunder Shot.
    if (input.down(' ')) {
      world.charging = true;
      world.shotCharge = Math.min(1, world.shotCharge + dt / 0.9);
      if (world.shotCharge >= 1) {
        const thunder = world.powerReady;
        doShoot(world, p, 1, false, thunder);
        if (thunder) {
          world.momentum = 0;
          world.powerReady = false;
          world.shake = 0.45;
        }
        world.charging = false;
        world.shotCharge = 0;
      }
    } else if (world.charging) {
      const thunder = world.powerReady && world.shotCharge > 0.85;
      doShoot(world, p, world.shotCharge, false, thunder);
      if (thunder) {
        world.momentum = 0;
        world.powerReady = false;
        world.shake = 0.45;
      }
      world.charging = false;
      world.shotCharge = 0;
    }
    if (input.hit('x')) doPass(world, p, p.x + Math.cos(p.facing) * 120, p.y + Math.sin(p.facing) * 120);
    if (input.hit('c')) doShoot(world, p, 0.4, true, false);
    if (input.mouse.clicked) {
      const rect = input.mouse;
      const gx = opponentGoal(world, 'azure').x;
      const nearGoal = Math.abs(rect.clickX - gx) < 130 && Math.abs(rect.clickY - PITCH.height / 2) < 120;
      if (nearGoal) doShoot(world, p, 0.7, false, false);
      else doPass(world, p, rect.clickX, rect.clickY);
    }
  } else if (ball.owner === null) {
    // Lost the ball mid-charge: the charge is gone.
    world.charging = false;
    world.shotCharge = 0;
    const prevTouch = ball.lastTouch;
    if (tryTrap(ball, p)) {
      if (prevTouch && prevTouch.team === 'azure' && prevTouch !== p) {
        world.passes.completed += 1;
        world.momentum = Math.min(100, world.momentum + 12);
      }
      world.events.push({ type: 'trap', by: p });
      setControlled(world, p);
    }
  } else if (ball.owner.team !== 'azure') {
    // Defending: get close and the tackle fires on its own, on a cooldown.
    p.tackleCd -= dt;
    if (p.tackleCd <= 0) {
      if (tryTackle(ball, p, world.rng)) {
        world.tackles.azure += 1;
        world.events.push({ type: 'tackle', by: p });
        world.momentum = Math.min(100, world.momentum + 10);
        p.tackleCd = 0.6;
        setControlled(world, p);
      } else {
        p.tackleCd = 0.4;
      }
    }
  }
}

function goalScored(world, side) {
  // 'goal-left' means the ball went in the left goal: Coral scores.
  const scorerTeam = side === 'goal-left' ? 'coral' : 'azure';
  const conceding = scorerTeam === 'azure' ? 'coral' : 'azure';
  world.score[scorerTeam] += 1;
  const scorer = world.ball.lastTouch;
  world.scorer = scorer && scorer.team === scorerTeam ? scorer : null;
  world.banner = { text: 'GOAL!', sub: world.scorer ? `${world.scorer.name} scores for ${TEAMS[scorerTeam].name}` : `${TEAMS[scorerTeam].name} scores!`, team: scorerTeam };
  world.phase = 'goal';
  world.phaseT = 0;
  world.events.push({ type: 'goal', team: scorerTeam });
  world._kickoffTeam = conceding;
}

function endHalf(world) {
  if (world.half === 1) {
    world.phase = 'halftime';
    world.phaseT = 0;
    world.events.push({ type: 'whistle' });
  } else {
    world.phase = 'fulltime';
    world.phaseT = 0;
    world.winner = world.score.azure > world.score.coral ? 'azure' : world.score.coral > world.score.azure ? 'coral' : 'draw';
    world.events.push({ type: 'whistle-long' });
  }
}

export function startSecondHalf(world) {
  world.attackDir.azure = -1;
  world.attackDir.coral = 1;
  world.half = 2;
  world.clock = 0;
  resetPositions(world, world.score.azure >= world.score.coral ? 'coral' : 'azure');
  world.phase = 'play';
  world.phaseT = 0;
  world.events.push({ type: 'whistle' });
}

export function restartMatch(world) {
  world.score = { azure: 0, coral: 0 };
  world.shots = { azure: 0, coral: 0 };
  world.passes = { azure: 0, completed: 0 };
  world.tackles = { azure: 0 };
  world.momentum = 0;
  world.powerReady = false;
  world.half = 1;
  world.clock = 0;
  world.attackDir = { azure: 1, coral: -1 };
  world.scorer = null;
  world.winner = null;
  resetPositions(world, 'azure');
  world.phase = 'play';
  world.phaseT = 0;
  world.events.push({ type: 'whistle' });
}

/** Which title-screen weather card (if any) sits at logical point (x, y). */
function weatherCardAt(x, y) {
  const keys = ['day', 'dusk', 'night'];
  for (let i = 0; i < 3; i += 1) {
    const cx = PITCH.width / 2 - 300 + i * 205;
    if (x >= cx && x <= cx + 190 && y >= 232 && y <= 328) return keys[i];
  }
  return null;
}

/** Which half-time tactic card (if any) sits at logical point (x, y). */
function tacticCardAt(x, y) {
  const keys = ['attack', 'balanced', 'defend'];
  for (let i = 0; i < 3; i += 1) {
    const cx = PITCH.width / 2 - 300 + i * 205;
    if (x >= cx && x <= cx + 190 && y >= 262 && y <= 358) return keys[i];
  }
  return null;
}

/** One fixed step of the match. `input` is the Input (or a fake one). */
export function stepWorld(world, dt, input) {
  world.phaseT += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);
  switch (world.phase) {
    case 'title': {
      if (input) {
        // Weather pick on the title screen: a click on a card picks it,
        // a click anywhere else (or Enter) kicks off.
        if (input.mouse.clicked) {
          const card = weatherCardAt(input.mouse.clickX, input.mouse.clickY);
          if (card) {
            world.weatherPick = card;
          } else {
            world.weather = world.weatherPick;
            restartMatch(world);
          }
        }
        if (input.hit('1')) world.weatherPick = 'day';
        if (input.hit('2')) world.weatherPick = 'dusk';
        if (input.hit('3')) world.weatherPick = 'night';
        if (input.hit('enter', ' ')) {
          world.weather = world.weatherPick;
          restartMatch(world);
        }
      }
      // Idle attract mode: the ball sits at centre, players hold shape.
      return;
    }
    case 'halftime': {
      if (input) {
        // A click on a tactic card picks it; Enter (or a click elsewhere)
        // starts the second half.
        if (input.mouse.clicked) {
          const card = tacticCardAt(input.mouse.clickX, input.mouse.clickY);
          if (card) world.tactics.azure = card;
          else startSecondHalf(world);
        }
        if (input.hit('1')) world.tactics.azure = 'attack';
        if (input.hit('2')) world.tactics.azure = 'balanced';
        if (input.hit('3')) world.tactics.azure = 'defend';
        if (input.hit('enter', ' ')) startSecondHalf(world);
      }
      return;
    }
    case 'fulltime': {
      if (input && (input.hit('r') || input.hit('enter', ' ') || input.mouse.clicked)) {
        world.phase = 'title';
        world.phaseT = 0;
      }
      return;
    }
    case 'goal': {
      if (world.phaseT > 2.6) {
        resetPositions(world, world._kickoffTeam || 'azure');
        world.phase = 'play';
        world.phaseT = 0;
      }
      return;
    }
    case 'play':
      break;
    default:
      return;
  }

  if (world.kickoffFreeze > 0) world.kickoffFreeze -= dt;
  world.clock += dt;

  // The human's player first, then the AI for everyone else.
  if (input) humanThink(world, dt, input);
  updateAI(world, dt);

  // Traps for AI players standing on a loose ball. A trap that collects a
  // teammate's pass, or intercepts an opponent's, feeds the momentum meter.
  const ball = world.ball;
  if (ball.owner === null) {
    const prevTouch = ball.lastTouch;
    for (const p of world.players) {
      if (p.controlled) continue;
      if (tryTrap(ball, p)) {
        if (p.team === 'azure') {
          if (prevTouch && prevTouch.team === 'azure' && prevTouch !== p) {
            world.passes.completed += 1;
            world.momentum = Math.min(100, world.momentum + 12);
          } else if (prevTouch && prevTouch.team === 'coral') {
            world.momentum = Math.min(100, world.momentum + 6);
          }
          setControlled(world, p);
        }
        world.events.push({ type: 'trap', by: p });
        break;
      }
    }
  }

  // Auto-switch: the controlled player should be the one nearest the ball.
  if (ball.owner && ball.owner.team === 'azure' && ball.owner !== world.controlled && ball.owner.role !== 'GK') {
    setControlled(world, ball.owner);
  }
  if (ball.owner === null) {
    world.looseTimer += dt;
    if (world.looseTimer > 0.6) {
      const next = nearestAzureOutfield(world);
      if (next && next !== world.controlled) setControlled(world, next);
      world.looseTimer = 0;
    }
  } else {
    world.looseTimer = 0;
  }

  const result = stepBall(ball, dt,
    () => world.events.push({ type: 'post' }),
    () => world.events.push({ type: 'bounce' }));
  if (result === 'goal-left' || result === 'goal-right') {
    goalScored(world, result);
    return;
  }

  // Momentum decays slowly; a full meter arms the Thunder Shot.
  if (!world.powerReady) {
    world.momentum = Math.max(0, world.momentum - 1.1 * dt);
    if (world.momentum >= 100) {
      world.powerReady = true;
      world.events.push({ type: 'power' });
    }
  }

  if (world.clock >= HALF_SECONDS) endHalf(world);
}

/** Match clock as "12'" plus the half, for the scoreboard. */
export function clockText(world) {
  const minutes = Math.floor((world.clock / HALF_SECONDS) * HALF_MINUTES) + (world.half - 1) * HALF_MINUTES;
  return `${minutes}'`;
}
