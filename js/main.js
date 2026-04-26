window.addEventListener("load", function () {
  const bgCanvas = document.getElementById("bg-canvas");
  const fogCanvas = document.getElementById("fog-canvas");
  const gameStage = document.getElementById("game-stage");

  const state = GameEngine.create();
  const assets = {
    images: {},
  };
  try {
    const sources = [
      CONFIG.UI_ASSETS.FIREFLY,
      CONFIG.UI_ASSETS.LEVEL_1_BG,
      CONFIG.UI_ASSETS.DEW,
      CONFIG.UI_ASSETS.WEB,
      CONFIG.UI_ASSETS.TUNNEL,
    ];
    for (let i = 0; i < sources.length; i += 1) {
      const src = sources[i];
      const img = new Image();
      img.src = src;
      assets.images[src] = img;
    }
  } catch (e) {}

  const renderer = Renderer.create(bgCanvas, fogCanvas, assets);
  const touch = TouchInput.create();
  let pendingDir = null;

  let rafId = 0;
  let lastTs = 0;

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  }

  function startLoop() {
    if (rafId) {
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  function loop(ts) {
    if (!rafId) {
      return;
    }
    if (!lastTs) {
      lastTs = ts;
    }
    const dt = ts - lastTs;
    lastTs = ts;

    try {
      const touchDir = TouchInput.consumeSwipe(touch);
      const dir = state.paused ? null : (pendingDir || touchDir);
      pendingDir = null;
      const res = GameEngine.update(state, dt, dir);
      if (state.scene === "game") {
        ui.updateHud();
        Renderer.render(renderer, state);
      }
      if (res) {
        ui.showResult(res.win);
      }
    } catch (e) {
      stopLoop();
      ui.showError(CONFIG.ERROR_TEXT);
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  function startGame(levelIndex) {
    const ok = GameEngine.loadLevel(state, levelIndex);
    if (!ok) {
      ui.showError(CONFIG.ERROR_TEXT);
      return;
    }
    GameEngine.setScene(state, "game");
    state.paused = false;
    ui.hideError();
    ui.updateHud();
    Renderer.drawStaticLayer(renderer, state);
    Renderer.render(renderer, state);
    startLoop();
  }

  TouchInput.attach(gameStage, touch);

  const app = {
    state,
    renderer,
    assets,
    touch,
    pendingLevelIndex: 0,
    startGame,
    startLoop,
    stopLoop,
  };

  const ui = Ui.create(app);

  function onKeyDown(e) {
    const key = e.key;
    if (key === "Enter" || key === " " || key === "Spacebar") {
      e.preventDefault();
      ui.handleConfirm();
      return;
    }
    if (key === "p" || key === "P") {
      if (state.scene === "game") {
        state.paused = !state.paused;
        ui.updateHud();
      }
      e.preventDefault();
      return;
    }

    if (state.scene !== "game" || state.paused) {
      return;
    }

    let dir = null;
    if (key === "ArrowLeft" || key === "a" || key === "A") {
      dir = "left";
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      dir = "right";
    } else if (key === "ArrowUp" || key === "w" || key === "W") {
      dir = "up";
    } else if (key === "ArrowDown" || key === "s" || key === "S") {
      dir = "down";
    }

    if (dir) {
      pendingDir = dir;
      e.preventDefault();
    }
  }

  document.addEventListener("keydown", onKeyDown, false);

  window.onerror = function () {
    stopLoop();
    ui.showError(CONFIG.ERROR_TEXT);
    return true;
  };
  window.onunhandledrejection = function () {
    stopLoop();
    ui.showError(CONFIG.ERROR_TEXT);
    return true;
  };

  ui.showSplash();
});
