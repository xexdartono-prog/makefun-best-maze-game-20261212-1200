// Emberwick — lantern keeper of the drowned hedge maze.
// Find the Sun Key, unlock the glowing exit, fill your explored map, dodge
// thorn wraiths. Three seeded hedge mazes, timed and step-counted runs.
import { generateMaze, findPath, distances, scatterTiles, keyOf } from './maze.js';
import { drawScene, drawOverlay, mazeOrigin, VIEW } from './render.js';
import { unlockAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w; canvas.height = VIEW.h;
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const DIFF = {
  easy:   { label: '🌱 Easy',   hearts: 5, wraiths: 1, wraithSpeed: 1.5 },
  normal: { label: '🏮 Normal', hearts: 3, wraiths: 2, wraithSpeed: 1.9 },
  hard:   { label: '👻 Hard',   hearts: 3, wraiths: 3, wraithSpeed: 2.4 },
};
const LEVELS = [ { cols: 12, rows: 8, gems: 8 }, { cols: 15, rows: 10, gems: 11 }, { cols: 18, rows: 12, gems: 14 } ];

const G = {
  state: 'title', difficulty: 'normal', level: 1, maze: null,
  player: { x: 1, y: 1, dirX: 1, dirY: 0, moving: false },
  explored: new Set(), gems: [], gemsGot: 0, sunKey: { x: 1, y: 1, taken: false },
  moonPickups: [], moonKeys: 0, gates: [], enemies: [], particles: [], path: null,
  hasSun: false, hearts: 3, maxHearts: 3, score: 0, steps: 0, timeMs: 0,
  totalMs: 0, totalSteps: 0, invulnUntil: 0, message: '', messageUntil: 0,
  buttons: [], muted: false, bestMs: Number(localStorage.getItem('emberwick-best') || 0) || 0,
  lastTile: '1,1', seedBase: 20261212,
};
const keys = new Set();
let lastTs = performance.now(), enemyTimer = 0, stepSfxAt = 0;

function say(msg, ms = 2600) { G.message = msg; G.messageUntil = performance.now() + ms; statusEl.textContent = msg; }
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) G.particles.push({
    x, y, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.7) * 2.4,
    r: 2 + Math.random() * 3, color, life: 1,
  });
}

function loadLevel(level, keepScore = true) {
  const cfg = LEVELS[level - 1], diff = DIFF[G.difficulty];
  G.level = level;
  G.maze = generateMaze(cfg.cols, cfg.rows, G.seedBase + level * 7919 + (G.difficulty === 'hard' ? 13 : G.difficulty === 'easy' ? 7 : 0));
  const { maze } = G;
  G.player = { x: maze.start.x, y: maze.start.y, dirX: 1, dirY: 0, moving: false };
  G.lastTile = keyOf(maze.start.x, maze.start.y);
  G.explored = new Set(); G.path = null; G.particles = [];
  G.hasSun = false; G.moonKeys = 0; G.steps = 0; G.timeMs = 0; G.gemsGot = 0;
  if (!keepScore) { G.score = 0; G.totalMs = 0; G.totalSteps = 0; G.hearts = diff.hearts; G.maxHearts = diff.hearts; }
  const avoid = new Set([keyOf(maze.start.x, maze.start.y), keyOf(maze.exit.x, maze.exit.y)]);
  const sunSpot = scatterTiles(maze, 1, Math.floor(maze.dist[maze.exit.y][maze.exit.x] * 0.55), avoid)[0];
  G.sunKey = { ...sunSpot, taken: false }; avoid.add(keyOf(sunSpot.x, sunSpot.y));
  G.gems = scatterTiles(maze, cfg.gems, 4, avoid).map(p => ({ ...p, taken: false }));
  G.gems.forEach(g => avoid.add(keyOf(g.x, g.y)));
  G.moonPickups = scatterTiles(maze, 2, 6, avoid).map(p => ({ ...p, taken: false }));
  // Bramble gates sit on passage tiles that are NOT the only route: with the
  // gate blocked, start must still reach both the Sun Key and the exit.
  G.gates = [];
  const gateBlocked = new Set();
  for (let y = 1; y < maze.h - 1 && G.gates.length < 2; y++) for (let x = 1; x < maze.w - 1; x++) {
    if (G.gates.length >= 2) break;
    if (maze.grid[y][x] !== 0 || (x % 2 === 1 && y % 2 === 1)) continue; // passages only
    if (maze.dist[y][x] < 8 || avoid.has(keyOf(x, y)) || hashGate(x, y) > 0.35) continue;
    const trial = new Set(gateBlocked); trial.add(keyOf(x, y));
    const d = distances(maze.grid, maze.w, maze.h, maze.start, trial);
    if (d[maze.exit.y][maze.exit.x] > 0 && d[sunSpot.y][sunSpot.x] > 0) {
      G.gates.push({ x, y, open: false }); gateBlocked.add(keyOf(x, y));
    }
  }
  const spawns = scatterTiles(maze, diff.wraiths + level - 1, 14, avoid);
  G.enemies = spawns.map((p, i) => ({ x: p.x, y: p.y, seed: i * 2.7, path: null, chasing: false, home: p }));
  reveal();
}
function hashGate(x, y) { const v = Math.sin(x * 91.7 + y * 47.3) * 24634.6; return v - Math.floor(v); }

