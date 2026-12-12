// Emberwick maze generation: seeded hedges, farthest-exit search, BFS paths.
// A maze is a tile grid: 1 = hedge wall, 0 = walkable path. Cells live on odd
// coordinates; passages are carved between them, then a few extra walls are
// knocked through ("braiding") so runs have loops and shortcuts, not one answer.

export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const keyOf = (x, y) => x + ',' + y;

/** Generate a maze of cols x rows cells. Returns {grid, w, h, start, exit, dist}. */
export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const w = cols * 2 + 1, h = rows * 2 + 1;
  const grid = Array.from({ length: h }, () => new Array(w).fill(1));
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true; grid[1][1] = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny][nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    grid[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = 0;           // knock the hedge between
    grid[(cy + dy) * 2 + 1][(cx + dx) * 2 + 1] = 0;       // open the next cell
    seen[cy + dy][cx + dx] = true;
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: open ~9% of interior walls that separate two paths, making loops.
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y][x] !== 1) continue;
    const horiz = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
    const vert = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
    if ((horiz || vert) && rng() < 0.09) grid[y][x] = 0;
  }
  const start = { x: 1, y: 1 };
  const dist = distances(grid, w, h, start);
  let exit = start, best = -1;
  for (let y = 1; y < h; y += 2) for (let x = 1; x < w; x += 2) {
    if (dist[y][x] > best) { best = dist[y][x]; exit = { x, y }; }
  }
  return { grid, w, h, start, exit, dist, rng };
}

/** BFS distance field over walkable tiles; -1 where unreachable. */
export function distances(grid, w, h, from, blocked = null) {
  const dist = Array.from({ length: h }, () => new Array(w).fill(-1));
  const queue = [[from.x, from.y]]; dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (grid[ny][nx] === 1 || dist[ny][nx] !== -1) continue;
      if (blocked && blocked.has(keyOf(nx, ny))) continue;
      dist[ny][nx] = dist[y][x] + 1; queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest tile path from `from` to `to` (inclusive), or null. */
export function findPath(grid, w, h, from, to, blocked = null) {
  if (to.x < 0 || to.y < 0 || to.x >= w || to.y >= h || grid[to.y][to.x] === 1) return null;
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [[from.x, from.y]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === to.x && y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = keyOf(nx, ny);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || grid[ny][nx] === 1 || prev.has(k)) continue;
      if (blocked && blocked.has(k) && !(nx === to.x && ny === to.y)) continue;
      prev.set(k, [x, y]); queue.push([nx, ny]);
    }
  }
  if (!prev.has(keyOf(to.x, to.y))) return null;
  const path = []; let cur = [to.x, to.y];
  while (cur) { path.push({ x: cur[0], y: cur[1] }); cur = prev.get(keyOf(cur[0], cur[1])); }
  return path.reverse();
}

/** Pick `count` spread-out walkable tiles at least `minDist` from start. */
export function scatterTiles(maze, count, minDist, avoid) {
  const { grid, w, h, dist, rng } = maze;
  const candidates = [];
  for (let y = 1; y < h; y += 2) for (let x = 1; x < w; x += 2) {
    if (grid[y][x] === 0 && dist[y][x] >= minDist && !avoid.has(keyOf(x, y))) candidates.push({ x, y });
  }
  const picked = [];
  while (picked.length < count && candidates.length) {
    // Farthest-point sampling keeps gems/keys from clumping in one corner.
    let bestIdx = Math.floor(rng() * candidates.length), bestScore = -1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const near = picked.length ? Math.min(...picked.map(p => Math.abs(p.x - c.x) + Math.abs(p.y - c.y))) : 99;
      const score = near + rng() * 4;
      if (score > bestScore) { bestScore = score; bestIdx = i; }
    }
    picked.push(candidates.splice(bestIdx, 1)[0]);
  }
  return picked;
}
