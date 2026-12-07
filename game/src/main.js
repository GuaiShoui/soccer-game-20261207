// Pocket Cup — boot, the fixed-step loop, sounds for match events, and the
// screenshot mode (?shot=start|play|goal|end&seed=N) that stages one frame
// of the real game for the camera.
import { PITCH, STEP } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createWorld, stepWorld } from './world.js';
import { draw, celebrate } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');
const weatherParam = params.get('weather');
const weather = weatherParam === 'dusk' || weatherParam === 'night' ? weatherParam : 'day';

const world = createWorld(seed, weather);
world.weatherPick = weather;
// A handle for the screenshot tooling (and anyone poking at the game).
window.__world = world;
const input = new Input(canvas, PITCH.width, PITCH.height);
const sounds = new SoundBank();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / PITCH.width, window.innerHeight / PITCH.height);
  canvas.style.width = `${Math.floor(PITCH.width * scale)}px`;
  canvas.style.height = `${Math.floor(PITCH.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function unlockAudio() {
  sounds.unlock();
}
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

function playEvent(event) {
  switch (event.type) {
    case 'shot':
    case 'chip':
      sounds.kick(0.6);
      break;
    case 'thunder':
      sounds.kick(1);
      sounds.noise(0.3, 0.3, 2400);
      break;
    case 'pass':
      sounds.pass();
      break;
    case 'tackle':
    case 'bounce':
      sounds.bounce();
      break;
    case 'post':
      sounds.post();
      break;
    case 'goal':
      sounds.cheer();
      celebrate(world.ball.x, world.ball.y, event.team);
      break;
    case 'whistle':
      sounds.whistle();
      break;
    case 'whistle-long':
      sounds.whistle(true);
      break;
    case 'power':
      sounds.powerReady();
      break;
    default:
      break;
  }
}

function drainEvents() {
  for (const event of world.events) playEvent(event);
  world.events.length = 0;
}

function describePhase() {
  const map = {
    title: 'Pocket Cup. Press Enter to kick off.',
    play: `Playing. Azure ${world.score.azure}, Coral ${world.score.coral}.`,
    goal: world.banner ? world.banner.sub : 'Goal!',
    halftime: 'Half time. Choose a tactic, then press Enter.',
    fulltime: `Full time. Azure ${world.score.azure}, Coral ${world.score.coral}. Press R to play again.`,
  };
  return map[world.phase] || '';
}

let lastPhase = world.phase;
function announce() {
  if (world.phase !== lastPhase) {
    lastPhase = world.phase;
    statusEl.textContent = describePhase();
  }
}

if (shot) {
  // Screenshot mode: stage one deterministic frame and hold it.
  const fakeInput = input;
  stageShot(shot, world, fakeInput, stepWorld);
  drainEvents();
  // Let confetti and the banner settle for a few rendered frames.
  for (let i = 0; i < 40; i += 1) draw(ctx, world, 12 + i / 60);
  announce();
  window.__ready = true;
} else {
  let last = performance.now();
  let acc = 0;
  let time = 0;
  statusEl.textContent = describePhase();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    acc += dt;
    while (acc >= STEP) {
      stepWorld(world, STEP, input);
      if (input.hit('m')) sounds.toggleMute();
      input.endFrame();
      acc -= STEP;
    }
    drainEvents();
    announce();
    draw(ctx, world, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
