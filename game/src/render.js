// Emberwick rendering: dusk hedge maze, lantern light, explored-map panel, HUD.
// Everything is drawn with canvas paths/gradients — no image assets at all.
import { keyOf } from './maze.js';

export const VIEW = { w: 1280, h: 720, mazeX: 22, mazeY: 88, mazeW: 862, mazeH: 612, sideX: 900, sideW: 358 };
export const fmtTime = ms => {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') + '.' + Math.floor((ms % 1000) / 100);
};
const hash = (x, y, n) => { let v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
export function tileSize(maze) { return Math.min(VIEW.mazeW / maze.w, VIEW.mazeH / maze.h); }
export function mazeOrigin(maze) {
  const t = tileSize(maze);
  return { t, ox: VIEW.mazeX + (VIEW.mazeW - t * maze.w) / 2, oy: VIEW.mazeY + (VIEW.mazeH - t * maze.h) / 2 };
}

function drawBackdrop(ctx, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#171233'); sky.addColorStop(0.45, '#241a4a'); sky.addColorStop(1, '#0d2b2e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (let i = 0; i < 90; i++) { // dusk stars
    const x = hash(i, 3, 1) * VIEW.w, y = hash(i, 7, 2) * 300;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(now / 900 + i));
    ctx.fillStyle = '#ffeec2'; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const moon = ctx.createRadialGradient(1216, 44, 4, 1216, 44, 60);
  moon.addColorStop(0, 'rgba(255,244,200,0.95)'); moon.addColorStop(0.35, 'rgba(255,230,160,0.35)'); moon.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(1216, 44, 60, 0, 7); ctx.fill();
}

function drawTile(ctx, G, x, y, px, py, t, now) {
  const wall = G.maze.grid[y][x] === 1;
  const explored = G.explored.has(keyOf(x, y));
  if (!wall) { // wet flagstone path
    const alt = (x + y) % 2 === 0;
    ctx.fillStyle = alt ? '#3d4a63' : '#35425a'; ctx.fillRect(px, py, t + 0.5, t + 0.5);
    ctx.strokeStyle = 'rgba(12,16,34,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
    if (hash(x, y, 5) > 0.78) { // rain puddle catching lantern light
      ctx.fillStyle = 'rgba(126,200,255,0.30)';
      ctx.beginPath(); ctx.ellipse(px + t * (0.3 + hash(x, y, 6) * 0.4), py + t * 0.62, t * 0.30, t * 0.13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,190,0.35)';
      ctx.beginPath(); ctx.ellipse(px + t * 0.42, py + t * 0.58, t * 0.12, t * 0.045, 0, 0, 7); ctx.fill();
    }
    if (hash(x, y, 8) > 0.86) { ctx.fillStyle = '#7fd08a'; ctx.fillRect(px + t * 0.15, py + t * 0.78, 2, t * 0.16); ctx.fillRect(px + t * 0.8, py + t * 0.72, 2, t * 0.2); }
  } else { // hedge block with depth: shadow lip, leafy top, speckles, occasional bloom
    ctx.fillStyle = '#0a2e26'; ctx.fillRect(px, py + t * 0.16, t + 0.5, t * 0.86);
    const g = ctx.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, '#1f7a55'); g.addColorStop(0.55, '#145c40'); g.addColorStop(1, '#0c3d2c');
    ctx.fillStyle = g; rr(ctx, px + 0.5, py + 0.5, t - 1, t * 0.88, Math.min(6, t * 0.22)); ctx.fill();
    ctx.fillStyle = 'rgba(190,255,205,0.28)'; rr(ctx, px + t * 0.08, py + t * 0.05, t * 0.84, t * 0.16, 5); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(90,220,150,0.5)' : 'rgba(6,40,28,0.55)';
      ctx.beginPath(); ctx.arc(px + t * (0.15 + hash(x, y, i) * 0.7), py + t * (0.18 + hash(y, x, i + 9) * 0.55), Math.max(1.4, t * 0.07), 0, 7); ctx.fill();
    }
    if (hash(x, y, 21) > 0.90) {
      ctx.fillStyle = '#ff9ecb'; ctx.beginPath(); ctx.arc(px + t * 0.68, py + t * 0.3, Math.max(2, t * 0.11), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(px + t * 0.68, py + t * 0.3, Math.max(1, t * 0.045), 0, 7); ctx.fill();
    }
  }
  if (!explored) { ctx.fillStyle = 'rgba(10,8,38,0.46)'; ctx.fillRect(px, py, t + 0.5, t + 0.5); }
}

