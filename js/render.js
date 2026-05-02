window.Renderer = (function () {
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function create(bgCanvas, fogCanvas, assets) {
    const bgCtx = bgCanvas.getContext("2d");
    const fogCtx = fogCanvas.getContext("2d");
    return {
      bgCanvas,
      fogCanvas,
      bgCtx,
      fogCtx,
      assets: assets || null,
      fogAlpha: 0,
      fogRadius: CONFIG.VISION_MAX_CELLS * CONFIG.CELL_SIZE,
    };
  }

  function clear(ctx) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  function getImage(renderer, src) {
    if (!renderer.assets || !renderer.assets.images || !src) {
      return null;
    }
    const img = renderer.assets.images[src];
    if (!img || !img.complete || !img.naturalWidth) {
      return null;
    }
    return img;
  }

  function getGeom(state) {
    const cs = state.level && state.level.cellSize ? state.level.cellSize : CONFIG.CELL_SIZE;
    const ox = state.level && typeof state.level.offsetX === "number" ? state.level.offsetX : 0;
    const oy = state.level && typeof state.level.offsetY === "number" ? state.level.offsetY : 0;
    return { cs, ox, oy };
  }

  function cellRectPx(geom, cellX, cellY) {
    return {
      x: geom.ox + cellX * geom.cs,
      y: geom.oy + cellY * geom.cs,
      w: geom.cs,
      h: geom.cs,
    };
  }

  function drawExitMoonlight(ctx, cx, cy, r) {
    const g = ctx.createRadialGradient(cx, cy, Math.max(1, r * 0.15), cx, cy, Math.max(1, r));
    g.addColorStop(0, "rgba(255, 246, 220, 0.95)");
    g.addColorStop(0.55, "rgba(240, 232, 200, 0.55)");
    g.addColorStop(1, "rgba(240, 232, 200, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStaticLayer(renderer, state) {
    const ctx = renderer.bgCtx;
    clear(ctx);

    // 1. 尝试获取并绘制背景图
    const bgSrc = state.level && state.level.bg ? state.level.bg : null;
    const bgImg = getImage(renderer, bgSrc);

    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, ctx.canvas.width, ctx.canvas.height);
    } else {
      // 如果没有背景图（比如关卡2和3），使用默认背景色
      ctx.fillStyle = CONFIG.COLORS.BACKGROUND || "#111"; 
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }

    const grid = state.grid;
    if (!grid) return;
    const geom = getGeom(state);

    // 2. 遍历网格绘制墙壁和出口
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y];
      for (let x = 0; x < row.length; x += 1) {
        const v = row[x];
        
        if (v === TILES.WALL) {
          const isBigGrid = state.level && state.level.cols > 15;
          ctx.fillStyle = bgImg
            ? (isBigGrid ? "rgba(0, 0, 0, 0.55)" : "rgba(142, 65, 29, 0.50)")
            : (CONFIG.COLORS.WALL || "rgba(0, 0, 0, 0.55)");
          const r = cellRectPx(geom, x, y);
          ctx.fillRect(r.x, r.y, r.w, r.h);
        
        } else if (v === TILES.EXIT) {
          ctx.save();
          ctx.globalAlpha = bgImg ? 0.9 : 1;
          const c = GameEngine.cellCenterPx(state, x, y);
          drawExitMoonlight(ctx, c.x, c.y, Math.max(8, geom.cs * 0.55));
          ctx.restore();
        }
      }
    }
  }

  function drawItems(renderer, state) {
    const ctx = renderer.bgCtx;
    if (!state.items || !state.items.length) {
      return;
    }
    const geom = getGeom(state);
    for (let i = 0; i < state.items.length; i += 1) {
      const it = state.items[i];
      let src = null;
      if (it.type === "dew") {
        src = CONFIG.UI_ASSETS.DEW;
      } else if (it.type === "web") {
        src = CONFIG.UI_ASSETS.WEB;
      } else if (it.type === "tunnel") {
        src = CONFIG.UI_ASSETS.TUNNEL;
      }
      const img = getImage(renderer, src);
      const c = GameEngine.cellCenterPx(state, it.x, it.y);
      const size = Math.max(10, Math.min(44, geom.cs * (it.type === "tunnel" ? 0.9 : 0.75)));
      if (img) {
        ctx.drawImage(img, c.x - size / 2, c.y - size / 2, size, size);
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(4, size * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTrail(renderer, state) {
    const ctx = renderer.bgCtx;
    const cells = state.pathCells;
    if (!cells || cells.length < 2) {
      return;
    }
    ctx.strokeStyle = CONFIG.COLORS.TRAIL;
    const geom = getGeom(state);
    ctx.lineWidth = Math.max(4, geom.cs * 0.15);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < cells.length; i += 1) {
      const c = cells[i];
      const p = GameEngine.cellCenterPx(state, c.x, c.y);
      if (i === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
  }

function drawPlayer(renderer, state) {
    const ctx = renderer.bgCtx;
    const geom = getGeom(state);
    const playerPx = GameEngine.cellCenterPx(state, state.player.x, state.player.y);
    const img = getImage(renderer, CONFIG.UI_ASSETS.FIREFLY);
    
    // 获取当前的朝向状态
    const isFlipped = !!state.player.facingLeft;

    ctx.save(); // 1. 保存当前正常状态

    if (img) {
        const size = Math.max(14, Math.min(40, geom.cs * 0.8));
        
        if (isFlipped) {
            // 2. 执行翻转逻辑
            ctx.translate(playerPx.x, playerPx.y); // 将原点移到角色中心
            ctx.scale(-1, 1);                      // 水平镜像翻转
            // 因为原点已经移到中心了，所以绘制坐标要从 0,0 开始偏移
            ctx.drawImage(img, -size / 2, -size / 2, size, size);
        } else {
            // 正常绘制
            ctx.drawImage(img, playerPx.x - size / 2, playerPx.y - size / 2, size, size);
        }
    } else {
        // 降级处理：圆圈不需要翻转，直接画
        ctx.fillStyle = CONFIG.COLORS.PLAYER;
        ctx.beginPath();
        ctx.arc(playerPx.x, playerPx.y, Math.max(6, geom.cs * 0.25), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore(); // 3. 恢复状态，避免后续绘制也被翻转
}

  function drawFog(renderer, state) {
    const ctx = renderer.fogCtx;
    clear(ctx);

    const brightMs = state.level && typeof state.level.brightPhaseMs === "number" ? state.level.brightPhaseMs : CONFIG.BRIGHT_PHASE_MS;
    const afterBrightMs = Math.max(0, state.energy.elapsedMs - brightMs);
    const baseAlpha = afterBrightMs <= 0 ? 0 : CONFIG.FOG_ALPHA * clamp(afterBrightMs / CONFIG.FOG_FADE_IN_MS, 0, 1);
    let flicker = 1;
    if (state.level && state.level.itemsConfig && state.level.itemsConfig.flicker) {
      const t = state.energy.elapsedMs;
      flicker = 0.85 + 0.15 * Math.sin(t * 0.007) + 0.08 * Math.sin(t * 0.013);
      flicker = clamp(flicker, 0.6, 1.1);
    }
    const targetAlpha = baseAlpha * flicker;
    renderer.fogAlpha = renderer.fogAlpha + (targetAlpha - renderer.fogAlpha) * CONFIG.FOG_SMOOTHING;

    if (renderer.fogAlpha <= 0.001) {
      return;
    }

    const targetRadius = state.visionPx * flicker;
    renderer.fogRadius = renderer.fogRadius + (targetRadius - renderer.fogRadius) * CONFIG.FOG_SMOOTHING;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(0, 0, 0, ${renderer.fogAlpha})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const playerPx = GameEngine.cellCenterPx(state, state.player.x, state.player.y);
    ctx.globalCompositeOperation = "destination-out";
    const r = Math.max(1, renderer.fogRadius);
    const inner = Math.max(0, r * CONFIG.FOG_INNER_RATIO);
    const g = ctx.createRadialGradient(playerPx.x, playerPx.y, inner, playerPx.x, playerPx.y, r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(playerPx.x, playerPx.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  function render(renderer, state) {
    drawStaticLayer(renderer, state);
    drawItems(renderer, state);
    drawTrail(renderer, state);
    drawPlayer(renderer, state);
    drawFog(renderer, state);
  }

  return {
    create,
    drawStaticLayer,
    render,
  };
})();