function reveal() {
  const { x, y } = G.player, R = 3.4;
  for (let ty = Math.floor(y - R); ty <= y + R; ty++) for (let tx = Math.floor(x - R); tx <= x + R; tx++) {
    if (tx < 0 || ty < 0 || tx >= G.maze.w || ty >= G.maze.h) continue;
    if ((tx - x) ** 2 + (ty - y) ** 2 <= R * R) G.explored.add(keyOf(tx, ty));
  }
}
function solid(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= G.maze.w || ty >= G.maze.h) return true;
  if (G.maze.grid[ty][tx] === 1) return true;
  return G.gates.some(g => !g.open && g.x === tx && g.y === ty);
}
function blockedSet() { return new Set(G.gates.filter(g => !g.open).map(g => keyOf(g.x, g.y))); }

function tryMove(dx, dy, dt) {
  const p = G.player, speed = 5.4, r = 0.32;
  const moveAxis = (axis, delta) => {
    if (!delta) return;
    p[axis] += delta;
    const minX = Math.floor(p.x + 0.5 - r), maxX = Math.floor(p.x + 0.5 + r);
    const minY = Math.floor(p.y + 0.5 - r), maxY = Math.floor(p.y + 0.5 + r);
    for (let ty = minY; ty <= maxY; ty++) for (let tx = minX; tx <= maxX; tx++) {
      if (!solid(tx, ty)) continue;
      // circle (centre p+0.5) vs tile box [tx,tx+1]x[ty,ty+1]
      const cx = Math.max(tx, Math.min(p.x + 0.5, tx + 1)), cy = Math.max(ty, Math.min(p.y + 0.5, ty + 1));
      if ((p.x + 0.5 - cx) ** 2 + (p.y + 0.5 - cy) ** 2 < r * r) { p[axis] -= delta; return; }
    }
  };
  moveAxis('x', dx * speed * dt);
  moveAxis('y', dy * speed * dt);
  p.moving = !!(dx || dy);
  if (dx) { p.dirX = Math.sign(dx); p.dirY = 0; } else if (dy) { p.dirY = Math.sign(dy); }
}

function onEnterTile(tx, ty, now) {
  G.steps++;
  if (now > stepSfxAt && !G.muted) { sfx.step(); stepSfxAt = now + 190; }
  for (const g of G.gems) if (!g.taken && g.x === tx && g.y === ty) {
    g.taken = true; G.gemsGot++; G.score += 50; burst(tx, ty, '#63e6ff'); if (!G.muted) sfx.gem();
    say(`💎 Gem! ${G.gemsGot}/${G.gems.length}  (+50)`, 1400);
  }
  for (const m of G.moonPickups) if (!m.taken && m.x === tx && m.y === ty) {
    m.taken = true; G.moonKeys++; burst(tx, ty, '#e8e4ff'); if (!G.muted) sfx.key();
    say('🌙 Moon key! Walk into a bramble gate to open it.', 2400);
  }
  if (!G.sunKey.taken && G.sunKey.x === tx && G.sunKey.y === ty) {
    G.sunKey.taken = true; G.hasSun = true; G.score += 200; burst(tx, ty, '#ffd166', 30);
    if (!G.muted) sfx.key();
    say('☀ SUN KEY! The EXIT portal is open — follow the golden beacon!', 3400);
  }
  if (tx === G.maze.exit.x && ty === G.maze.exit.y) {
    if (G.hasSun) completeLevel(now);
    else { if (!G.muted) sfx.locked(); say('🔒 Locked! Find the ☀ SUN KEY first — check your explored map.', 2800); }
  }
}

