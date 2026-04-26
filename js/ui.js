window.Ui = (function () {
  function getEl(id) {
    return document.getElementById(id);
  }

  function setVisible(el, visible) {
    if (visible) {
      el.classList.add("is-visible");
    } else {
      el.classList.remove("is-visible");
    }
  }

  function createSplashFx(canvas, containerEl) {
    if (!canvas || !containerEl) {
      return { setEnabled: function () {} };
    }
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      return { setEnabled: function () {} };
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { setEnabled: function () {} };
    }

    let enabled = false;
    let rafId = 0;
    let lastTs = 0;
    let dpr = 1;
    let cssW = 0;
    let cssH = 0;
    const particles = [];
    let lastMove = null;

    function resize() {
      const rect = containerEl.getBoundingClientRect();
      cssW = Math.max(1, Math.floor(rect.width));
      cssH = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(cssW * dpr));
      canvas.height = Math.max(1, Math.floor(cssH * dpr));
      canvas.style.width = cssW + "px";
      canvas.style.height = cssH + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawStar(x, y, r, rotation, color, alpha) {
      const points = 5;
      const step = Math.PI / points;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 === 0 ? r : r * 0.46;
        const a = i * step;
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(" + color + "," + alpha.toFixed(3) + ")";
      ctx.shadowColor = "rgba(" + color + "," + (alpha * 0.9).toFixed(3) + ")";
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();
    }

    function spawnParticle(x, y, vx, vy, intensity) {
      const colors = ["255,244,198", "255,228,160", "184,255,0"];
      const ttl = 360 + Math.random() * 340;
      const size = (1.8 + Math.random() * 2.6) * (0.85 + intensity * 0.55);
      particles.push({
        x,
        y,
        vx,
        vy,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 0.008,
        size,
        ttl,
        life: ttl,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    function spawnTrail(clientX, clientY) {
      const now = performance.now();
      const prev = lastMove;
      lastMove = { x: clientX, y: clientY, t: now };

      if (!prev) {
        return;
      }

      const dx = clientX - prev.x;
      const dy = clientY - prev.y;
      const dist = Math.hypot(dx, dy);
      if (!dist) {
        return;
      }

      const steps = Math.max(1, Math.min(7, Math.ceil(dist / 14)));
      const nx = dx / dist;
      const ny = dy / dist;
      const intensity = Math.max(0, Math.min(1, dist / 22));
      const baseSpeed = (0.06 + intensity * 0.15) / 16;

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = prev.x + dx * t + (Math.random() - 0.5) * 2.6;
        const py = prev.y + dy * t + (Math.random() - 0.5) * 2.6;
        const vx = -nx * baseSpeed + (Math.random() - 0.5) * 0.007;
        const vy = -ny * baseSpeed + (Math.random() - 0.5) * 0.007 - 0.003;
        spawnParticle(px, py, vx, vy, intensity);
      }

      if (particles.length > 120) {
        particles.splice(0, particles.length - 120);
      }
    }

    function step(ts) {
      if (!rafId) {
        return;
      }
      if (!lastTs) {
        lastTs = ts;
      }
      const dt = Math.min(40, ts - lastTs);
      lastTs = ts;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.globalCompositeOperation = "lighter";

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.00001 * dt;
        p.rot += p.rotV * dt;
        const t = p.life / p.ttl;
        const alpha = Math.min(1, Math.max(0, t)) * 0.72;
        drawStar(p.x, p.y, p.size * (0.7 + (1 - t) * 0.55), p.rot, p.color, alpha);
      }

      ctx.globalCompositeOperation = "source-over";

      if (particles.length) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = 0;
        lastTs = 0;
      }
    }

    function startLoop() {
      if (rafId) {
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
    }

    function getLocalPoint(clientX, clientY) {
      const rect = containerEl.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    }

    function onPointerMove(e) {
      if (!enabled) {
        return;
      }
      if (e.pointerType === "touch") {
        return;
      }
      const p = getLocalPoint(e.clientX, e.clientY);
      spawnTrail(p.x, p.y);
      startLoop();
    }

    function onMouseMove(e) {
      if (!enabled) {
        return;
      }
      const p = getLocalPoint(e.clientX, e.clientY);
      spawnTrail(p.x, p.y);
      startLoop();
    }

    function onTouchMove(e) {
      if (!enabled) {
        return;
      }
      const t = e.touches && e.touches[0];
      if (!t) {
        return;
      }
      e.preventDefault();
      const p = getLocalPoint(t.clientX, t.clientY);
      spawnTrail(p.x, p.y);
      startLoop();
    }

    function onResize() {
      if (!enabled) {
        return;
      }
      resize();
    }

    window.addEventListener("resize", onResize, false);

    return {
      setEnabled: function (nextEnabled) {
        if (enabled === nextEnabled) {
          return;
        }
        enabled = nextEnabled;
        if (enabled) {
          resize();
          lastMove = null;
          if (window.PointerEvent) {
            containerEl.addEventListener("pointermove", onPointerMove, false);
          } else {
            containerEl.addEventListener("mousemove", onMouseMove, false);
            containerEl.addEventListener("touchmove", onTouchMove, { passive: false });
          }
          return;
        }

        if (window.PointerEvent) {
          containerEl.removeEventListener("pointermove", onPointerMove, false);
        } else {
          containerEl.removeEventListener("mousemove", onMouseMove, false);
          containerEl.removeEventListener("touchmove", onTouchMove, { passive: false });
        }
        particles.length = 0;
        lastMove = null;
        stopLoop();
      },
    };
  }

  const ACHIEVEMENTS = {
    divine: {
      cn: "神圣之光",
      en: "Divine Glimmer",
      msg: "这不是飞行，是一次刺破虚空的冲锋。",
    },
    resilient: {
      cn: "坚韧的飞行者",
      en: "Resilient Flyer",
      msg: "黑暗中最亮的，是你从未停止跳动的心。",
    },
    last_second: {
      cn: "剪不断理还乱",
      en: "Last-Second Glow",
      msg: "看看你这一生，都在瞎飞什么？",
    },
    lost: {
      cn: "无萤无踪",
      en: "Lost in the Night",
      msg: "你停在了光熄灭的地方，但这并非终点。",
    },
  };

  function getAchievement(id) {
    return ACHIEVEMENTS[id] || ACHIEVEMENTS.lost;
  }

  function createResultReplay(canvas, app) {
    if (!canvas) {
      return { setEnabled: function () {}, setTrail: function () {} };
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { setEnabled: function () {}, setTrail: function () {} };
    }

    let enabled = false;
    let rafId = 0;
    let startTs = 0;
    let dpr = 1;
    let cssW = 0;
    let cssH = 0;
    let trail = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(1, Math.floor(rect.width));
      cssH = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(cssW * dpr));
      canvas.height = Math.max(1, Math.floor(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function clear() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
    }

    function getFireflyImg() {
      const img = app.assets && app.assets.images ? app.assets.images[CONFIG.UI_ASSETS.FIREFLY] : null;
      if (!img || !img.complete || !img.naturalWidth) {
        return null;
      }
      return img;
    }

    function toPx(cell) {
      const pad = Math.max(10, Math.min(cssW, cssH) * 0.06);
      const gw = app.state && app.state.grid && app.state.grid[0] ? app.state.grid[0].length : CONFIG.GRID_COLS;
      const gh = app.state && app.state.grid ? app.state.grid.length : CONFIG.GRID_ROWS;
      const scale = Math.min((cssW - pad * 2) / gw, (cssH - pad * 2) / gh);
      const offX = (cssW - gw * scale) / 2;
      const offY = (cssH - gh * scale) / 2;
      return {
        x: offX + (cell.x + 0.5) * scale,
        y: offY + (cell.y + 0.5) * scale,
        scale,
      };
    }

    function normalizeTrail(nextTrail) {
      if (!nextTrail || !nextTrail.length) {
        return [];
      }
      let hasTime = true;
      for (let i = 0; i < nextTrail.length; i += 1) {
        if (typeof nextTrail[i].tMs !== "number") {
          hasTime = false;
          break;
        }
      }
      if (hasTime) {
        return nextTrail.slice();
      }
      const out = [];
      for (let i = 0; i < nextTrail.length; i += 1) {
        const c = nextTrail[i];
        out.push({ x: c.x, y: c.y, tMs: i * CONFIG.MOVE_DURATION_MS });
      }
      return out;
    }

    function drawPartialPath(tMs) {
      if (trail.length < 2) {
        return null;
      }
      let idx = 0;
      while (idx + 1 < trail.length && trail[idx + 1].tMs <= tMs) {
        idx += 1;
      }
      const a = trail[idx];
      const b = idx + 1 < trail.length ? trail[idx + 1] : null;
      const pa = toPx(a);
      let cur = { x: pa.x, y: pa.y, scale: pa.scale };
      if (b) {
        const pb = toPx(b);
        const span = Math.max(1, b.tMs - a.tMs);
        const t = Math.max(0, Math.min(1, (tMs - a.tMs) / span));
        cur = {
          x: pa.x + (pb.x - pa.x) * t,
          y: pa.y + (pb.y - pa.y) * t,
          scale: pa.scale,
        };
      }

      ctx.strokeStyle = CONFIG.COLORS.TRAIL;
      ctx.lineWidth = Math.max(2, cur.scale * 0.12);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(toPx(trail[0]).x, toPx(trail[0]).y);
      for (let i = 1; i <= idx; i += 1) {
        const p = toPx(trail[i]);
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();

      return cur;
    }

    function drawFirefly(pos) {
      if (!pos) {
        return;
      }
      const img = getFireflyImg();
      const size = Math.max(10, Math.min(36, pos.scale * 0.75));
      if (img) {
        ctx.drawImage(img, pos.x - size / 2, pos.y - size / 2, size, size);
        return;
      }
      ctx.fillStyle = CONFIG.COLORS.PLAYER;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, Math.max(4, size * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }

    function step(now) {
      if (!rafId || !enabled) {
        return;
      }
      clear();
      if (trail.length < 2) {
        rafId = requestAnimationFrame(step);
        return;
      }
      const total = trail[trail.length - 1].tMs;
      const elapsed = (now - startTs) * 1.35;
      const tMs = total ? Math.max(0, Math.min(total, elapsed)) : 0;
      const pos = drawPartialPath(tMs);
      drawFirefly(pos);
      if (elapsed >= total + 380) {
        startTs = now;
      }
      rafId = requestAnimationFrame(step);
    }

    function start() {
      if (rafId) {
        return;
      }
      startTs = performance.now();
      rafId = requestAnimationFrame(step);
    }

    function stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      clear();
    }

    function onResize() {
      if (!enabled) {
        return;
      }
      resize();
    }

    window.addEventListener("resize", onResize, false);

    return {
      setEnabled: function (nextEnabled) {
        if (enabled === nextEnabled) {
          return;
        }
        enabled = nextEnabled;
        if (enabled) {
          resize();
          start();
          return;
        }
        stop();
      },
      setTrail: function (nextTrail) {
        trail = normalizeTrail(nextTrail);
        if (enabled) {
          resize();
          startTs = performance.now();
          start();
        }
      },
    };
  }

  function create(app) {
    const els = {
      viewport: getEl("viewport"),
      splash: getEl("screen-splash"),
      levelSelect: getEl("screen-level-select"),
      levelHint: getEl("screen-level-hint"),
      game: getEl("game-root"),
      result: getEl("screen-result"),
      error: getEl("error-overlay"),
      splashFxCanvas: getEl("splash-fx-canvas"),
      btnStart: getEl("btn-start"),
      btnLevelBack: getEl("btn-level-back"),
      btnLevel1: getEl("btn-level-1"),
      btnLevel2: getEl("btn-level-2"),
      btnLevel3: getEl("btn-level-3"),
      btnLevel4: getEl("btn-level-4"),
      btnLevel5: getEl("btn-level-5"),
      btnLevel6: getEl("btn-level-6"),
      btnHintStart: getEl("btn-hint-start"),
      btnHintBack: getEl("btn-hint-back"),
      hintText: getEl("level-hint-text"),
      hudLevel: getEl("hud-level"),
      hudEnergy: getEl("hud-energy"),
      resultTitle: getEl("result-title"),
      resultAchievement: getEl("result-achievement"),
      resultAchCn: getEl("result-achievement-cn"),
      resultAchEn: getEl("result-achievement-en"),
      resultAchMsg: getEl("result-achievement-message"),
      resultStats: getEl("result-stats"),
      resultReplayCanvas: getEl("result-replay-canvas"),
      btnResultRetry: getEl("btn-result-retry"),
      btnResultNext: getEl("btn-result-next"),
      btnResultBack: getEl("btn-result-back"),
      btnReload: getEl("btn-reload"),
      errorText: getEl("error-text"),
    };

    const splashFx = createSplashFx(els.splashFxCanvas, els.splash);
    const resultReplay = createResultReplay(els.resultReplayCanvas, app);
    let api = null;

    function isMobileDevice() {
      const ua = String(navigator.userAgent || "");
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
        return true;
      }
      const mtp = typeof navigator.maxTouchPoints === "number" ? navigator.maxTouchPoints : 0;
      return mtp > 0 && Math.min(window.innerWidth || 0, window.innerHeight || 0) <= 900;
    }

    function isPortrait() {
      return (window.innerHeight || 0) > (window.innerWidth || 0);
    }

    let orientationOverlay = null;
    let orientationOverlayTextMain = null;
    let orientationOverlayTextSub = null;
    let orientationOverlayBtn = null;
    let orientationGateOn = false;
    let orientationPrevPaused = false;

    function ensureOrientationOverlay() {
      if (orientationOverlay) {
        return;
      }
      const host = els.viewport || document.body;
      const overlay = document.createElement("div");
      overlay.id = "orientation-overlay";
      overlay.className = "overlay";
      overlay.setAttribute("aria-label", "横屏提示");
      overlay.setAttribute("aria-live", "polite");

      const card = document.createElement("div");
      card.className = "overlay-card";

      const txt1 = document.createElement("div");
      txt1.className = "overlay-text";
      txt1.textContent = "请将手机旋转至横屏";

      const txt2 = document.createElement("div");
      txt2.className = "overlay-text";
      txt2.style.opacity = "0.82";
      txt2.style.fontSize = "14px";
      txt2.textContent = "横屏体验更好";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn primary";
      btn.textContent = "我已旋转";
      btn.addEventListener(
        "click",
        function () {
          evaluateOrientationGate();
        },
        false
      );

      card.appendChild(txt1);
      card.appendChild(txt2);
      card.appendChild(btn);
      overlay.appendChild(card);
      host.appendChild(overlay);

      orientationOverlay = overlay;
      orientationOverlayTextMain = txt1;
      orientationOverlayTextSub = txt2;
      orientationOverlayBtn = btn;
    }

    function setOrientationOverlayVisible(visible) {
      if (!orientationOverlay) {
        return;
      }
      setVisible(orientationOverlay, visible);
    }

    function setGamePausedByOrientation(shouldPause) {
      if (app.state.scene !== "game") {
        return;
      }
      if (shouldPause) {
        orientationPrevPaused = !!app.state.paused;
        app.state.paused = true;
        if (api) {
          api.updateHud();
        }
        app.stopLoop();
        return;
      }
      if (!orientationPrevPaused) {
        app.state.paused = false;
      }
      orientationPrevPaused = false;
      if (api) {
        api.updateHud();
      }
      app.startLoop();
    }

    function evaluateOrientationGate() {
      if (!isMobileDevice()) {
        if (orientationOverlay) {
          setOrientationOverlayVisible(false);
        }
        if (orientationGateOn) {
          orientationGateOn = false;
          setGamePausedByOrientation(false);
        }
        return;
      }

      const shouldGate = isPortrait();
      if (shouldGate === orientationGateOn) {
        return;
      }
      orientationGateOn = shouldGate;
      if (shouldGate) {
        ensureOrientationOverlay();
        setOrientationOverlayVisible(true);
        setGamePausedByOrientation(true);
        return;
      }
      setOrientationOverlayVisible(false);
      setGamePausedByOrientation(false);
    }

    function getFullscreenTarget() {
      return els.viewport || document.documentElement;
    }

    function tryLockLandscape() {
      if (!isMobileDevice()) {
        return;
      }
      const target = getFullscreenTarget();
      const canFs = target && typeof target.requestFullscreen === "function";
      const orient = window.screen && window.screen.orientation;
      const canLock = orient && typeof orient.lock === "function";
      let p = Promise.resolve();
      if (canFs && !document.fullscreenElement) {
        p = p.then(() => target.requestFullscreen()).catch(() => {});
      }
      if (canLock) {
        p = p.then(() => orient.lock("landscape")).catch(() => {});
      }
      p.then(() => evaluateOrientationGate()).catch(() => evaluateOrientationGate());
    }

    function showOnly(screenKey) {
      setVisible(els.splash, screenKey === "splash");
      setVisible(els.levelSelect, screenKey === "levelSelect");
      setVisible(els.levelHint, screenKey === "levelHint");
      setVisible(els.game, screenKey === "game");
      setVisible(els.result, screenKey === "result");
      splashFx.setEnabled(screenKey === "splash");
      resultReplay.setEnabled(screenKey === "result");
      evaluateOrientationGate();
    }

    function applyProgressToLevelButtons() {
      const progress = StorageApi.getProgress();
      els.btnLevel1.disabled = progress.unlockedLevel < 1;
      els.btnLevel2.disabled = progress.unlockedLevel < 2;
      els.btnLevel3.disabled = progress.unlockedLevel < 3;
      els.btnLevel4.disabled = progress.unlockedLevel < 4;
      els.btnLevel5.disabled = progress.unlockedLevel < 5;
      els.btnLevel6.disabled = progress.unlockedLevel < 6;
    }

    function showSplash() {
      app.stopLoop();
      GameEngine.setScene(app.state, "splash");
      showOnly("splash");
    }

    function showLevelSelect() {
      app.stopLoop();
      GameEngine.setScene(app.state, "levelSelect");
      applyProgressToLevelButtons();
      showOnly("levelSelect");
    }

    function showLevelHint(levelIndex) {
      app.stopLoop();
      GameEngine.setScene(app.state, "levelHint");
      app.pendingLevelIndex = levelIndex;
      const level = LEVELS[levelIndex];
      const bg = level.hintBackground || CONFIG.UI_ASSETS.HINT_FALLBACK_BG;
      els.levelHint.style.backgroundImage = bg ? `url("${bg}")` : "";
      els.levelHint.style.backgroundSize = "cover";
      els.levelHint.style.backgroundPosition = "center";
      els.hintText.textContent = level.hintText || "";
      showOnly("levelHint");
    }

    function startGameFromHint() {
      const levelIndex = app.pendingLevelIndex ?? 0;
      showOnly("game");
      app.startGame(levelIndex);
    }

    function showResult(win) {
      app.stopLoop();
      GameEngine.setScene(app.state, "result");
      const levelId = app.state.level ? app.state.level.id : 1;
      if (win) {
        StorageApi.markCompleted(levelId);
      }
      app.state.paused = false;
      els.resultTitle.textContent = win ? "🎉 通关成功！" : "💫 光熄灭了...";

      const achievementId = app.state.result.achievementId || (win ? "divine" : "lost");
      const a = getAchievement(achievementId);
      if (els.resultAchCn) {
        els.resultAchCn.textContent = a.cn;
      }
      if (els.resultAchEn) {
        els.resultAchEn.textContent = a.en;
      }
      if (els.resultAchMsg) {
        els.resultAchMsg.textContent = a.msg;
      }
      if (els.resultStats) {
        const pathSteps = app.state.result.pathSteps || 0;
        const optimalSteps = app.state.result.optimalSteps || 0;
        const finalEnergy = Math.max(0, Math.round(app.state.result.finalEnergy || 0));
        const optimalText = optimalSteps ? String(optimalSteps) : "—";
        els.resultStats.textContent = `路径 ${pathSteps}｜最短 ${optimalText}｜结算能量 ${finalEnergy}%`;
      }
      if (els.resultReplayCanvas) {
        resultReplay.setTrail(app.state.pathCells);
      }

      const progress = StorageApi.getProgress();
      const nextId = levelId + 1;
      els.btnResultNext.style.display = win && nextId <= 6 && progress.unlockedLevel >= nextId ? "inline-block" : "none";
      showOnly("result");
    }

    function showError(message) {
      els.errorText.textContent = message || CONFIG.ERROR_TEXT;
      setVisible(els.error, true);
    }

    function hideError() {
      setVisible(els.error, false);
    }

    function bind() {
      els.btnStart.addEventListener("click", function () {
        tryLockLandscape();
        showLevelSelect();
      });
      els.btnLevelBack.addEventListener("click", showSplash);
      els.btnLevel1.addEventListener("click", () => showLevelHint(0));
      els.btnLevel2.addEventListener("click", () => showLevelHint(1));
      els.btnLevel3.addEventListener("click", () => showLevelHint(2));
      els.btnLevel4.addEventListener("click", () => showLevelHint(3));
      els.btnLevel5.addEventListener("click", () => showLevelHint(4));
      els.btnLevel6.addEventListener("click", () => showLevelHint(5));
      els.btnHintStart.addEventListener("click", function () {
        tryLockLandscape();
        startGameFromHint();
      });
      els.btnHintBack.addEventListener("click", showLevelSelect);
      els.btnResultBack.addEventListener("click", showLevelSelect);
      els.btnResultRetry.addEventListener("click", () => showLevelHint(app.state.levelIndex));
      els.btnResultNext.addEventListener("click", () => showLevelHint(app.state.levelIndex + 1));
      els.btnReload.addEventListener("click", () => {
        hideError();
        showSplash();
      });
    }

    bind();

    window.addEventListener("resize", evaluateOrientationGate, false);
    window.addEventListener("orientationchange", evaluateOrientationGate, false);

    api = {
      showSplash,
      showLevelSelect,
      showLevelHint,
      showResult,
      showError,
      hideError,
      handleConfirm: function () {
        const scene = app.state.scene;
        if (scene === "splash") {
          showLevelSelect();
          return;
        }
        if (scene === "levelSelect") {
          const progress = StorageApi.getProgress();
          const levelIndex = Math.max(0, Math.min(5, progress.unlockedLevel - 1));
          showLevelHint(levelIndex);
          return;
        }
        if (scene === "levelHint") {
          startGameFromHint();
          return;
        }
        if (scene === "result") {
          const levelId = app.state.level ? app.state.level.id : 1;
          const progress = StorageApi.getProgress();
          const nextId = levelId + 1;
          if (app.state.result.win && nextId <= 6 && progress.unlockedLevel >= nextId) {
            showLevelHint(app.state.levelIndex + 1);
            return;
          }
          if (!app.state.result.win) {
            showLevelHint(app.state.levelIndex);
            return;
          }
          showLevelSelect();
        }
      },
      updateHud: function () {
        const levelId = app.state.level ? app.state.level.id : 1;
        els.hudLevel.textContent = `关卡 ${levelId}`;
        const energy = Math.max(0, Math.round(app.state.energy.value));
        const pausedText = app.state.paused ? "（暂停）" : "";
        els.hudEnergy.textContent = `能量 ${energy}%${pausedText}`;
      },
    };
    evaluateOrientationGate();
    return api;
  }

  return {
    create,
  };
})();
