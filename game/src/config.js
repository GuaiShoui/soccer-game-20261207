// Pocket Cup — tunables and palettes. One place for every number the game plays by.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const PITCH = { x: 70, y: 96, w: 1140, h: 528 };
export const GOAL_HALF = 62;
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 46;
export const HALF_SECONDS = 75;

export const PLAYER_R = 15;
export const BALL_R = 9;

export const TEAMS = [
  { name: 'Azure', short: 'AZR', kit: '#2f6df6', trim: '#cfe0ff', dark: '#173f9e' },
  { name: 'Coral', short: 'CRL', kit: '#ff5a3c', trim: '#ffd9cd', dark: '#a92c14' },
];

export const WEATHERS = {
  day: {
    label: 'Day',
    skyTop: '#79c4f2', skyBottom: '#d8f0fc', stand: '#2e4d75',
    pitchA: '#3da33d', pitchB: '#359636', line: 'rgba(255,255,255,0.92)',
    flood: 0, board: '#123a6b',
  },
  dusk: {
    label: 'Sunset',
    skyTop: '#ff9a5c', skyBottom: '#ffd9a0', stand: '#54354e',
    pitchA: '#3a8f3a', pitchB: '#337f33', line: 'rgba(255,255,255,0.88)',
    flood: 0.3, board: '#5c2333',
  },
  night: {
    label: 'Night',
    skyTop: '#0a0f2e', skyBottom: '#1e2c55', stand: '#0e1526',
    pitchA: '#2f8a33', pitchB: '#2a7d2e', line: 'rgba(255,255,255,0.92)',
    flood: 0.85, board: '#0c1f3d',
  },
};

export const TACTICS = {
  attack: { label: 'Attack', hint: 'Press high, shoot early', push: 95, shootRange: 300, pressers: 3 },
  balanced: { label: 'Balanced', hint: 'Hold shape, pick moments', push: 0, shootRange: 230, pressers: 2 },
  defend: { label: 'Defend', hint: 'Sit deep, protect the lead', push: -75, shootRange: 195, pressers: 1 },
};

export const MOMENTUM_PASS = 12;
export const MOMENTUM_TACKLE = 15;
export const MOMENTUM_INTERCEPT = 15;