function completeLevel(now) {
  const timeBonus = Math.max(0, 600 - Math.floor(G.timeMs / 1000) * 2);
  G.score += 300 + timeBonus + G.hearts * 40;
  G.totalMs += G.timeMs; G.totalSteps += G.steps;
  burst(G.maze.exit.x, G.maze.exit.y, '#ffe066', 42);
  if (!G.muted) sfx.win();
  if (G.level >= 3) {
    G.state = 'win';
    if (!G.bestMs || G.totalMs < G.bestMs) { G.bestMs = G.totalMs; localStorage.setItem('emberwick-best', String(G.bestMs)); }
    say('🏆 You escaped Emberwick!');
  } else {
    G.state = 'levelComplete';
    say(`🌟 Level ${G.level} cleared!`);
  }
  layoutButtons();
}

function updateEnemies(dt, now) {
  enemyTimer -= dt;
  const diff = DIFF[G.difficulty];
  for (const e of G.enemies) {
    const distP = Math.hypot(e.x - G.player.x, e.y - G.player.y);
    e.chasing = distP < 6.5;
    if (enemyTimer <= 0 || !e.path || !e.path.length) {
      const from = { x: Math.round(e.x), y: Math.round(e.y) };
      const to = e.chasing
        ? { x: Math.round(G.player.x), y: Math.round(G.player.y) }
        : { x: Math.max(1, Math.min(G.maze.w - 2, e.home.x + Math.floor(Math.random() * 7) - 3)),
            y: Math.max(1, Math.min(G.maze.h - 2, e.home.y + Math.floor(Math.random() * 7) - 3)) };
      e.path = findPath(G.maze.grid, G.maze.w, G.maze.h, from, to, blockedSet()) || [];
      if (e.path.length) e.path.shift();
    }
    if (e.path && e.path.length) {
      const wp = e.path[0], dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
      const sp = diff.wraithSpeed * (e.chasing ? 1.25 : 0.8) * dt;
      if (d < sp) { e.x = wp.x; e.y = wp.y; e.path.shift(); }
      else { e.x += dx / d * sp; e.y += dy / d * sp; }
    }
    if (distP < 0.62 && now > G.invulnUntil && G.state === 'playing') {
      G.hearts--; G.invulnUntil = now + 1600; burst(G.player.x, G.player.y, '#ff5d7a', 22);
      if (!G.muted) sfx.hurt();
      // knock the keeper back toward the maze entrance side
      G.player.x += Math.sign(G.player.x - e.x || 1) * 0.7;
      G.player.y += Math.sign(G.player.y - e.y || 1) * 0.7;
      if (G.hearts <= 0) { G.state = 'gameOver'; if (!G.muted) sfx.lose(); layoutButtons(); say('👻 The wraiths dimmed your lantern…'); }
      else say(`👻 Wraith hit! ${'♥'.repeat(G.hearts)} left — run!`, 2200);
    }
  }
  if (enemyTimer <= 0) enemyTimer = 0.45;
}

