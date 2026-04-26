window.StorageApi = (function () {
  function safeParse(json) {
    try {
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  function defaultProgress() {
    return {
      unlockedLevel: 1,
      completed: [],
    };
  }

  function normalizeProgress(data) {
    if (!data || typeof data !== "object") {
      return defaultProgress();
    }
    let unlockedLevel = Number(data.unlockedLevel);
    if (!Number.isFinite(unlockedLevel)) {
      unlockedLevel = 1;
    }
    unlockedLevel = Math.max(1, Math.min(6, Math.floor(unlockedLevel)));

    let completed = Array.isArray(data.completed) ? data.completed : [];
    completed = completed
      .map(n => Number(n))
      .filter(n => Number.isFinite(n))
      .map(n => Math.floor(n))
      .filter(n => n >= 1 && n <= 6);
    completed = Array.from(new Set(completed)).sort((a, b) => a - b);

    return { unlockedLevel, completed };
  }

  function getProgress() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.PROGRESS);
      if (!raw) {
        return defaultProgress();
      }
      const parsed = safeParse(raw);
      return normalizeProgress(parsed);
    } catch (e) {
      return defaultProgress();
    }
  }

  function setProgress(progress) {
    try {
      const normalized = normalizeProgress(progress);
      localStorage.setItem(CONFIG.STORAGE_KEYS.PROGRESS, JSON.stringify(normalized));
      return normalized;
    } catch (e) {
      return normalizeProgress(progress);
    }
  }

  function markCompleted(levelId) {
    const progress = getProgress();
    if (!progress.completed.includes(levelId)) {
      progress.completed.push(levelId);
    }
    progress.completed = Array.from(new Set(progress.completed)).sort((a, b) => a - b);
    progress.unlockedLevel = Math.max(progress.unlockedLevel, Math.min(6, levelId + 1));
    return setProgress(progress);
  }

  return {
    getProgress,
    setProgress,
    markCompleted,
  };
})();
