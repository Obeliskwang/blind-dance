window.GameEngine = (function () {
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function findTile(grid, tileValue) {
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y];
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] === tileValue) {
          return { x, y };
        }
      }
    }
    return null;
  }

  function computeOptimalSteps(grid, startCell, exitCell) {
    if (!grid || !grid.length || !startCell || !exitCell) {
      return null;
    }
    const rows = grid.length;
    const cols = grid[0].length;
    const dist = new Array(rows);
    for (let y = 0; y < rows; y += 1) {
      dist[y] = new Array(cols);
      for (let x = 0; x < cols; x += 1) {
        dist[y][x] = -1;
      }
    }

    const qx = [];
    const qy = [];
    let head = 0;
    dist[startCell.y][startCell.x] = 0;
    qx.push(startCell.x);
    qy.push(startCell.y);

    while (head < qx.length) {
      const x = qx[head];
      const y = qy[head];
      head += 1;
      if (x === exitCell.x && y === exitCell.y) {
        return dist[y][x];
      }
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
    return null;
  }

  function createRng(seed) {
    let s = (seed == null ? Date.now() : seed) >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function applyLevelGeometry(level, grid) {
  const rows = grid.length;
  const cols = grid[0].length;

  // 获取当前的 Canvas 元素（或者从某个全局配置获取当前的逻辑宽度）
  const canvas = document.getElementById("bg-canvas");
  const screenW = canvas.width;
  const screenH = canvas.height;

  // 这里的关键：根据当前 Canvas 宽度动态计算格子大小
  // 留出一定的边距（例如 0.9 表示占用 90% 的屏幕空间）
  const padding = 40; 
  const availableW = screenW - padding;
  const availableH = screenH - padding;

  const cellSizeW = availableW / cols;
  const cellSizeH = availableH / rows;
  
  // 取较小值以确保地图完整显示在屏幕内
  level.cellSize = Math.min(cellSizeW, cellSizeH, CONFIG.MAX_CELL_SIZE || 60);

  // 计算偏移量以实现居中
  level.offsetX = (screenW - cols * level.cellSize) / 2;
  level.offsetY = (screenH - rows * level.cellSize) / 2;
}

  function collectWalkableCells(grid) {
    const out = [];
    if (!grid || !grid.length) {
      return out;
    }
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y];
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] !== TILES.WALL) {
          out.push({ x, y });
        }
      }
    }
    return out;
  }

  function sameCell(a, b) {
    return a && b && a.x === b.x && a.y === b.y;
  }

  function pickRandomCell(rng, list) {
    if (!list || !list.length) {
      return null;
    }
    return list[Math.floor(rng() * list.length)];
  }

  function placeItems(level, grid, startCell, exitCell) {
    const items = [];
    const cfg = level && level.itemsConfig ? level.itemsConfig : null;
    if (!cfg) {
      return items;
    }
    const rng = createRng((Date.now() ^ (level.id * 7919)) >>> 0);
    const walkable = collectWalkableCells(grid).filter(c => !sameCell(c, startCell) && !sameCell(c, exitCell));

    function isOccupied(x, y) {
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].x === x && items[i].y === y) {
          return true;
        }
      }
      return false;
    }

    function addItem(type, cell) {
      if (!cell) {
        return false;
      }
      if (isOccupied(cell.x, cell.y)) {
        return false;
      }
      items.push({ type, x: cell.x, y: cell.y });
      return true;
    }

    const tunnels = Number(cfg.tunnel) || 0;
    const webs = Number(cfg.web) || 0;
    const dews = Number(cfg.dew) || 0;
    const tunnelNearExit = !!cfg.tunnelNearExit;

    for (let i = 0; i < tunnels; i += 1) {
      let pool = walkable;
      if (tunnelNearExit && exitCell) {
        pool = walkable.filter(c => Math.abs(c.x - exitCell.x) + Math.abs(c.y - exitCell.y) <= 8);
        if (!pool.length) {
          pool = walkable;
        }
      }
      let tries = 0;
      while (tries < 40) {
        const cell = pickRandomCell(rng, pool);
        if (cell && addItem("tunnel", cell)) {
          break;
        }
        tries += 1;
      }
    }

    for (let i = 0; i < webs; i += 1) {
      let tries = 0;
      while (tries < 40) {
        const cell = pickRandomCell(rng, walkable);
        if (cell && addItem("web", cell)) {
          break;
        }
        tries += 1;
      }
    }

    for (let i = 0; i < dews; i += 1) {
      let tries = 0;
      while (tries < 40) {
        const cell = pickRandomCell(rng, walkable);
        if (cell && addItem("dew", cell)) {
          break;
        }
        tries += 1;
      }
    }

    return items;
  }

  function create() {
    return {
      scene: "splash",
      paused: false,
      levelIndex: 0,
      level: null,
      grid: null,
      startCell: null,
      exitCell: null,
      items: [],
      effects: {
        rootedMs: 0,
      },
      player: {
        cellX: 0,
        cellY: 0,
        x: 0,
        y: 0,
        isMoving: false,
        fromX: 0,
        fromY: 0,
        toX: 0,
        toY: 0,
        moveElapsed: 0,
        facingLeft: false, // <-- 新增这一行，默认朝右
      },
      energy: {
        value: CONFIG.ENERGY_START,
        startValue: CONFIG.ENERGY_START,
        elapsedMs: 0,
      },
      visionPx: CONFIG.VISION_MAX_CELLS * CONFIG.CELL_SIZE,
      pathCells: [],
      result: {
        win: false,
        achievementId: "",
        pathSteps: 0,
        optimalSteps: 0,
        finalEnergy: 0,
      },
    };
  }

  function setScene(state, scene) {
    state.scene = scene;
    if (scene !== "game") {
      state.paused = false;
    }
  }

  function loadLevel(state, levelIndex) {
    const level = LEVELS[levelIndex];
    if (!level) {
      return false;
    }
    state.levelIndex = levelIndex;
    state.level = level;
    if (typeof level.generateGrid === "function") {
      state.grid = level.generateGrid();
    } else {
      state.grid = level.grid;
    }
    state.startCell = findTile(state.grid, TILES.START);
    state.exitCell = findTile(state.grid, TILES.EXIT);
    if (!state.startCell || !state.exitCell) {
      return false;
    }
    const optimalSteps = computeOptimalSteps(state.grid, state.startCell, state.exitCell);
    state.level.optimalSteps = optimalSteps == null ? null : optimalSteps;
    applyLevelGeometry(state.level, state.grid);
    state.items = placeItems(state.level, state.grid, state.startCell, state.exitCell);
    state.effects.rootedMs = 0;
    resetRun(state);
    return true;
  }

  function resetRun(state) {
    state.paused = false;
    state.player.cellX = state.startCell.x;
    state.player.cellY = state.startCell.y;
    state.player.x = state.player.cellX;
    state.player.y = state.player.cellY;
    state.player.isMoving = false;
    state.player.facingLeft = false; // 每次重置时，角色默认朝右
    state.player.moveElapsed = 0;
    state.energy.startValue = CONFIG.ENERGY_START;
    state.energy.value = CONFIG.ENERGY_START;
    state.energy.elapsedMs = 0;
    const cellSize = state.level && state.level.cellSize ? state.level.cellSize : CONFIG.CELL_SIZE;
    state.visionPx = CONFIG.VISION_MAX_CELLS * cellSize;
    state.pathCells = [{ x: state.player.cellX, y: state.player.cellY, tMs: 0 }];
    state.result.win = false;
    state.result.achievementId = "";
    state.result.pathSteps = 0;
    state.result.optimalSteps = 0;
    state.result.finalEnergy = 0;
  }

  function isWall(state, x, y) {
    if (!state.grid) {
      return true;
    }
    if (y < 0 || y >= state.grid.length) {
      return true;
    }
    const row = state.grid[y];
    if (x < 0 || x >= row.length) {
      return true;
    }
    return row[x] === TILES.WALL;
  }

  function cellCenterPx(state, cellX, cellY) {
    const cellSize = state.level && state.level.cellSize ? state.level.cellSize : CONFIG.CELL_SIZE;
    const ox = state.level && typeof state.level.offsetX === "number" ? state.level.offsetX : 0;
    const oy = state.level && typeof state.level.offsetY === "number" ? state.level.offsetY : 0;
    return {
      x: ox + cellX * cellSize + cellSize / 2,
      y: oy + cellY * cellSize + cellSize / 2,
    };
  }

  function startMove(state, dir) {
    const p = state.player;
    if (p.isMoving) {
      return;
    }
    let dx = 0;
    let dy = 0;
    if (dir === "left") {
      dx = -1;
      p.facingLeft = true;
    } else if (dir === "right") {
      dx = 1;
      p.facingLeft = false;
    } else if (dir === "up") {
      dy = -1;
    } else if (dir === "down") {
      dy = 1;
    } else {
      return;
    }
    const nx = p.cellX + dx;
    const ny = p.cellY + dy;
    if (isWall(state, nx, ny)) {
      return;
    }
    p.isMoving = true;
    p.fromX = p.cellX;
    p.fromY = p.cellY;
    p.toX = nx;
    p.toY = ny;
    p.moveElapsed = 0;
  }

  function updateMove(state, dtMs) {
    const p = state.player;
    if (!p.isMoving) {
      p.x = p.cellX;
      p.y = p.cellY;
      return;
    }
    p.moveElapsed += dtMs;
    const t = clamp(p.moveElapsed / CONFIG.MOVE_DURATION_MS, 0, 1);
    p.x = p.fromX + (p.toX - p.fromX) * t;
    p.y = p.fromY + (p.toY - p.fromY) * t;
    if (t >= 1) {
      p.isMoving = false;
      p.cellX = p.toX;
      p.cellY = p.toY;
      p.x = p.cellX;
      p.y = p.cellY;
      state.pathCells.push({ x: p.cellX, y: p.cellY, tMs: state.energy.elapsedMs });
    }
  }

  function updateEnergyAndVision(state, dtMs) {
    state.energy.elapsedMs += dtMs;
    const t = state.energy.elapsedMs;
    const startValue = state.energy.startValue || CONFIG.ENERGY_START;
    const afterBrightValue = startValue * (CONFIG.ENERGY_AFTER_BRIGHT / CONFIG.ENERGY_START);
    const cellSize = state.level && state.level.cellSize ? state.level.cellSize : CONFIG.CELL_SIZE;
    const brightMs = state.level && typeof state.level.brightPhaseMs === "number" ? state.level.brightPhaseMs : CONFIG.BRIGHT_PHASE_MS;
    const decayMs = state.level && typeof state.level.decayPhaseMs === "number" ? state.level.decayPhaseMs : CONFIG.DECAY_PHASE_MS;
    if (t <= brightMs) {
      const ratio = t / brightMs;
      state.energy.value = startValue - ratio * (startValue - afterBrightValue);
      state.visionPx = CONFIG.VISION_MAX_CELLS * cellSize;
      return;
    }
    const decayT = t - brightMs;
    const decayRatio = clamp(decayMs ? (decayT / decayMs) : 1, 0, 1);
    state.energy.value = clamp(afterBrightValue * (1 - decayRatio), 0, afterBrightValue);
    const visionRatio = afterBrightValue ? state.energy.value / afterBrightValue : 0;
    const visionCells = CONFIG.VISION_MIN_CELLS + (CONFIG.VISION_MAX_CELLS - CONFIG.VISION_MIN_CELLS) * visionRatio;
    state.visionPx = visionCells * cellSize;
  }

  function checkResult(state) {
    if (!state.exitCell) {
      return null;
    }
    const p = state.player;
    if (!p.isMoving && p.cellX === state.exitCell.x && p.cellY === state.exitCell.y) {
      return { win: true };
    }
    if (state.energy.value <= 0) {
      return { win: false };
    }
    return null;
  }

  function computeAchievementId(state, win) {
    if (!win) {
      return "lost";
    }
    const finalEnergy = state.energy.value;
    if (finalEnergy < 5) {
      return "last_second";
    }
    const optimal = state.level && state.level.optimalSteps != null ? state.level.optimalSteps : null;
    const pathSteps = Math.max(0, state.pathCells.length - 1);
    if (optimal && pathSteps <= optimal * 1.2) {
      return "divine";
    }
    if (optimal && pathSteps >= optimal * 2.5) {
      return "resilient";
    }
    return "divine";
  }

  function findItemAt(items, x, y) {
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.x === x && it.y === y) {
        return { item: it, index: i };
      }
    }
    return null;
  }

  function isWalkable(grid, x, y) {
    if (!grid || !grid.length) {
      return false;
    }
    if (y < 0 || y >= grid.length) {
      return false;
    }
    const row = grid[y];
    if (x < 0 || x >= row.length) {
      return false;
    }
    return row[x] !== TILES.WALL;
  }

  function pickRandomSafeTeleport(state) {
    const rng = createRng((Date.now() ^ ((state.level ? state.level.id : 0) * 104729)) >>> 0);
    const grid = state.grid;
    const exit = state.exitCell;
    const tunnels = state.items.filter(it => it.type === "tunnel");
    const candidates = collectWalkableCells(grid).filter(c => {
      if (sameCell(c, state.startCell)) {
        return false;
      }
      if (exit && sameCell(c, exit)) {
        return false;
      }
      for (let i = 0; i < tunnels.length; i += 1) {
        if (tunnels[i].x === c.x && tunnels[i].y === c.y) {
          return false;
        }
      }
      return true;
    });
    return pickRandomCell(rng, candidates);
  }

  function teleportToCell(state, cell) {
    if (!cell) {
      return;
    }
    const p = state.player;
    p.isMoving = false;
    p.moveElapsed = 0;
    p.cellX = cell.x;
    p.cellY = cell.y;
    p.x = p.cellX;
    p.y = p.cellY;
    state.pathCells.push({ x: p.cellX, y: p.cellY, tMs: state.energy.elapsedMs });
  }

  function applyItemEffect(state) {
    const p = state.player;
    const hit = findItemAt(state.items, p.cellX, p.cellY);
    if (!hit) {
      return;
    }
    const it = hit.item;
    if (it.type === "dew") {
      state.energy.startValue = clamp(state.energy.value + 20, 0, 100);
      state.energy.value = state.energy.startValue;
      state.energy.elapsedMs = 0;
      state.items.splice(hit.index, 1);
      return;
    }
    if (it.type === "web") {
      
      state.energy.value = clamp(state.energy.value * 0.9, 0, 100);
      state.effects.rootedMs = Math.max(state.effects.rootedMs, 2000);
    
       state.items.splice(hit.index, 1);
      return;
      
    }
    if (it.type === "tunnel") {
      const rng = createRng((Date.now() ^ ((state.level ? state.level.id : 0) * 65537)) >>> 0);
      const toStart = rng() < 0.1;
      if (toStart) {
        teleportToCell(state, state.startCell);
        return;
      }
      const target = pickRandomSafeTeleport(state);
      if (target && isWalkable(state.grid, target.x, target.y)) {
        teleportToCell(state, target);
      } else {
        teleportToCell(state, state.startCell);
      }
    }
  }

  function update(state, dtMs, swipeDir) {
    if (state.scene !== "game") {
      return null;
    }
    if (state.paused) {
      return null;
    }
    updateEnergyAndVision(state, dtMs);
    if (state.effects.rootedMs > 0) {
      state.effects.rootedMs = Math.max(0, state.effects.rootedMs - dtMs);
      updateMove(state, dtMs);
    } else if (swipeDir) {
      startMove(state, swipeDir);
      updateMove(state, dtMs);
    } else {
      updateMove(state, dtMs);
    }
    if (!state.player.isMoving) {
      applyItemEffect(state);
    }
    const res = checkResult(state);
    if (res) {
      state.result.win = res.win;
      state.result.achievementId = computeAchievementId(state, res.win);
      state.result.pathSteps = Math.max(0, state.pathCells.length - 1);
      state.result.optimalSteps = state.level && state.level.optimalSteps != null ? state.level.optimalSteps : 0;
      state.result.finalEnergy = Math.max(0, state.energy.value);
      return res;
    }
    return null;
  }

  return {
    create,
    setScene,
    loadLevel,
    resetRun,
    cellCenterPx,
    update,
  };
})();
