(function (global) {
  "use strict";

  const STORAGE_KEY = "magnet_boots_progress_v1";
  const MAX_LEVEL = 5;

  function defaultProgress() {
    return { version: 1, unlockedLevel: 1, highScores: {} };
  }

  function readProgress() {
    let raw;
    try {
      raw = global.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      global.console.error("Unable to read game progress from localStorage.", error);
      return defaultProgress();
    }
    if (raw === null) {
      return defaultProgress();
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      global.console.error("Saved game progress is invalid JSON.", error);
      return defaultProgress();
    }
    if (!parsed || parsed.version !== 1 || !Number.isInteger(parsed.unlockedLevel)) {
      global.console.error("Saved game progress has an unsupported format.");
      return defaultProgress();
    }

    const progress = defaultProgress();
    progress.unlockedLevel = Math.max(1, Math.min(MAX_LEVEL, parsed.unlockedLevel));
    if (parsed.highScores && typeof parsed.highScores === "object" && !Array.isArray(parsed.highScores)) {
      Object.keys(parsed.highScores).forEach((id) => {
        const level = Number(id);
        const score = Number(parsed.highScores[id]);
        if (Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL && Number.isFinite(score) && score >= 0) {
          progress.highScores[level] = Math.floor(score);
        }
      });
    }
    return progress;
  }

  class GameStorage {
    constructor() {
      this.progress = readProgress();
    }

    save() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
        return true;
      } catch (error) {
        global.console.error("Unable to save game progress to localStorage.", error);
        return false;
      }
    }

    getUnlockedLevel() {
      return this.progress.unlockedLevel;
    }

    isLevelUnlocked(levelId) {
      const id = Number(levelId);
      return Number.isInteger(id) && id >= 1 && id <= this.progress.unlockedLevel;
    }

    unlockLevel(levelId) {
      const id = Number(levelId);
      if (!Number.isInteger(id) || id < 1 || id > MAX_LEVEL || id <= this.progress.unlockedLevel) {
        return false;
      }
      this.progress.unlockedLevel = id;
      this.save();
      return true;
    }

    getHighScore(levelId) {
      return this.progress.highScores[Number(levelId)] || 0;
    }

    saveHighScore(levelId, score) {
      const id = Number(levelId);
      const value = Math.floor(Number(score));
      if (!Number.isInteger(id) || id < 1 || id > MAX_LEVEL || !Number.isFinite(value) || value < 0) {
        return false;
      }
      if (value <= this.getHighScore(id)) {
        return false;
      }
      this.progress.highScores[id] = value;
      this.save();
      return true;
    }
  }

  global.MagnetBoots = global.MagnetBoots || {};
  global.MagnetBoots.GameStorage = GameStorage;
})(window);