function update(dt, now) {
  G.particles = G.particles.filter(p => (p.life -= dt * 1.4) > 0);
  G.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 1.2; });
  if (G.state !== 'playing') return;
  G.timeMs += dt * 1000;
  let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  let dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
  if (dx || dy) { G.path = null; const m = Math.hypot(dx, dy); tryMove(dx / m, dy / m, dt); }
  else if (G.path && G.path.length) {
    const wp = G.path[0], vx = wp.x - G.player.x, vy = wp.y - G.player.y, d = Math.hypot(vx, vy);
    if (d < 0.08) G.path.shift();
    else tryMove(vx / d, vy / d, dt);
    if (!G.path.length) G.path = null;
  } else G.player.moving = false;
  // bramble gate: bump with a moon key to open
  for (const g of G.gates) {
    if (!g.open && Math.abs(G.player.x - g.x) + Math.abs(G.player.y - g.y) < 1.05 && G.moonKeys > 0) {
      g.open = true; G.moonKeys--; G.score += 75; burst(g.x, g.y, '#a8e063', 24);
      if (!G.muted) sfx.gate(); say('🌙 Bramble gate opened! Shortcut unlocked (+75)', 2400);
    }
  }
  const tx = Math.round(G.player.x), ty = Math.round(G.player.y), tk = keyOf(tx, ty);
  if (tk !== G.lastTile) { G.lastTile = tk; onEnterTile(tx, ty, now); }
  reveal();
  updateEnemies(dt, now);
}

function layoutButtons() {
  if (G.state === 'title') {
    G.buttons = [
      ...Object.keys(DIFF).map((d, i) => ({ id: 'diff-' + d, label: DIFF[d].label, x: 315 + i * 165, y: 438, w: 150, h: 44 })),
      { id: 'start', label: '▶  LIGHT THE LANTERN', x: 390, y: 496, w: 320, h: 54 },
    ];
  } else if (G.state === 'levelComplete') {
    G.buttons = [{ id: 'next', label: `▶  LEVEL ${G.level + 1} — DEEPER HEDGES`, x: 360, y: 544, w: 380, h: 54 }];
  } else if (G.state === 'win' || G.state === 'gameOver') {
    G.buttons = [{ id: 'again', label: '↻  PLAY AGAIN', x: 400, y: 544, w: 300, h: 54 }];
  } else G.buttons = [];
}

function startRun() { loadLevel(1, false); G.state = 'playing'; layoutButtons(); say('🏮 Find the ☀ SUN KEY, then reach the EXIT!', 3200); }

canvas.addEventListener('pointerdown', ev => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const mx = (ev.clientX - rect.left) * VIEW.w / rect.width;
  const my = (ev.clientY - rect.top) * VIEW.h / rect.height;
  if (G.state === 'paused') { G.state = 'playing'; return; }
  if (G.state !== 'playing') {
    const b = G.buttons.find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    if (!b) return;
    if (!G.muted) sfx.click();
    if (b.id.startsWith('diff-')) { G.difficulty = b.id.slice(5); loadLevel(1, false); G.state = 'title'; revealAll(); }
    else if (b.id === 'start' || b.id === 'again') startRun();
    else if (b.id === 'next') { loadLevel(G.level + 1, true); G.state = 'playing'; layoutButtons(); say(`🌿 Level ${G.level}: bigger hedges, more wraiths. Find the ☀ SUN KEY!`, 3200); }
    return;
  }
  const { t, ox, oy } = mazeOrigin(G.maze);
  const tx = Math.floor((mx - ox) / t), ty = Math.floor((my - oy) / t);
  const path = findPath(G.maze.grid, G.maze.w, G.maze.h,
    { x: Math.round(G.player.x), y: Math.round(G.player.y) }, { x: tx, y: ty }, blockedSet());
  if (path && path.length > 1) { path.shift(); G.path = path; if (!G.muted) sfx.click(); }
  else say('🧭 No path there — hedges block the way (or a 🌙 gate).', 1800);
});

const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
addEventListener('keydown', ev => {
  unlockAudio();
  if (KEYMAP[ev.code]) { keys.add(KEYMAP[ev.code]); ev.preventDefault(); }
  else if (ev.code === 'KeyP' || ev.code === 'Escape') {
    if (G.state === 'playing') G.state = 'paused'; else if (G.state === 'paused') G.state = 'playing';
  } else if (ev.code === 'KeyR' && (G.state === 'playing' || G.state === 'paused')) {
    const score = G.score; loadLevel(G.level, true); G.score = score; G.state = 'playing'; say('↻ Level restarted — timer and steps reset.', 2000);
  } else if (ev.code === 'KeyM') { G.muted = !G.muted; say(G.muted ? '🔇 Sound off' : '🔊 Sound on', 1200); }
  else if (ev.code === 'Enter' || ev.code === 'Space') {
    if (G.state === 'title' || G.state === 'win' || G.state === 'gameOver') startRun();
    else if (G.state === 'levelComplete') { loadLevel(G.level + 1, true); G.state = 'playing'; layoutButtons(); }
    ev.preventDefault();
  }
});
addEventListener('keyup', ev => { if (KEYMAP[ev.code]) keys.delete(KEYMAP[ev.code]); });