function drawExit(ctx, G, ox, oy, t, now) {
  const { exit } = G.maze;
  const cx = ox + (exit.x + 0.5) * t, cy = oy + (exit.y + 0.5) * t;
  const pulse = 0.75 + 0.25 * Math.sin(now / 260);
  const beam = ctx.createLinearGradient(cx, cy - t * 3.2, cx, cy);
  beam.addColorStop(0, 'rgba(255,214,110,0)'); beam.addColorStop(1, `rgba(255,214,110,${0.34 * pulse})`);
  ctx.fillStyle = beam; ctx.fillRect(cx - t * 0.34, cy - t * 3.2, t * 0.68, t * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 1.7);
  glow.addColorStop(0, `rgba(255,226,140,${0.85 * pulse})`); glow.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, t * 1.7, 0, 7); ctx.fill();
  // stone arch + swirling portal
  ctx.fillStyle = '#8b93b8'; rr(ctx, cx - t * 0.46, cy - t * 0.52, t * 0.2, t * 1.04, 4); ctx.fill();
  rr(ctx, cx + t * 0.26, cy - t * 0.52, t * 0.2, t * 1.04, 4); ctx.fill();
  rr(ctx, cx - t * 0.5, cy - t * 0.62, t, t * 0.24, 6); ctx.fill();
  const portal = ctx.createRadialGradient(cx, cy, 1, cx, cy, t * 0.42);
  portal.addColorStop(0, G.hasSun ? '#fffbe8' : '#cfd8ff'); portal.addColorStop(0.6, G.hasSun ? '#ffd166' : '#7d8fe0'); portal.addColorStop(1, 'rgba(90,70,200,0.15)');
  ctx.fillStyle = portal; ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.05, t * 0.27, t * 0.42, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.05, t * (0.16 + 0.05 * Math.sin(now / 300)), t * 0.3, now / 1400, 0, 7); ctx.stroke();
  if (!G.hasSun) { // padlock: the Sun Key is worth finding first
    ctx.fillStyle = '#ffd166'; rr(ctx, cx - t * 0.16, cy - t * 0.02, t * 0.32, t * 0.28, 3); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.04, t * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5b3a00'; ctx.beginPath(); ctx.arc(cx, cy + t * 0.12, t * 0.05, 0, 7); ctx.fill();
  }
  const label = G.hasSun ? '★ EXIT OPEN ★' : '🔒 EXIT — FIND SUN KEY';
  const lx2 = Math.max(150, Math.min(760, cx)), ly2 = Math.max(112, cy - t * 0.95);
  ctx.fillStyle = 'rgba(20,14,4,0.82)'; rr(ctx, lx2 - 118, ly2 - 15, 236, 30, 9); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; rr(ctx, lx2 - 118, ly2 - 15, 236, 30, 9); ctx.stroke();
  text(ctx, label, lx2, ly2, 16, '#ffe9a8', 'center', 900);
}

