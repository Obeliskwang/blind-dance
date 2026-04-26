window.TILES = {
  PATH: 0,
  WALL: 1,
  START: 2,
  EXIT: 3,
};

function createRng(seed) {
  let s = (seed == null ? Date.now() : seed) >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function generateMazeGrid(cols, rows, seed) {
  const rng = createRng(seed);
  const grid = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) {
      row.push(TILES.WALL);
    }
    grid.push(row);
  }

  function inCarveArea(x, y) {
    return x > 0 && y > 0 && x < cols - 1 && y < rows - 1;
  }

  const start = { x: 1, y: 1 };
  if (!inCarveArea(start.x, start.y)) {
    return grid;
  }
  grid[start.y][start.x] = TILES.PATH;

  const stack = [{ x: start.x, y: start.y }];
  const dirs = [
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
  ];

  while (stack.length) {
    const cur = stack[stack.length - 1];
    const candidates = [];
    for (let i = 0; i < dirs.length; i += 1) {
      const d = dirs[i];
      const nx = cur.x + d.dx * 2;
      const ny = cur.y + d.dy * 2;
      if (!inCarveArea(nx, ny)) {
        continue;
      }
      if (grid[ny][nx] === TILES.WALL) {
        candidates.push({ nx, ny, wx: cur.x + d.dx, wy: cur.y + d.dy });
      }
    }

    if (!candidates.length) {
      stack.pop();
      continue;
    }

    const pick = candidates[Math.floor(rng() * candidates.length)];
    grid[pick.wy][pick.wx] = TILES.PATH;
    grid[pick.ny][pick.nx] = TILES.PATH;
    stack.push({ x: pick.nx, y: pick.ny });
  }

  const dist = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) {
      row.push(-1);
    }
    dist.push(row);
  }

  const qx = [start.x];
  const qy = [start.y];
  dist[start.y][start.x] = 0;
  let head = 0;
  while (head < qx.length) {
    const x = qx[head];
    const y = qy[head];
    head += 1;
    const base = dist[y][x];
    const nx1 = x - 1;
    const nx2 = x + 1;
    const ny1 = y - 1;
    const ny2 = y + 1;

    if (nx1 >= 0 && dist[y][nx1] === -1 && grid[y][nx1] !== TILES.WALL) {
      dist[y][nx1] = base + 1;
      qx.push(nx1);
      qy.push(y);
    }
    if (nx2 < cols && dist[y][nx2] === -1 && grid[y][nx2] !== TILES.WALL) {
      dist[y][nx2] = base + 1;
      qx.push(nx2);
      qy.push(y);
    }
    if (ny1 >= 0 && dist[ny1][x] === -1 && grid[ny1][x] !== TILES.WALL) {
      dist[ny1][x] = base + 1;
      qx.push(x);
      qy.push(ny1);
    }
    if (ny2 < rows && dist[ny2][x] === -1 && grid[ny2][x] !== TILES.WALL) {
      dist[ny2][x] = base + 1;
      qx.push(x);
      qy.push(ny2);
    }
  }

  let exit = { x: start.x, y: start.y };
  let best = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[y][x];
      if (d > best) {
        best = d;
        exit = { x, y };
      }
    }
  }

  grid[start.y][start.x] = TILES.START;
  grid[exit.y][exit.x] = TILES.EXIT;
  return grid;
}

window.LEVELS = [
  {
    id: 1,
    name: "初出茅庐",
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintBackground: CONFIG.UI_ASSETS.LEVEL_1_HINT_BG,
    hintText: "世界尚亮，大胆前行。",
    grid: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 3, 1],
      [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1],
      [1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
      [1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
      [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  {
    id: 2,
    name: "飞虫扑火",
    hintBackground: CONFIG.UI_ASSETS.HINT_FALLBACK_BG,
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintText: "贪恋光亮，还是直奔终点？",
    grid: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 2, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 3, 1],
      [1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
      [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  {
    id: 3,
    name: "蛛网缠身",
    hintBackground: CONFIG.UI_ASSETS.LEVEL_3_HINT_BG,
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintText: "越是心急，越被束缚。",
    grid: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 2, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 3, 1],
      [1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1],
      [1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1],
      [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
      [1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  {
    id: 4,
    name: "虚晃一枪",
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintBackground: CONFIG.UI_ASSETS.LEVEL_4_HINT_BG,
    hintText: "风会把你带回原点。",
    decayPhaseMs: 50000,
    cols: 22,
    rows: 16,
    generateGrid: function () {
      return generateMazeGrid(22, 16);
    },
    itemsConfig: { dew: 0, web: 0, tunnel: 1, tunnelNearExit: true },
  },
  {
    id: 5,
    name: "半梦半醒",
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintBackground: CONFIG.UI_ASSETS.LEVEL_5_HINT_BG,
    hintText: "光忽明忽暗，别被它骗了。",
    decayPhaseMs: 28000,
    cols: 22,
    rows: 16,
    generateGrid: function () {
      return generateMazeGrid(22, 16);
    },
    itemsConfig: { dew: 0, web: 0, tunnel: 0, flicker: true },
  },
  {
    id: 6,
    name: "终极一舞",
    bg: CONFIG.UI_ASSETS.LEVEL_1_BG,
    hintBackground: CONFIG.UI_ASSETS.LEVEL_6_HINT_BG,
    hintText: "跳过蛛网，追上月光。",
    decayPhaseMs: 28000,
    cols: 22,
    rows: 16,
    generateGrid: function () {
      return generateMazeGrid(22, 16);
    },
    itemsConfig: { dew: 1, web: 2, tunnel: 2 },
  },
];