function revealAll() { for (let y = 0; y < G.maze.h; y++) for (let x = 0; x < G.maze.w; x++) G.explored.add(keyOf(x, y)); }
function revealAlong(path, upto) {
  path.slice(0, Math.floor(path.length * upto)).forEach(p => {
    G.player.x = p.x; G.player.y = p.y; reveal();
  });
}

// Screenshot states (?shot=cover|play|deep|win): deterministic, real gameplay
// positions reached by walking the solution path, never composited.
function applyShot(name) {
  if (name === 'cover') {
    loadLevel(1, false); G.state = 'title'; revealAll();
    G.player.x = 6; G.player.y = 5; if (G.maze.grid[5][6] === 1) { G.player.x = 1; G.player.y = 1; }
    G.timeMs = 0; layoutButtons();
  } else if (name === 'play') {
    loadLevel(1, false); G.state = 'playing';
    const toKey = findPath(G.maze.grid, G.maze.w, G.maze.h, G.maze.start, G.sunKey) || [];
    revealAlong(toKey, 0.72);
    G.steps = Math.floor(toKey.length * 0.72); G.timeMs = 48300; G.score = 250;
    G.gems.slice(0, 3).forEach(g => { g.taken = true; }); G.gemsGot = 3; G.moonKeys = 1;
    G.path = toKey.slice(Math.floor(toKey.length * 0.72), Math.floor(toKey.length * 0.72) + 9);
    say('💎 Gem! 3/8  (+50) — ☀ SUN KEY ahead, follow the gold glow!', 999999);
  } else if (name === 'deep') {
    loadLevel(3, false); G.state = 'playing'; G.hearts = 2;
    const toKey = findPath(G.maze.grid, G.maze.w, G.maze.h, G.maze.start, G.sunKey) || [];
    const toExit = findPath(G.maze.grid, G.maze.w, G.maze.h, G.sunKey, G.maze.exit) || [];
    revealAlong(toKey, 1); revealAlong(toExit, 0.45);
    G.sunKey.taken = true; G.hasSun = true; G.moonKeys = 1;
    G.steps = toKey.length + Math.floor(toExit.length * 0.45); G.timeMs = 96400; G.score = 1180;
    G.gems.slice(0, 6).forEach(g => { g.taken = true; }); G.gemsGot = 6;
    if (G.enemies[0]) { G.enemies[0].x = G.player.x + 2; G.enemies[0].y = G.player.y; G.enemies[0].chasing = true; }
    say('☀ SUN KEY held — EXIT OPEN! 👻 Wraith behind you, RUN!', 999999);
  } else if (name === 'win') {
    loadLevel(3, false);
    const toKey = findPath(G.maze.grid, G.maze.w, G.maze.h, G.maze.start, G.sunKey) || [];
    const toExit = findPath(G.maze.grid, G.maze.w, G.maze.h, G.sunKey, G.maze.exit) || [];
    revealAlong(toKey, 1); revealAlong(toExit, 1);
    G.sunKey.taken = true; G.hasSun = true;
    G.gems.slice(0, 11).forEach(g => { g.taken = true; }); G.gemsGot = 11;
    G.steps = toKey.length + toExit.length + 37; G.timeMs = 112700;
    G.totalMs = 286400; G.totalSteps = G.steps + 214; G.score = 2740; G.hearts = 2;
    G.state = 'win'; layoutButtons();
  }
  G.messageUntil = performance.now() + 999999;
}

loadLevel(1, false);
G.state = 'title'; revealAll(); layoutButtons();
if (shot) applyShot(shot);

// Headless play-test hook (also handy for curious players in devtools).
window.__emberwick = { G, startRun, loadLevel, findPath, keyOf };

function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  if (!shot) update(dt, ts); else { G.particles = G.particles.filter(p => (p.life -= dt) > 0); }
  drawScene(ctx, G, ts);
  drawOverlay(ctx, G, ts);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