function drawPickup(ctx, kind, cx, cy, t, now) {
  const bob = Math.sin(now / 320 + cx * 0.05) * t * 0.07;
  if (kind === 'gem') {
    const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, t * 0.55);
    glow.addColorStop(0, 'rgba(120,240,255,0.65)'); glow.addColorStop(1, 'rgba(120,240,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = '#63e6ff'; ctx.beginPath();
    ctx.moveTo(cx, cy - t * 0.3 + bob); ctx.lineTo(cx + t * 0.2, cy + bob); ctx.lineTo(cx, cy + t * 0.32 + bob); ctx.lineTo(cx - t * 0.2, cy + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath();
    ctx.moveTo(cx, cy - t * 0.3 + bob); ctx.lineTo(cx + t * 0.1, cy - t * 0.02 + bob); ctx.lineTo(cx - t * 0.1, cy - t * 0.02 + bob); ctx.closePath(); ctx.fill();
  } else { // key: gold ring + teeth (sun = big, moon = small silver-gold)
    const s = kind === 'sun' ? 1 : 0.72, col = kind === 'sun' ? '#ffd166' : '#e8e4ff';
    const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, t * 0.7 * s);
    glow.addColorStop(0, 'rgba(255,209,102,0.7)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.7 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.4, t * 0.1 * s);
    ctx.beginPath(); ctx.arc(cx - t * 0.16 * s, cy + bob, t * 0.17 * s, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - t * 0.02 * s, cy + bob); ctx.lineTo(cx + t * 0.34 * s, cy + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + t * 0.22 * s, cy + bob); ctx.lineTo(cx + t * 0.22 * s, cy + t * 0.16 * s + bob);
    ctx.moveTo(cx + t * 0.34 * s, cy + bob); ctx.lineTo(cx + t * 0.34 * s, cy + t * 0.2 * s + bob); ctx.stroke();
    if (kind === 'sun') text(ctx, 'SUN KEY', cx, cy - t * 0.55, Math.max(11, t * 0.4), '#ffe9a8', 'center', 900);
  }
}

function drawKeeper(ctx, G, ox, oy, t, now) {
  const p = G.player, cx = ox + (p.x + 0.5) * t, cy = oy + (p.y + 0.5) * t;
  const bob = p.moving ? Math.abs(Math.sin(now / 110)) * t * 0.08 : Math.sin(now / 500) * t * 0.02;
  if (G.invulnUntil > now && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.4, t * 0.3, t * 0.11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8e2f4f'; // plum cloak, readable against green hedges
  ctx.beginPath(); ctx.moveTo(cx, cy - t * 0.48 - bob);
  ctx.quadraticCurveTo(cx + t * 0.36, cy - t * 0.1 - bob, cx + t * 0.3, cy + t * 0.42);
  ctx.lineTo(cx - t * 0.3, cy + t * 0.42);
  ctx.quadraticCurveTo(cx - t * 0.36, cy - t * 0.1 - bob, cx, cy - t * 0.48 - bob); ctx.fill();
  ctx.fillStyle = '#c94f6d'; ctx.beginPath(); ctx.arc(cx, cy - t * 0.36 - bob, t * 0.23, 0, 7); ctx.fill(); // hood
  ctx.fillStyle = '#ffe3c2'; ctx.beginPath(); ctx.arc(cx + p.dirX * t * 0.05, cy - t * 0.3 - bob, t * 0.155, 0, 7); ctx.fill();
  ctx.fillStyle = '#33231a';
  ctx.beginPath(); ctx.arc(cx - t * 0.06 + p.dirX * t * 0.05, cy - t * 0.31 - bob, Math.max(1.3, t * 0.032), 0, 7);
  ctx.arc(cx + t * 0.06 + p.dirX * t * 0.05, cy - t * 0.31 - bob, Math.max(1.3, t * 0.032), 0, 7); ctx.fill();
  // lantern in hand
  const lx = cx + (p.dirX >= 0 ? 1 : -1) * t * 0.38, ly = cy + t * 0.08 - bob;
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, t * 1.15);
  lg.addColorStop(0, 'rgba(255,220,140,0.8)'); lg.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, t * 1.15, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2c18'; rr(ctx, lx - t * 0.11, ly - t * 0.16, t * 0.22, t * 0.32, 3); ctx.fill();
  ctx.fillStyle = '#ffd97a'; rr(ctx, lx - t * 0.07, ly - t * 0.11, t * 0.14, t * 0.22, 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWraith(ctx, e, ox, oy, t, now) {
  const cx = ox + (e.x + 0.5) * t, cy = oy + (e.y + 0.5) * t + Math.sin(now / 240 + e.seed) * t * 0.06;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, t * 0.85);
  glow.addColorStop(0, 'rgba(190,120,255,0.5)'); glow.addColorStop(1, 'rgba(140,80,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, t * 0.85, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(64,36,110,0.95)';
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.08, t * 0.3, Math.PI, 0);
  for (let i = 0; i <= 4; i++) ctx.lineTo(cx + t * 0.3 - i * t * 0.15, cy + t * (i % 2 ? 0.2 : 0.42));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5d7a';
  ctx.beginPath(); ctx.arc(cx - t * 0.11, cy - t * 0.12, Math.max(1.8, t * 0.055), 0, 7);
  ctx.arc(cx + t * 0.11, cy - t * 0.12, Math.max(1.8, t * 0.055), 0, 7); ctx.fill();
  if (e.chasing) text(ctx, '!', cx, cy - t * 0.62, Math.max(14, t * 0.55), '#ff8fa3', 'center', 900);
}

function drawHud(ctx, G) {
  ctx.fillStyle = 'rgba(14,10,40,0.88)'; rr(ctx, 14, 10, 1252, 66, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; rr(ctx, 14, 10, 1252, 66, 14); ctx.stroke();
  text(ctx, '🏮 EMBERWICK', 30, 34, 25, '#ffe9a8', 'left', 900);
  text(ctx, 'the drowned hedge maze', 30, 60, 14, '#b9c4ff', 'left', 400);
  const items = [
    ['LEVEL', G.level + ' / 3'], ['⏱ TIME', fmtTime(G.timeMs)], ['👣 STEPS', String(G.steps)],
    ['💎 GEMS', G.gemsGot + '/' + G.gems.length], ['SCORE', String(G.score)],
    ['☀ SUN KEY', G.hasSun ? 'HELD ✓' : 'not yet'], ['🌙 MOON KEYS', String(G.moonKeys)],
  ];
  items.forEach(([label, value], i) => {
    const x = 268 + i * 118;
    text(ctx, label, x, 27, 13, '#9fb2ff', 'left', 700);
    text(ctx, value, x, 54, 23, label.includes('SUN') && G.hasSun ? '#8dff9a' : '#ffffff', 'left', 900);
  });
  text(ctx, '♥'.repeat(Math.max(0, G.hearts)) + '♡'.repeat(Math.max(0, G.maxHearts - G.hearts)), 1246, 43, 27, '#ff7d9c', 'right', 900);
}

function drawSidebar(ctx, G, now) {
  const x = VIEW.sideX, w = VIEW.sideW;
  ctx.fillStyle = 'rgba(14,10,40,0.88)'; rr(ctx, x, 88, w, 612, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(150,170,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, x, 88, w, 612, 14); ctx.stroke();
  text(ctx, '🗺  EXPLORED MAP', x + w / 2, 116, 23, '#ffe9a8', 'center', 900);
  text(ctx, 'fills in as your lantern walks', x + w / 2, 140, 14, '#b9c4ff', 'center', 400);
  // minimap: only explored tiles are inked; the rest is blank parchment-dark
  const mw = w - 36, mh = 300, mt = Math.min(mw / G.maze.w, mh / G.maze.h);
  const mx = x + (w - mt * G.maze.w) / 2, my = 156 + (300 - mt * G.maze.h) / 2;
  ctx.fillStyle = '#191236'; rr(ctx, mx - 6, my - 6, mt * G.maze.w + 12, mt * G.maze.h + 12, 8); ctx.fill();
  for (let ty = 0; ty < G.maze.h; ty++) for (let tx = 0; tx < G.maze.w; tx++) {
    if (!G.explored.has(keyOf(tx, ty))) continue;
    ctx.fillStyle = G.maze.grid[ty][tx] === 1 ? '#1f7a55' : '#8fa3d9';
    ctx.fillRect(mx + tx * mt, my + ty * mt, mt + 0.4, mt + 0.4);
  }
  const dot = (tx, ty, col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx + (tx + 0.5) * mt, my + (ty + 0.5) * mt, r, 0, 7); ctx.fill(); };
  G.gems.forEach(g => { if (!g.taken && G.explored.has(keyOf(g.x, g.y))) dot(g.x, g.y, '#63e6ff', 3); });
  if (!G.sunKey.taken && G.explored.has(keyOf(G.sunKey.x, G.sunKey.y))) dot(G.sunKey.x, G.sunKey.y, '#ffd166', 4.5);
  if (G.explored.has(keyOf(G.maze.exit.x, G.maze.exit.y)) || G.hasSun) {
    dot(G.maze.exit.x, G.maze.exit.y, '#ffe066', 5 + Math.sin(now / 220) * 1.4);
    text(ctx, 'EXIT', mx + (G.maze.exit.x + 0.5) * mt, my + (G.maze.exit.y + 0.5) * mt - 13, 12, '#ffe066', 'center', 900);
  }
  dot(G.player.x, G.player.y, '#ff9f43', 5.5);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(mx + (G.player.x + 0.5) * mt, my + (G.player.y + 0.5) * mt, 5.5, 0, 7); ctx.stroke();
  const pct = Math.round(100 * G.explored.size / (G.maze.w * G.maze.h));
  text(ctx, `explored ${pct}%  •  ● you   ● exit   ● gem`, x + w / 2, 480, 14, '#dfe6ff', 'center', 700);

  const oy = 510;
  text(ctx, '🎯 OBJECTIVE', x + 20, oy, 17, '#ffe9a8', 'left', 900);
  const goal = G.hasSun ? 'Reach the glowing EXIT portal!' : 'Find the ☀ SUN KEY, then reach EXIT.';
  text(ctx, goal, x + 20, oy + 26, 16, '#ffffff', 'left', 700);
  text(ctx, 'Grab 💎 gems. Dodge thorn wraiths 👻.', x + 20, oy + 50, 15, '#c9d4ff', 'left', 400);
  text(ctx, '🌙 keys open bramble gates (shortcuts).', x + 20, oy + 72, 15, '#c9d4ff', 'left', 400);
  ctx.strokeStyle = 'rgba(150,170,255,0.3)'; ctx.beginPath(); ctx.moveTo(x + 20, oy + 92); ctx.lineTo(x + w - 20, oy + 92); ctx.stroke();
  text(ctx, '⌨ WASD / arrows — walk    🖱 click — pathfind', x + w / 2, oy + 112, 14.5, '#dfe6ff', 'center', 700);
  text(ctx, 'P pause   •   R restart level   •   M mute', x + w / 2, oy + 134, 14.5, '#9fb2ff', 'center', 400);
  if (G.bestMs) text(ctx, '🏆 best full run ' + fmtTime(G.bestMs), x + w / 2, oy + 158, 14.5, '#ffe9a8', 'center', 700);
}

export function drawScene(ctx, G, now) {
  drawBackdrop(ctx, now);
  const { t, ox, oy } = mazeOrigin(G.maze);
  ctx.fillStyle = 'rgba(8,20,24,0.9)'; rr(ctx, ox - 10, oy - 10, t * G.maze.w + 20, t * G.maze.h + 20, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 2; rr(ctx, ox - 10, oy - 10, t * G.maze.w + 20, t * G.maze.h + 20, 16); ctx.stroke();
  for (let y = 0; y < G.maze.h; y++) for (let x = 0; x < G.maze.w; x++)
    drawTile(ctx, G, x, y, ox + x * t, oy + y * t, t, now);
  // click-to-move breadcrumb path
  if (G.path && G.path.length > 1) {
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    G.path.forEach((p, i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(ox + (p.x + 0.5) * t, oy + (p.y + 0.5) * t, Math.max(2, t * 0.09), 0, 7); ctx.fill(); } });
  }
  G.gates.forEach(g => { // bramble gate
    if (g.open) return;
    const cx = ox + (g.x + 0.5) * t, cy = oy + (g.y + 0.5) * t;
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(3, t * 0.13);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx - t * 0.45, cy + i * t * 0.24); ctx.quadraticCurveTo(cx, cy + i * t * 0.24 - t * 0.22, cx + t * 0.45, cy + i * t * 0.24); ctx.stroke(); }
    ctx.fillStyle = '#c9d4ff'; ctx.beginPath(); ctx.arc(cx, cy, t * 0.14, 0, 7); ctx.fill();
    text(ctx, '🌙', cx, cy, Math.max(11, t * 0.42), '#fff', 'center');
  });
  G.gems.forEach(g => { if (!g.taken) drawPickup(ctx, 'gem', ox + (g.x + 0.5) * t, oy + (g.y + 0.5) * t, t, now); });
  G.moonPickups.forEach(g => { if (!g.taken) drawPickup(ctx, 'moon', ox + (g.x + 0.5) * t, oy + (g.y + 0.5) * t, t, now); });
  if (!G.sunKey.taken) drawPickup(ctx, 'sun', ox + (G.sunKey.x + 0.5) * t, oy + (G.sunKey.y + 0.5) * t, t, now);
  drawExit(ctx, G, ox, oy, t, now);
  G.enemies.forEach(e => drawWraith(ctx, e, ox, oy, t, now));
  drawKeeper(ctx, G, ox, oy, t, now);
  // lantern darkness: soft radial falloff, maze stays readable at the edges
  const px = ox + (G.player.x + 0.5) * t, py = oy + (G.player.y + 0.5) * t;
  const dark = ctx.createRadialGradient(px, py, t * 2.2, px, py, t * 9);
  dark.addColorStop(0, 'rgba(8,6,34,0)'); dark.addColorStop(1, 'rgba(8,6,34,0.42)');
  ctx.fillStyle = dark; ctx.fillRect(ox - 10, oy - 10, t * G.maze.w + 20, t * G.maze.h + 20);
  G.particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(ox + (p.x + 0.5) * t, oy + (p.y + 0.5) * t, p.r, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  drawHud(ctx, G);
  drawSidebar(ctx, G, now);
  if (G.message && G.messageUntil > now) {
    ctx.fillStyle = 'rgba(14,10,40,0.92)'; rr(ctx, 240, 640, 560, 48, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; rr(ctx, 240, 640, 560, 48, 12); ctx.stroke();
    text(ctx, G.message, 520, 664, 20, '#ffe9a8', 'center', 900);
  }
}

function panel(ctx, w = 680, h = 470) {
  const x = (VIEW.w - w) / 2 - 90, y = (VIEW.h - h) / 2 + 24;
  ctx.fillStyle = 'rgba(12,8,38,0.90)'; rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; rr(ctx, x, y, w, h, 22); ctx.stroke();
  return { x, y, w, h, cx: x + w / 2 };
}
export function drawOverlay(ctx, G, now) {
  if (G.state === 'playing') return;
  ctx.fillStyle = 'rgba(6,4,26,0.45)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (G.state === 'title') {
    const p = panel(ctx, 720, 520);
    text(ctx, '🏮 EMBERWICK 🏮', p.cx, p.y + 62, 58, '#ffe9a8', 'center', 900);
    text(ctx, 'Lantern Keeper of the Drowned Hedge Maze', p.cx, p.y + 108, 21, '#b9c4ff', 'center', 400);
    const lines = [
      '🗺  A new hedge maze every level — your map fills as you walk.',
      '☀  Find the SUN KEY to unlock the glowing EXIT portal.',
      '💎  Pocket gems, spend 🌙 moon keys on bramble shortcuts.',
      '👻  Thorn wraiths hunt your lantern light. Keep your ♥ hearts!',
      '⏱  Every run is timed and every step is counted.',
    ];
    lines.forEach((s, i) => text(ctx, s, p.cx, p.y + 156 + i * 34, 19, '#eef1ff', 'center', 700));
    G.buttons.forEach(b => {
      const hot = b.id === 'start' || b.id === 'diff-' + G.difficulty;
      ctx.fillStyle = hot ? '#ffd166' : 'rgba(70,80,150,0.85)';
      rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, b.id === 'start' ? 26 : 19, hot ? '#3a2400' : '#eef1ff', 'center', 900);
    });
    text(ctx, 'WASD / arrows to walk • click a path to pathfind • P pause', p.cx, p.y + 492, 16, '#9fb2ff', 'center', 400);
  } else if (G.state === 'paused') {
    const p = panel(ctx, 520, 300);
    text(ctx, '⏸ PAUSED', p.cx, p.y + 80, 46, '#ffe9a8', 'center', 900);
    text(ctx, `Level ${G.level}  •  ⏱ ${fmtTime(G.timeMs)}  •  👣 ${G.steps} steps`, p.cx, p.y + 140, 21, '#eef1ff', 'center', 700);
    text(ctx, 'Press P or click to keep walking', p.cx, p.y + 200, 19, '#b9c4ff', 'center', 400);
  } else if (G.state === 'levelComplete' || G.state === 'win' || G.state === 'gameOver') {
    const p = panel(ctx, 680, 500);
    const win = G.state !== 'gameOver';
    text(ctx, G.state === 'win' ? '🏆 YOU ESCAPED EMBERWICK!' : G.state === 'levelComplete' ? `🌟 LEVEL ${G.level} CLEARED!` : '👻 THE WRAITHS GOT YOU', p.cx, p.y + 66, 40, win ? '#8dff9a' : '#ff8fa3', 'center', 900);
    const rows = [
      ['⏱  Time', fmtTime(G.state === 'win' ? G.totalMs : G.timeMs)],
      ['👣  Steps counted', String(G.state === 'win' ? G.totalSteps : G.steps)],
      ['💎  Gems', G.gemsGot + ' / ' + G.gems.length],
      ['🗺  Map explored', Math.round(100 * G.explored.size / (G.maze.w * G.maze.h)) + '%'],
      ['⭐  Score', String(G.score)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, p.cx - 190, p.y + 140 + i * 44, 22, '#b9c4ff', 'left', 700);
      text(ctx, v, p.cx + 190, p.y + 140 + i * 44, 26, '#ffffff', 'right', 900);
    });
    if (G.bestMs) text(ctx, '🏆 best full run ' + fmtTime(G.bestMs), p.cx, p.y + 378, 18, '#ffe9a8', 'center', 700);
    G.buttons.forEach(b => {
      ctx.fillStyle = '#ffd166'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 24, '#3a2400', 'center', 900);
    });
  }
}
