// Pocket Cup — everything the eye sees: the pitch, the stands and crowd, the
// players, the ball, the Apple-clean scoreboard and the menu screens. No
// images are loaded; every mark is drawn.
import { BALL, FONT, GOAL, PALETTE, PITCH, TEAMS, WEATHERS } from './config.js';
import { clamp } from './random.js';
import { clockText } from './world.js';
import { makeRng } from './random.js';

const W = PITCH.width;
const H = PITCH.height;

// A fixed crowd: the same dots every frame, so screenshots are stable.
const CROWD = (() => {
  const rng = makeRng(20261207);
  const dots = [];
  for (let i = 0; i < 420; i += 1) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) { x = 8 + rng() * (W - 16); y = 6 + rng() * 30; }
    else if (side === 1) { x = 8 + rng() * (W - 16); y = H - 36 + rng() * 30; }
    else if (side === 2) { x = 6 + rng() * 26; y = 44 + rng() * (H - 88); }
    else { x = W - 32 + rng() * 26; y = 44 + rng() * (H - 88); }
    dots.push({ x, y, c: rng() < 0.5 ? 0 : 1, ph: rng() * Math.PI * 2, s: 2.2 + rng() * 1.8 });
  }
  return dots;
})();

const confetti = [];
let confettiSeed = 12345;
export function celebrate(x, y, team) {
  // Seeded, so the same celebration renders the same confetti every time.
  const rng = makeRng(confettiSeed);
  confettiSeed += 1;
  const colors = team === 'azure' ? ['#0071e3', '#ffffff', '#7dd3fc'] : ['#ff5a3c', '#ffffff', '#ffd60a'];
  for (let i = 0; i < 90; i += 1) {
    confetti.push({
      x, y: y - 20,
      vx: (rng() - 0.5) * 420, vy: -120 - rng() * 260,
      g: 520, life: 1.4 + rng() * 0.8, t: 0,
      c: colors[i % colors.length], s: 3 + rng() * 4, rot: rng() * Math.PI,
    });
  }
}

function updateConfetti(dt) {
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const p = confetti[i];
    p.t += dt;
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += dt * 6;
    if (p.t > p.life || p.y > H + 20) confetti.splice(i, 1);
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, weather, time, excited) {
  ctx.fillStyle = weather.sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = weather.stand;
  ctx.fillRect(0, 0, W, PITCH.margin - 6);
  ctx.fillRect(0, H - PITCH.margin + 6, W, PITCH.margin - 6);
  ctx.fillRect(0, PITCH.margin - 6, PITCH.margin - 6, H - 2 * (PITCH.margin - 6));
  ctx.fillRect(W - PITCH.margin + 6, PITCH.margin - 6, PITCH.margin - 6, H - 2 * (PITCH.margin - 6));
  // Floodlights at dusk and night.
  if (weather.glow > 0) {
    for (const [lx, ly] of [[70, 14], [W - 70, 14], [70, H - 14], [W - 70, H - 14]]) {
      const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 90);
      g.addColorStop(0, `rgba(255,244,200,${0.5 * weather.glow})`);
      g.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 90, ly - 90, 180, 180);
    }
  }
  for (const d of CROWD) {
    const bounce = excited ? Math.abs(Math.sin(time * 9 + d.ph)) * 5 : Math.sin(time * 1.4 + d.ph) * 0.7;
    ctx.fillStyle = d.c === 0 ? weather.crowdA : weather.crowdB;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hoardings with the game's name.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P O C K E T   C U P', W / 2, PITCH.margin - 22);
  ctx.fillText('P O C K E T   C U P', W / 2, H - PITCH.margin + 24);
}

