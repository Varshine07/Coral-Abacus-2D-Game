(function (root) {
  'use strict';

  class UIManager {
    constructor(stateManager, saveManager, audioManager, levelManager) {
      this.stateManager = stateManager;
      this.saveManager = saveManager;
      this.audioManager = audioManager;
      this.levelManager = levelManager;
      this.callbacks = {};
      this.subScreen = null; // 'levels' | 'howto' | 'settings' | 'credits' | null
      this.howtoReturnTo = null;
      this._els = {};
      this._cacheElements();
      this._bindEvents();
    }

    _cacheElements() {
      const ids = [
        'intro-overlay', 'intro-caption-text', 'btn-skip-intro',
        'main-menu-screen', 'btn-play', 'btn-level-select', 'btn-how-to-play',
        'btn-replay-intro', 'btn-settings', 'btn-credits', 'btn-menu-mute',
        'menu-sound-icon', 'menu-sound-label', 'menu-progress-badge',
        'level-select-screen', 'level-cards-grid', 'btn-close-levels',
        'how-to-play-screen', 'btn-close-howto',
        'settings-screen', 'btn-close-settings', 'btn-settings-mute',
        'slider-music-vol', 'slider-sfx-vol', 'btn-reset-save',
        'credits-screen', 'btn-close-credits',
        'gameplay-hud', 'hud-level-badge', 'hud-level-name', 'hud-ledger-progress',
        'hud-target-sums', 'hud-current-sums', 'hud-timer-box', 'hud-timer-value',
        'hud-noise-val', 'hud-noise-fill', 'hud-sentry-badge', 'hud-sentry-status',
        'hud-barrier-status', 'hud-objective-sub',
        'btn-hud-mute', 'btn-hud-restart', 'btn-hud-pause',
        'hud-tutorial-banner', 'hud-tutorial-text', 'hud-interaction-prompt',
        'level-intro-screen', 'intro-level-num', 'intro-level-title',
        'intro-level-desc', 'intro-level-meta', 'btn-start-level',
        'pause-screen', 'btn-resume', 'btn-pause-restart', 'btn-pause-howto', 'btn-pause-menu',
        'level-complete-screen', 'complete-level-title', 'complete-stats',
        'btn-next-level', 'btn-complete-replay', 'btn-complete-menu',
        'game-over-screen', 'gameover-reason', 'btn-retry-level', 'btn-gameover-menu',
        'victory-screen', 'victory-summary', 'btn-victory-replay', 'btn-victory-menu'
      ];
      for (let i = 0; i < ids.length; i += 1) {
        this._els[ids[i]] = document.getElementById(ids[i]);
      }
    }

    on(event, fn) {
      this.callbacks[event] = fn;
    }

    _emit(event, arg) {
      if (typeof this.callbacks[event] === 'function') {
        this.callbacks[event](arg);
      }
    }

    _bindEvents() {
      const bindClick = (id, fn) => {
        if (this._els[id]) {
          this._els[id].addEventListener('click', () => {
            this.audioManager.ensureContext();
            fn();
          });
        }
      };

      bindClick('btn-skip-intro', () => this._emit('skipIntro'));
      bindClick('btn-play', () => this._emit('playAdventure'));
      bindClick('btn-replay-intro', () => this._emit('replayIntro'));
      bindClick('btn-level-select', () => this.openSubScreen('levels'));
      bindClick('btn-how-to-play', () => this.openSubScreen('howto', 'main'));
      bindClick('btn-settings', () => this.openSubScreen('settings'));
      bindClick('btn-credits', () => this.openSubScreen('credits'));

      bindClick('btn-close-levels', () => this.closeSubScreen());
      bindClick('btn-close-howto', () => {
        if (this.howtoReturnTo === 'pause') {
          this.subScreen = null;
          this.howtoReturnTo = null;
          this._els['how-to-play-screen'].classList.add('hidden');
          this._els['pause-screen'].classList.remove('hidden');
        } else {
          this.closeSubScreen();
        }
      });
      bindClick('btn-close-settings', () => this.closeSubScreen());
      bindClick('btn-close-credits', () => this.closeSubScreen());

      bindClick('btn-menu-mute', () => {
        this.audioManager.toggleMute();
        this.syncAudioControls();
      });
      bindClick('btn-settings-mute', () => {
        this.audioManager.toggleMute();
        this.syncAudioControls();
      });
      bindClick('btn-hud-mute', () => {
        this.audioManager.toggleMute();
        this.syncAudioControls();
      });

      if (this._els['slider-music-vol']) {
        this._els['slider-music-vol'].addEventListener('input', (e) => {
          this.audioManager.ensureContext();
          this.audioManager.setMusicVolume(Number(e.target.value) / 100);
        });
      }
      if (this._els['slider-sfx-vol']) {
        this._els['slider-sfx-vol'].addEventListener('input', (e) => {
          this.audioManager.ensureContext();
          this.audioManager.setSfxVolume(Number(e.target.value) / 100);
        });
      }

      bindClick('btn-reset-save', () => {
        this.saveManager.reset();
        this.renderLevelCards();
        this.refreshMenuBadge();
        this.syncAudioControls();
      });

      bindClick('btn-start-level', () => this._emit('beginPlay'));
      bindClick('btn-hud-pause', () => this._emit('togglePause'));
      bindClick('btn-hud-restart', () => this._emit('restartLevel'));
      bindClick('btn-resume', () => this._emit('togglePause'));
      bindClick('btn-pause-restart', () => this._emit('restartLevel'));
      bindClick('btn-pause-howto', () => {
        this._els['pause-screen'].classList.add('hidden');
        this.howtoReturnTo = 'pause';
        this._els['how-to-play-screen'].classList.remove('hidden');
      });
      bindClick('btn-pause-menu', () => this._emit('goMenu'));

      bindClick('btn-next-level', () => this._emit('nextLevel'));
      bindClick('btn-complete-replay', () => this._emit('restartLevel'));
      bindClick('btn-complete-menu', () => this._emit('goMenu'));

      bindClick('btn-retry-level', () => this._emit('restartLevel'));
      bindClick('btn-gameover-menu', () => this._emit('goMenu'));

      bindClick('btn-victory-replay', () => this._emit('playLevel', 1));
      bindClick('btn-victory-menu', () => this._emit('goMenu'));

      this.syncAudioControls();
    }

    hideAllScreens() {
      const screenIds = [
        'intro-overlay', 'main-menu-screen', 'level-select-screen',
        'how-to-play-screen', 'settings-screen', 'credits-screen',
        'gameplay-hud', 'level-intro-screen', 'pause-screen',
        'level-complete-screen', 'game-over-screen', 'victory-screen'
      ];
      for (let i = 0; i < screenIds.length; i += 1) {
        if (this._els[screenIds[i]]) {
          this._els[screenIds[i]].classList.add('hidden');
        }
      }
    }

    syncForState(state, payload = {}) {
      this.hideAllScreens();
      this.subScreen = null;
      this.howtoReturnTo = null;

      if (state === 'INTRO') {
        this._els['intro-overlay'].classList.remove('hidden');
      } else if (state === 'MAIN_MENU') {
        this._els['main-menu-screen'].classList.remove('hidden');
        this.refreshMenuBadge();
        this.syncAudioControls();
      } else if (state === 'LEVEL_INTRO') {
        this._els['level-intro-screen'].classList.remove('hidden');
        this.populateLevelIntro(payload.level);
      } else if (state === 'PLAYING' || state === 'INTERACTING') {
        this._els['gameplay-hud'].classList.remove('hidden');
      } else if (state === 'PAUSED') {
        this._els['gameplay-hud'].classList.remove('hidden');
        this._els['pause-screen'].classList.remove('hidden');
      } else if (state === 'LEVEL_COMPLETE') {
        this._els['level-complete-screen'].classList.remove('hidden');
        this.populateLevelComplete(payload);
      } else if (state === 'GAME_OVER') {
        this._els['game-over-screen'].classList.remove('hidden');
        this._els['gameover-reason'].textContent = payload.reason || 'A sentry caught you in the reef!';
      } else if (state === 'VICTORY') {
        this._els['victory-screen'].classList.remove('hidden');
        if (this._els['victory-summary'] && payload.elapsed != null) {
          this._els['victory-summary'].textContent = `Final Chamber Restored in ${payload.elapsed.toFixed(1)}s. All five Atoll-Current Ledgers are synchronized!`;
        }
      }
    }

    openSubScreen(name, returnTo = 'main') {
      this.subScreen = name;
      this.howtoReturnTo = returnTo;
      this._els['main-menu-screen'].classList.add('hidden');
      if (name === 'levels') {
        this.renderLevelCards();
        this._els['level-select-screen'].classList.remove('hidden');
      } else if (name === 'howto') {
        this._els['how-to-play-screen'].classList.remove('hidden');
      } else if (name === 'settings') {
        this.syncAudioControls();
        this._els['settings-screen'].classList.remove('hidden');
      } else if (name === 'credits') {
        this._els['credits-screen'].classList.remove('hidden');
      }
    }

    closeSubScreen() {
      this.subScreen = null;
      this._els['level-select-screen'].classList.add('hidden');
      this._els['how-to-play-screen'].classList.add('hidden');
      this._els['settings-screen'].classList.add('hidden');
      this._els['credits-screen'].classList.add('hidden');
      this._els['main-menu-screen'].classList.remove('hidden');
    }

    refreshMenuBadge() {
      const done = this.saveManager.data.completedLevels.length;
      if (this._els['menu-progress-badge']) {
        this._els['menu-progress-badge'].textContent = `Chambers Restored: ${done} / 5`;
      }
      if (this._els['btn-play']) {
        this._els['btn-play'].textContent = done > 0 ? `Continue (Chamber ${this.saveManager.getHighestUnlockedLevel()})` : 'Play Adventure';
      }
    }

    syncAudioControls() {
      const muted = this.audioManager.muted;
      if (this._els['menu-sound-icon']) this._els['menu-sound-icon'].textContent = muted ? '🔇' : '🔊';
      if (this._els['menu-sound-label']) this._els['menu-sound-label'].textContent = muted ? 'Audio Off' : 'Audio On';
      if (this._els['btn-hud-mute']) this._els['btn-hud-mute'].textContent = muted ? '🔇' : '🔊';
      if (this._els['btn-settings-mute']) this._els['btn-settings-mute'].textContent = muted ? 'Muted' : 'Enabled';
      if (this._els['slider-music-vol']) this._els['slider-music-vol'].value = Math.round(this.audioManager.musicVolume * 100);
      if (this._els['slider-sfx-vol']) this._els['slider-sfx-vol'].value = Math.round(this.audioManager.sfxVolume * 100);
    }

    renderLevelCards() {
      const grid = this._els['level-cards-grid'];
      if (!grid) return;
      grid.innerHTML = '';
      const configs = this.levelManager.getLevelConfigs();

      for (let i = 0; i < configs.length; i += 1) {
        const cfg = configs[i];
        const unlocked = this.saveManager.isLevelUnlocked(cfg.id);
        const completed = this.saveManager.isLevelCompleted(cfg.id);
        const bestTime = this.saveManager.getBestTime(cfg.id);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = `level-card${unlocked ? '' : ' locked'}`;
        card.disabled = !unlocked;

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'level-thumb';
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 160;
        thumbCanvas.height = 100;
        this.levelManager.renderThumbnail(thumbCanvas, cfg.id);
        thumbWrap.appendChild(thumbCanvas);

        const numEl = document.createElement('span');
        numEl.className = 'level-card-num';
        numEl.textContent = `CHAMBER ${cfg.id}`;

        const titleEl = document.createElement('span');
        titleEl.className = 'level-card-title';
        titleEl.textContent = cfg.name;

        const diffEl = document.createElement('span');
        diffEl.className = 'level-card-diff';
        diffEl.textContent = cfg.difficulty;

        const statusEl = document.createElement('span');
        statusEl.className = `level-card-status${completed ? ' completed' : ''}`;
        if (!unlocked) {
          statusEl.textContent = '🔒 Locked';
        } else if (completed) {
          statusEl.textContent = bestTime !== null ? `✓ Cleared (${bestTime.toFixed(1)}s)` : '✓ Cleared';
        } else {
          statusEl.textContent = '● Unlocked';
        }

        card.appendChild(thumbWrap);
        card.appendChild(numEl);
        card.appendChild(titleEl);
        card.appendChild(diffEl);
        card.appendChild(statusEl);

        if (unlocked) {
          card.addEventListener('click', () => {
            this.audioManager.ensureContext();
            this._emit('playLevel', cfg.id);
          });
        }
        grid.appendChild(card);
      }
    }

    setIntroCaption(text) {
      if (this._els['intro-caption-text']) {
        this._els['intro-caption-text'].textContent = text;
      }
    }

    populateLevelIntro(level) {
      if (!level) return;
      this._els['intro-level-num'].textContent = `CHAMBER ${level.id} • ${level.difficulty.toUpperCase()}`;
      this._els['intro-level-title'].textContent = level.name;
      this._els['intro-level-desc'].textContent = level.description;
      const meta = this._els['intro-level-meta'];
      meta.innerHTML = `<span>Abacus Nodes: ${level.abacusNodes.length}</span>` +
        `<span>Sentries: ${level.sentries.length}</span>` +
        `<span>Tide Barriers: ${level.barriers.length}</span>`;
    }

    populateLevelComplete(payload) {
      const level = payload.level;
      if (level) {
        this._els['complete-level-title'].textContent = `${level.name} Restored!`;
      }
      const elapsed = typeof payload.elapsed === 'number' ? payload.elapsed.toFixed(1) : '0.0';
      const best = level ? this.saveManager.getBestTime(level.id) : null;
      this._els['complete-stats'].textContent = `Completion Time: ${elapsed}s${best ? `  •  Best: ${best.toFixed(1)}s` : ''}`;
      if (this._els['btn-next-level']) {
        this._els['btn-next-level'].style.display = (level && level.id < 5) ? 'inline-block' : 'none';
      }
    }

    updateHUD(level, player, puzzleManager, activeNode, nearbyNode, isInteracting) {
      if (!level) return;

      this._els['hud-level-badge'].textContent = `Level ${level.id}/5`;
      this._els['hud-level-name'].textContent = level.name;
      const solvedCount = puzzleManager.getSolvedCount();
      this._els['hud-ledger-progress'].textContent = `Ledger Nodes: ${solvedCount} / ${level.abacusNodes.length}`;

      if (this._els['hud-objective-sub']) {
        this._els['hud-objective-sub'].textContent = typeof level.remainingTime === 'number'
          ? 'Complete the ledger before it locks!'
          : 'Balance every node to restore the reef!';
      }

      // Countdown timer when applicable (Level 5)
      if (typeof level.remainingTime === 'number') {
        this._els['hud-timer-box'].classList.remove('hidden');
        const totalSec = Math.max(0, Math.ceil(level.remainingTime));
        const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const secs = String(totalSec % 60).padStart(2, '0');
        this._els['hud-timer-value'].textContent = `${mins}:${secs}`;
      } else {
        this._els['hud-timer-box'].classList.add('hidden');
      }

      // Separate Target Sums & Current Sums pills (Reference Layout)
      const focusNode = activeNode || nearbyNode || level.abacusNodes.find((n) => !n.solved) || level.abacusNodes[0];
      const targetsEl = this._els['hud-target-sums'];
      const currentsEl = this._els['hud-current-sums'];
      if (targetsEl && currentsEl && focusNode) {
        const targetParts = [];
        const currentParts = [];
        for (let c = 0; c < focusNode.columns.length; c += 1) {
          const col = focusNode.columns[c];
          targetParts.push(`<span class="hud-sum-num">${col.target}</span>`);
          const cls = col.solved ? ' solved' : (col.currentSum > col.target ? ' over' : '');
          currentParts.push(`<span class="hud-sum-num${cls}">${col.currentSum}</span>`);
        }
        targetsEl.innerHTML = targetParts.join('<span class="hud-sum-sep">|</span>');
        currentsEl.innerHTML = currentParts.join('<span class="hud-sum-sep">|</span>');
      }

      // Noise meter
      const noisePct = Math.round(player.noise);
      this._els['hud-noise-val'].textContent = `${noisePct}%`;
      this._els['hud-noise-fill'].style.width = `${noisePct}%`;

      // Right-Side Sentry Warning Panel + Tide Barrier Status
      const sentryDot = this._els['hud-sentry-status'];
      const sentryBadge = this._els['hud-sentry-badge'];
      let maxSentry = 'CALM';
      for (let i = 0; i < level.sentries.length; i += 1) {
        const st = level.sentries[i].state;
        if (st === 'ALERT') {
          maxSentry = 'ALERT';
          break;
        }
        if (st === 'SUSPICIOUS' || st === 'INVESTIGATING') {
          maxSentry = 'SUSPICIOUS';
        }
      }
      if (!level.sentries.length) {
        sentryDot.textContent = 'No Sentries Active';
      } else if (maxSentry === 'ALERT') {
        sentryDot.textContent = 'Sentry Alert!';
      } else if (maxSentry === 'SUSPICIOUS') {
        sentryDot.textContent = 'Investigating...';
      } else {
        sentryDot.textContent = 'Sentry Patrolling...';
      }
      if (sentryBadge) {
        sentryBadge.textContent = maxSentry === 'SUSPICIOUS' ? '?' : '!';
        sentryBadge.className = 'sentry-alert-icon ' + (
          maxSentry === 'ALERT' ? 'status-alert' : maxSentry === 'SUSPICIOUS' ? 'status-suspicious' : 'status-calm'
        );
      }

      // Tide barrier status sub-line
      const barrierDot = this._els['hud-barrier-status'];
      let bStatus = 'OPEN';
      for (let i = 0; i < level.barriers.length; i += 1) {
        const ph = level.barriers[i].phase;
        if (ph === 'CLOSED' || ph === 'GROWING') {
          bStatus = 'CLOSED';
          break;
        }
        if (ph === 'WARNING') bStatus = 'WARNING';
      }
      barrierDot.textContent = level.barriers.length ? `Tide Gate: ${bStatus}` : 'Tide Gate: Clear';

      // Top-center seashell tutorial pill
      const tutEl = this._els['hud-tutorial-banner'];
      const tutText = this._els['hud-tutorial-text'];
      if (level.tutorialSteps && level.tutorialSteps.length && !isInteracting) {
        const stepIdx = Math.min(level.tutorialSteps.length - 1, solvedCount);
        if (tutText) tutText.textContent = level.tutorialSteps[stepIdx];
        tutEl.classList.remove('hidden');
      } else if (isInteracting) {
        if (tutText) tutText.textContent = 'Slide the beads to balance the columns!';
        tutEl.classList.remove('hidden');
      } else {
        tutEl.classList.add('hidden');
      }

      // Interaction prompt
      const promptEl = this._els['hud-interaction-prompt'];
      if (!isInteracting && nearbyNode) {
        const solvedIds = puzzleManager.getSolvedIds();
        if (nearbyNode.isLocked(solvedIds)) {
          promptEl.innerHTML = `<strong>${nearbyNode.name}</strong> locked — balance prerequisite nodes first!`;
        } else {
          promptEl.innerHTML = `Press <kbd>E</kbd> or Click to Operate <strong>${nearbyNode.name}</strong>`;
        }
        promptEl.classList.remove('hidden');
      } else {
        promptEl.classList.add('hidden');
      }
    }
  }

  const exportsObj = { UIManager };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.UIManager = UIManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
