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
  } catch (e) { }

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

      // --- 核心修改：处理逻辑旋转下的滑动方向 ---
      let touchDir = TouchInput.consumeSwipe(touch);

      // // 检测是否处于竖屏（即触发了 CSS 旋转 90 度）
      // if (window.innerHeight > window.innerWidth && touchDir) {
      //     const rotationMap = {
      //         'up': 'right',    // 竖屏向上划 -> 逻辑向右
      //         'down': 'left',   // 竖屏向下划 -> 逻辑向左
      //         'left': 'up',     // 竖屏向左划 -> 逻辑向上
      //         'right': 'down'   // 竖屏向右划 -> 逻辑向下
      //     };
      //     touchDir = rotationMap[touchDir];
      // }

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

    // --- 适配逻辑旋转的 Canvas 尺寸 ---
    // const isPortrait = window.innerHeight > window.innerWidth;
    // const cw = isPortrait ? window.innerHeight : window.innerWidth;
    // const ch = isPortrait ? window.innerWidth : window.innerHeight;

    // // 必须修改 Canvas 的属性，Canvas 内部的坐标系才会跟着变
    // bgCanvas.width = cw;
    // bgCanvas.height = ch;
    // fogCanvas.width = cw;
    // fogCanvas.height = ch;

    // 接下来再调用引擎加载关卡
    const ok = GameEngine.loadLevel(state, levelIndex);
    // 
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

  // 全局点击/触摸坐标修正补丁
  // function fixTouchCoordinate(e) {
  //     // 只有在竖屏逻辑旋转开启时才拦截
  //     if (window.innerHeight > window.innerWidth) {
  //         const touch = e.touches ? e.touches[0] : e;

  //         // 计算旋转后的坐标偏移
  //         // 逻辑 X = 原始 Y
  //         // 逻辑 Y = 屏幕宽度 - 原始 X
  //         const newX = touch.clientY;
  //         const newY = window.innerWidth - touch.clientX;

  //         // 重新定义事件的属性（注意：这在某些严格模式下可能需要通过 Object.defineProperty）
  //         // 简单处理：我们将修正后的坐标挂载在事件对象上供 UI.js 或 Touch.js 使用
  //         e.logicalX = newX;
  //         e.logicalY = newY;
  //     } else {
  //         const touch = e.touches ? e.touches[0] : e;
  //         e.logicalX = touch.clientX;
  //         e.logicalY = touch.clientY;
  //     }
  // }

  // 监听捕获阶段，确保在所有业务逻辑之前运行
  // document.addEventListener('touchstart', fixTouchCoordinate, true);
  // document.addEventListener('mousedown', fixTouchCoordinate, true);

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
