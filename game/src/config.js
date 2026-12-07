// Pocket Cup — every tuning number and colour in one place.
// The pitch is a fixed 960x600 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const PITCH = { width: 960, height: 600, margin: 46 };
export const GOAL = { width: 16, height: 130, depth: 10 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 235,
  sprintSpeed: 320,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  kickPower: 560,
  passPower: 430,
  tackleRange: 30,
};

export const BALL = {
  radius: 8,
  friction: 0.985,
  stopSpeed: 6,
  maxSpeed: 980,
  postBounce: 0.62,
};

/** Real seconds per half; the clock shows 45 game-minutes per half. */
export const HALF_SECONDS = 75;
export const HALF_MINUTES = 45;

export const TACTICS = {
  attack: { label: 'Attack', press: 1.25, pushUp: 34, shootRange: 300, risk: 0.85 },
  balanced: { label: 'Balanced', press: 1.0, pushUp: 0, shootRange: 260, risk: 0.6 },
  defend: { label: 'Defend', press: 0.8, pushUp: -34, shootRange: 220, risk: 0.4 },
};

export const WEATHERS = {
  day: {
    label: 'Day', sky: '#7ec8f7', stand: '#5b7fa6', crowdA: '#f5f5f7', crowdB: '#ffd60a',
    pitchA: '#3da35d', pitchB: '#359551', line: '#f5f5f7', glow: 0,
  },
  dusk: {
    label: 'Sunset', sky: '#ff9a62', stand: '#6b4a63', crowdA: '#ffe9c9', crowdB: '#ff5e7a',
    pitchA: '#3a9a58', pitchB: '#328e4e', line: '#fff3e0', glow: 0.35,
  },
  night: {
    label: 'Night', sky: '#101a33', stand: '#232c4a', crowdA: '#dfe6ff', crowdB: '#7dd3fc',
    pitchA: '#2f8a4e', pitchB: '#2a7f47', line: '#e8f2ff', glow: 0.8,
  },
};

export const TEAMS = {
  azure: {
    name: 'Azure', short: 'AZU', kit: '#0071e3', kitAlt: '#ffffff', trim: '#ffffff',
    skin: ['#f2c89b', '#c98d5f', '#8a5a3b'], socks: '#005bb5',
  },
  coral: {
    name: 'Coral', short: 'COR', kit: '#ff5a3c', kitAlt: '#ffffff', trim: '#ffffff',
    skin: ['#f2c89b', '#c98d5f', '#8a5a3b'], socks: '#c73e28',
  },
};

export const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';

export const PALETTE = {
  page: '#f5f5f7',
  card: '#ffffff',
  ink: '#1d1d1f',
  muted: '#6e6e73',
  accent: '#0071e3',
  gold: '#f5a623',
  danger: '#ff3b30',
  good: '#34c759',
  panel: 'rgba(255,255,255,0.92)',
};
