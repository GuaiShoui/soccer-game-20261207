// Pocket Cup — browser entry point. Wires input, sound and the render loop to
// the match, and renders staged scenes when the URL asks for a screenshot.

import { CANVAS_H, CANVAS_W } from './config.js';
import { createMatch, setTactic, startKickoff, stepMatch } from './world.js';
import { applyShot } from './shots.js';
import { draw } from './render.js';
import { InputHandler } from './input.js';
import { SoundKit } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '20261207') || 20261207;
const weather = params.get('weather') ?? 'day';

const sounds = new SoundKit();
const input = new InputHandler(canvas, () => sounds.ensure());

let state = createMatch(seed, { weather });
if (shot) {
  applyShot(state, shot, weather);
} else {
  // A fresh match every visit for interactive play.
  state = createMatch(Math.floor(Math.random() * 1e9), { weather });
}

function playSound(name) {
  if (name === 'kick') sounds.kick();
  else if (name === 'thud') sounds.thud();
  else if (name === 'click') sounds.click();
  else if (name === 'whistle') sounds.whistle(1);
  else if (name === 'goal') {
    sounds.cheer();
    sounds.whistle(2);
  } else if (name === 'thunder') sounds.thunder();
  else if (name === 'parry') sounds.parry();
}

/** Translate the raw keys and clicks into one frame of match intents. */
function buildIntent() {
  const axis = input.axis();
  let tactic = null;
  if (input.justPressed('Digit1')) tactic = 'attack';
  else if (input.justPressed('Digit2')) tactic = 'balanced';
  else if (input.justPressed('Digit3')) tactic = 'defend';
  return {
    mx: axis.x,
    my: axis.y,
    sprint: input.isDown('ShiftLeft') || input.isDown('ShiftRight'),
    chargeHeld: input.isDown('Space'),
    passPressed: input.justPressed('KeyX'),
    chipPressed: input.justPressed('KeyC'),
    switchPressed: input.justPressed('KeyQ'),
    mouseClick: input.takeClick(),
    tactic,
    confirm: input.justPressed('Enter'),
    restart: input.justPressed('KeyR'),
    mute: input.justPressed('KeyM'),
  };
}

function handleMetaKeys(intent) {
  if (intent.mute) {
    sounds.muted = !sounds.muted;
    if (!sounds.muted) sounds.ensure();
  }
  if (state.phase === 'title') {
    if (intent.tactic) {
      state.weather = intent.tactic === 'attack' ? 'day' : intent.tactic === 'balanced' ? 'dusk' : 'night';
      sounds.click();
    }
    if (intent.confirm || input.isDown('Space')) {
      startKickoff(state, 0);
      state.phase = 'play';
      state.message = 'KICK OFF';
      state.messageTimer = 1.6;
      playSound('whistle');
    }
  } else if (state.phase === 'fulltime' && intent.restart) {
    state = createMatch(Math.floor(Math.random() * 1e9), { weather: state.weather });
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  const intent = buildIntent();
  if (!shot) {
    handleMetaKeys(intent);
    if (state.phase === 'play' || state.phase === 'goal' || state.phase === 'halftime') {
      stepMatch(state, intent, dt);
    }
    for (const name of state.sfx.splice(0)) playSound(name);
  }
  draw(state, ctx);
}

requestAnimationFrame(frame);