function drawPitch(ctx, weather) {
  const m = PITCH.margin;
  const pw = W - 2 * m;
  const ph = H - 2 * m;
  ctx.fillStyle = weather.pitchA;
  ctx.fillRect(m, m, pw, ph);
  // Mowing stripes.
  ctx.fillStyle = weather.pitchB;
  for (let i = 0; i < 8; i += 1) {
    if (i % 2 === 0) ctx.fillRect(m + (i * pw) / 8, m, pw / 8, ph);
  }
  ctx.strokeStyle = weather.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.9;
  ctx.strokeRect(m, m, pw, ph);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(W / 2, m);
  ctx.lineTo(W / 2, m + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = weather.line;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and spots.
  for (const left of [true, false]) {
    const bx = left ? m : W - m - 118;
    ctx.strokeRect(bx, H / 2 - 108, 118, 216);
    ctx.strokeRect(left ? m : W - m - 44, H / 2 - 58, 44, 116);
    ctx.beginPath();
    ctx.arc(left ? m + 82 : W - m - 82, H / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[m, m, 0], [W - m, m, Math.PI / 2], [W - m, H - m, Math.PI], [m, H - m, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGoal(ctx, side) {
  const cy = H / 2;
  const x = side === 'left' ? PITCH.margin : W - PITCH.margin;
  const top = cy - GOAL.height / 2;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(side === 'left' ? x - GOAL.depth : x, top, GOAL.depth, GOAL.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(side === 'left' ? x - GOAL.depth : x, top + (GOAL.height * i) / 5);
    ctx.lineTo(side === 'left' ? x : x + GOAL.depth, top + (GOAL.height * i) / 5);
    ctx.stroke();
  }
  // Frame and posts.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(side === 'left' ? x - GOAL.depth : x + GOAL.depth, top);
  ctx.lineTo(side === 'left' ? x - GOAL.depth : x + GOAL.depth, top + GOAL.height);
  ctx.lineTo(x, top + GOAL.height);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, top, 5, 0, Math.PI * 2);
  ctx.arc(x, top + GOAL.height, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + p.radius * 0.75, p.radius * 0.95, p.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled marker.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.radius - 14);
    ctx.lineTo(p.x - 6, p.y - p.radius - 22);
    ctx.lineTo(p.x + 6, p.y - p.radius - 22);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  if (p.role === 'GK') {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius - 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.facing) * (p.radius - 2), p.y + Math.sin(p.facing) * (p.radius - 2));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Stamina ring under the controlled player.
  if (p.controlled) {
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, p.x - w / 2, p.y + p.radius + 7, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? PALETTE.good : PALETTE.danger;
    rr(ctx, p.x - w / 2, p.y + p.radius + 7, (w * p.stamina) / 100, 5, 2.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball, time) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail on a hard shot.
  if (speed > 520 && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  const lift = ball.z * 0.45;
  const scale = 1 + ball.z * 0.0012;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius * 0.7, BALL.radius * (1 - ball.z * 0.0006), BALL.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d7d7db';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagons that turn as the ball rolls.
  const rot = ball.x * 0.03 + time * 0.4;
  ctx.fillStyle = '#1d1d1f';
  for (let i = 0; i < 5; i += 1) {
    const a = rot + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 4.6 * scale, by + Math.sin(a) * 4.6 * scale, 1.7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, world) {
  const w = 300;
  const h = 44;
  const x = W / 2 - w / 2;
  const y = 10;
  ctx.fillStyle = PALETTE.panel;
  ctx.shadowColor = 'rgba(0,0,0,0.18)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.azure.kit;
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText('AZU', x + 42, y + h / 2 + 1);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(`${world.score.azure}  —  ${world.score.coral}`, x + w / 2, y + h / 2);
  ctx.fillStyle = TEAMS.coral.kit;
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText('COR', x + w - 42, y + h / 2 + 1);
  ctx.font = `600 12px ${FONT}`;
  // A white pill behind the clock line so it reads over the pitch.
  const label = `${clockText(world)}  ·  ${world.half === 1 ? '1st half' : '2nd half'}`;
  const lw = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  rr(ctx, x + w / 2 - lw / 2, y + h + 3, lw, 18, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, x + w / 2, y + h + 12);
}

function drawMeters(ctx, world) {
  // Momentum, bottom left.
  const x = 16;
  const y = H - 52;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.15)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  rr(ctx, x, y, 210, 38, 10);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(world.powerReady ? '⚡ THUNDER SHOT READY' : 'MOMENTUM', x + 10, y + 11);
  const bw = 190;
  ctx.fillStyle = '#e5e5ea';
  rr(ctx, x + 10, y + 22, bw, 7, 3.5);
  ctx.fill();
  const frac = world.powerReady ? 1 : world.momentum / 100;
  ctx.fillStyle = world.powerReady ? PALETTE.gold : PALETTE.accent;
  if (frac > 0) {
    rr(ctx, x + 10, y + 22, Math.max(7, bw * frac), 7, 3.5);
    ctx.fill();
  }
  // Shot charge, above the ball.
  if (world.charging && world.controlled) {
    const p = world.controlled;
    const cw = 52;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, p.x - cw / 2, p.y - p.radius - 34, cw, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = world.shotCharge > 0.85 && world.powerReady ? PALETTE.gold : '#ffffff';
    rr(ctx, p.x - cw / 2, p.y - p.radius - 34, cw * world.shotCharge, 7, 3.5);
    ctx.fill();
  }
  // Hint, bottom right.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, W - 226, y, 210, 38, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Space shoot · X pass', W - 216, y + 12);
  ctx.fillText('C chip · Shift sprint · Q switch', W - 216, y + 27);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(10,16,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 92, 660, 416);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText('POCKET CUP', W / 2, 168);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 17px ${FONT}`;
  ctx.fillText('5-a-side arcade soccer — two 75-second halves, first whistle to full time', W / 2, 200);
  // Weather cards.
  const cards = [
    { key: 'day', label: '☀️ Day', sub: 'Bright and fast' },
    { key: 'dusk', label: '🌇 Sunset', sub: 'Golden hour glow' },
    { key: 'night', label: '🌙 Night', sub: 'Under the lights' },
  ];
  cards.forEach((c, i) => {
    const cx = W / 2 - 300 + i * 205;
    const cy = 232;
    const selected = world.weatherPick === c.key;
    ctx.fillStyle = selected ? PALETTE.accent : '#f5f5f7';
    rr(ctx, cx, cy, 190, 96, 14);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      rr(ctx, cx + 3, cy + 3, 184, 90, 12);
      ctx.stroke();
    }
    ctx.fillStyle = selected ? '#ffffff' : PALETTE.ink;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(c.label, cx + 95, cy + 30);
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.85)' : PALETTE.muted;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(c.sub, cx + 95, cy + 54);
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.85)' : PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`Press ${i + 1}`, cx + 95, cy + 80);
  });
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('Move  WASD / Arrows      Shoot  Space (hold to charge)      Pass  X      Chip  C', W / 2, 356);
  ctx.fillText('Sprint  Shift      Switch player  Q      Click the pitch to pass toward it', W / 2, 380);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Complete passes to fill Momentum — a full meter arms the Thunder Shot.', W / 2, 410);
  ctx.fillText('At half time, pick a tactic: Attack, Balanced or Defend.', W / 2, 432);
  // Pulsing kick-off button.
  const pulse = 1 + Math.sin(time * 4) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 472);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.accent;
  rr(ctx, -110, -20, 220, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 16px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('KICK OFF  ›', 0, 1);
  ctx.restore();
}

function drawHalftime(ctx, world) {
  ctx.fillStyle = 'rgba(10,16,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 110, 660, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('HALF TIME', W / 2, 172);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(`Azure ${world.score.azure} — ${world.score.coral} Coral`, W / 2, 210);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText('Pick your second-half tactic — it changes how your team plays.', W / 2, 238);
  const cards = [
    { key: 'attack', label: '⚔️ Attack', sub: 'Press high, shoot early', n: '1' },
    { key: 'balanced', label: '⚖️ Balanced', sub: 'Hold the shape', n: '2' },
    { key: 'defend', label: '🛡️ Defend', sub: 'Sit deep, protect the lead', n: '3' },
  ];
  cards.forEach((c, i) => {
    const cx = W / 2 - 300 + i * 205;
    const cy = 262;
    const selected = world.tactics.azure === c.key;
    ctx.fillStyle = selected ? PALETTE.accent : '#f5f5f7';
    rr(ctx, cx, cy, 190, 96, 14);
    ctx.fill();
    ctx.fillStyle = selected ? '#ffffff' : PALETTE.ink;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(c.label, cx + 95, cy + 34);
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.85)' : PALETTE.muted;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(c.sub, cx + 95, cy + 60);
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.85)' : PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`Press ${c.n}`, cx + 95, cy + 82);
  });
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Press Enter to start the second half ›', W / 2, 424);
}

function drawFulltime(ctx, world) {
  ctx.fillStyle = 'rgba(10,16,32,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 120, 600, 360);
  ctx.textAlign = 'center';
  const title = world.winner === 'azure' ? 'AZURE WIN! 🏆' : world.winner === 'coral' ? 'CORAL WIN' : 'DRAW';
  ctx.fillStyle = world.winner === 'azure' ? PALETTE.accent : PALETTE.ink;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(title, W / 2, 186);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`Azure ${world.score.azure} — ${world.score.coral} Coral`, W / 2, 234);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 15px ${FONT}`;
  const line = world.winner === 'draw'
    ? 'Honours even — a replay would settle it.'
    : world.winner === 'azure'
      ? 'The cup is yours. The crowd is still singing.'
      : 'Coral take it this time. Run it back.';
  ctx.fillText(line, W / 2, 266);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`Shots  ${world.shots.azure} — ${world.shots.coral}      Passes completed  ${world.passes.completed}      Tackles  ${world.tackles.azure}`, W / 2, 312);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Press R to play again', W / 2, 380);
}

function drawGoalBanner(ctx, world) {
  const t = clamp(world.phaseT / 0.35, 0, 1);
  const pop = 1 + (1 - t) * 0.25;
  ctx.save();
  ctx.translate(W / 2, 218);
  ctx.scale(pop, pop);
  ctx.globalAlpha = t;
  ctx.textAlign = 'center';
  ctx.font = `800 84px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = world.banner && world.banner.team === 'azure' ? PALETTE.accent : TEAMS.coral.kit;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  if (world.banner) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `600 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(world.banner.sub, W / 2, 268);
  }
}

/** Draw one frame. `time` is seconds since boot, for idle animation. */
export function draw(ctx, world, time) {
  const weather = WEATHERS[world.weather];
  updateConfetti(1 / 60);
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  const excited = world.phase === 'goal';
  drawStands(ctx, weather, time, excited);
  drawPitch(ctx, weather);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  // Ball under players when it is on the ground, over them when chipped.
  const ballHigh = world.ball.z > 24;
  if (!ballHigh) drawBall(ctx, world.ball, time);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, time);
  if (ballHigh) drawBall(ctx, world.ball, time);
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
    ctx.restore();
  }
  ctx.restore();
  if (world.phase === 'play' || world.phase === 'goal') {
    drawScoreboard(ctx, world);
    drawMeters(ctx, world);
  }
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world, time);
  if (world.phase === 'halftime') drawHalftime(ctx, world);
  if (world.phase === 'fulltime') drawFulltime(ctx, world);
}
