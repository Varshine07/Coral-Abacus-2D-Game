(function (root) {
  'use strict';

  const STORAGE_KEY = 'coral_abacus_save_v1';

  function createDefaultSave() {
    return {
      version: 1,
      introSeen: false,
      unlockedLevels: [1],
      completedLevels: [],
      bestTimes: {},
      lastPlayedLevel: 1,
      settings: {
        muted: false,
        musicVolume: 0.65,
        sfxVolume: 0.8
      }
    };
  }

  class SaveManager {
    constructor(storage = null) {
      this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      this.data = this.load();
    }

    load() {
      const fallback = createDefaultSave();
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return {
          ...fallback,
          ...parsed,
          unlockedLevels: Array.isArray(parsed.unlockedLevels) && parsed.unlockedLevels.length
            ? Array.from(new Set([1, ...parsed.unlockedLevels])).sort((a, b) => a - b)
            : [1],
          completedLevels: Array.isArray(parsed.completedLevels)
            ? Array.from(new Set(parsed.completedLevels)).sort((a, b) => a - b)
            : [],
          bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
          settings: {
            ...fallback.settings,
            ...(parsed.settings || {})
          }
        };
      } catch (_err) {
        return fallback;
      }
    }

    save() {
      if (!this.storage) return false;
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        return true;
      } catch (_err) {
        return false;
      }
    }

    isLevelUnlocked(levelId) {
      return this.data.unlockedLevels.includes(levelId);
    }

    isLevelCompleted(levelId) {
      return this.data.completedLevels.includes(levelId);
    }

    getBestTime(levelId) {
      return typeof this.data.bestTimes[levelId] === 'number' ? this.data.bestTimes[levelId] : null;
    }

    recordLevelCompletion(levelId, elapsedSeconds, totalLevels = 5) {
      if (!this.data.completedLevels.includes(levelId)) {
        this.data.completedLevels.push(levelId);
        this.data.completedLevels.sort((a, b) => a - b);
      }
      const nextLevel = levelId + 1;
      if (nextLevel <= totalLevels && !this.data.unlockedLevels.includes(nextLevel)) {
        this.data.unlockedLevels.push(nextLevel);
        this.data.unlockedLevels.sort((a, b) => a - b);
      }
      const prevBest = this.data.bestTimes[levelId];
      if (typeof elapsedSeconds === 'number' && elapsedSeconds > 0) {
        if (typeof prevBest !== 'number' || elapsedSeconds < prevBest) {
          this.data.bestTimes[levelId] = Math.round(elapsedSeconds * 10) / 10;
        }
      }
      this.data.lastPlayedLevel = Math.min(totalLevels, Math.max(1, nextLevel <= totalLevels ? nextLevel : levelId));
      this.save();
    }

    markIntroSeen() {
      this.data.introSeen = true;
      this.save();
    }

    updateSettings(partial) {
      this.data.settings = { ...this.data.settings, ...partial };
      this.save();
    }

    getHighestUnlockedLevel() {
      return Math.max(...this.data.unlockedLevels, 1);
    }

    reset() {
      this.data = createDefaultSave();
      this.save();
      return this.data;
    }
  }

  const exportsObj = { SaveManager, createDefaultSave, STORAGE_KEY };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.SaveManager = SaveManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
