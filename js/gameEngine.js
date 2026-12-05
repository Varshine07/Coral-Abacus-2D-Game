(function (root) {
  'use strict';

  const { GAME_STATES } = (typeof module !== 'undefined' && module.exports)
    ? require('./gameState')
    : root.CoralAbacus;

  const INTRO_CHAPTERS = [
    { duration: 3.8, text: 'Beneath the sunlit waves once thrived the Bioluminescent Reef—powered by ancient Atoll-Current Abacus machines.' },
    { duration: 3.8, text: 'Suddenly, the coral currents flickered. The Great Ledger fractured, leaving five reef chambers out of balance.' },
    { duration: 3.8, text: 'A young underwater explorer dives into the glowing depths, guided by a wrist beacon and lantern.' },
    { duration: 3.8, text: 'Restore all five reef chambers, slip past acoustic sentries, and reawaken the heart of the coral civilization!' }
  ];

  class GameEngine {
    constructor(canvas, managers) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stateManager = managers.stateManager;
      this.saveManager = managers.saveManager;
      this.audioManager = managers.audioManager;
      this.inputManager = managers.inputManager;
      this.animationManager = managers.animationManager;
      this.collisionManager = managers.collisionManager;
      this.player = managers.player;
      this.puzzleManager = managers.puzzleManager;
      this.levelManager = managers.levelManager;
      this.uiManager = managers.uiManager;

      this.currentLevel = null;
      this.activeAbacus = null;
      this.levelElapsed = 0;
      this.introTime = 0;
      this.victorySeqTimer = 0;
      this.pendingVictoryState = null; // 'LEVEL_COMPLETE' | 'VICTORY'
      this.globalTime = 0;
      this.rafId = null;
      this.lastTimestamp = 0;

      this._bindUIEvents();
      this.stateManager.onChange((next, prev, payload) => {
        this.uiManager.syncForState(next, payload);
        this._onStateMusic(next);
      });
    }

    _bindUIEvents() {
      this.uiManager.on('skipIntro', () => this.finishIntro());
      this.uiManager.on('replayIntro', () => this.startIntro());
      this.uiManager.on('playAdventure', () => {
        const nextLvl = this.saveManager.getHighestUnlockedLevel();
        this.startLevelIntro(nextLvl);
      });
      this.uiManager.on('playLevel', (levelId) => this.startLevelIntro(levelId));
      this.uiManager.on('beginPlay', () => {
        if (this.stateManager.is(GAME_STATES.LEVEL_INTRO)) {
          this.stateManager.setState(GAME_STATES.PLAYING);
        }
      });
      this.uiManager.on('togglePause', () => this.togglePause());
      this.uiManager.on('restartLevel', () => {
        if (this.currentLevel) {
          this.loadAndStartLevel(this.currentLevel.id, false);
        }
      });
      this.uiManager.on('nextLevel', () => {
        if (this.currentLevel && this.currentLevel.id < 5) {
          this.startLevelIntro(this.currentLevel.id + 1);
        }
      });
      this.uiManager.on('goMenu', () => {
        this.activeAbacus = null;
        this.pendingVictoryState = null;
        this.stateManager.setState(GAME_STATES.MAIN_MENU);
      });
    }

    _onStateMusic(state) {
      if (state === GAME_STATES.INTRO) {
        this.audioManager.playMusic('intro');
      } else if (state === GAME_STATES.MAIN_MENU) {
        this.audioManager.playMusic('menu');
      } else if (state === GAME_STATES.PLAYING && this.currentLevel) {
        this.audioManager.playMusic(this.currentLevel.musicTrack);
      } else if (state === GAME_STATES.VICTORY) {
        this.audioManager.playMusic('victory');
      }
    }

    start() {
      if (this.saveManager.data.introSeen) {
        this.stateManager.setState(GAME_STATES.MAIN_MENU, { force: true });
      } else {
        this.startIntro();
      }
      this.lastTimestamp = performance.now();
      const loop = (ts) => {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTimestamp) / 1000));
        this.lastTimestamp = ts;
        this.update(dt);
        this.render();
        this.inputManager.endFrame();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    startIntro() {
      this.introTime = 0;
      this.stateManager.setState(GAME_STATES.INTRO, { force: true });
    }

    finishIntro() {
      this.saveManager.markIntroSeen();
      this.stateManager.setState(GAME_STATES.MAIN_MENU);
    }

    startLevelIntro(levelId) {
      this.loadAndStartLevel(levelId, true);
    }

    loadAndStartLevel(levelId, showIntroCard = true) {
      this.currentLevel = this.levelManager.loadLevel(levelId);
      this.puzzleManager.setNodes(this.currentLevel.abacusNodes);
      this.player.reset(this.currentLevel.playerSpawn.x, this.currentLevel.playerSpawn.y);
      this.activeAbacus = null;
      this.levelElapsed = 0;
      this.victorySeqTimer = 0;
      this.pendingVictoryState = null;

      if (showIntroCard) {
        this.stateManager.setState(GAME_STATES.LEVEL_INTRO, { level: this.currentLevel, force: true });
      } else {
        this.stateManager.setState(GAME_STATES.PLAYING, { level: this.currentLevel, force: true });
      }
    }

    togglePause() {
      const st = this.stateManager.getState();
      if (st === GAME_STATES.PLAYING || st === GAME_STATES.INTERACTING) {
        this.stateManager.setState(GAME_STATES.PAUSED);
      } else if (st === GAME_STATES.PAUSED) {
        this.stateManager.setState(this.activeAbacus ? GAME_STATES.INTERACTING : GAME_STATES.PLAYING);
      }
    }

    update(dt) {
      this.globalTime += dt;
      this.animationManager.update(dt);

      const st = this.stateManager.getState();

      if (st === GAME_STATES.INTRO) {
        this._updateIntro(dt);
        return;
      }

      if (st === GAME_STATES.LEVEL_INTRO) {
        if (this.inputManager.wasAnyPressed(['Enter', 'Space'])) {
          this.stateManager.setState(GAME_STATES.PLAYING);
        }
        return;
      }

      if (st === GAME_STATES.PAUSED) {
        if (this.inputManager.wasPressed('Escape')) {
          this.togglePause();
        }
        return;
      }

      if (st === GAME_STATES.LEVEL_COMPLETE && this.inputManager.wasAnyPressed(['Enter', 'Space'])) {
        if (this.currentLevel && this.currentLevel.id < 5) {
          this.startLevelIntro(this.currentLevel.id + 1);
        }
        return;
      }

      if (st === GAME_STATES.GAME_OVER && this.inputManager.wasAnyPressed(['Enter', 'r'])) {
        if (this.currentLevel) {
          this.loadAndStartLevel(this.currentLevel.id, false);
        }
        return;
      }

      if (st !== GAME_STATES.PLAYING && st !== GAME_STATES.INTERACTING) {
        return;
      }

      // Victory sequence transition countdown after all nodes solved
      if (this.pendingVictoryState) {
        this.victorySeqTimer -= dt;
        this.currentLevel.restoredGlow = Math.min(1, this.currentLevel.restoredGlow + dt * 0.65);
        this.player.animTime += dt;
        if (this.victorySeqTimer <= 0) {
          const targetState = this.pendingVictoryState;
          this.pendingVictoryState = null;
          this.stateManager.setState(targetState, {
            level: this.currentLevel,
            elapsed: this.levelElapsed
          });
        }
        return;
      }

      this.levelElapsed += dt;

      // Global gameplay hotkeys
      if (this.inputManager.wasPressed('m')) {
        this.audioManager.toggleMute();
        this.uiManager.syncAudioControls();
      }
      if (this.inputManager.wasPressed('r')) {
        this.loadAndStartLevel(this.currentLevel.id, false);
        return;
      }

      if (st === GAME_STATES.PLAYING && this.inputManager.wasPressed('Escape')) {
        this.togglePause();
        return;
      }

      // Level 5 Ledger countdown
      if (typeof this.currentLevel.remainingTime === 'number') {
        this.currentLevel.remainingTime -= dt;
        if (this.currentLevel.remainingTime <= 0) {
          this.currentLevel.remainingTime = 0;
          this.player.setDefeat();
          this.audioManager.playSfx('game_over');
          this.stateManager.setState(GAME_STATES.GAME_OVER, {
            reason: 'The Ancient Ledger locked before synchronization completed!'
          });
          return;
        }
      }

      // Update world systems
      this.levelManager.updateEnvironment(dt);
      for (let i = 0; i < this.currentLevel.barriers.length; i += 1) {
        this.currentLevel.barriers[i].update(dt, this.audioManager);
      }
      for (let i = 0; i < this.currentLevel.abacusNodes.length; i += 1) {
        this.currentLevel.abacusNodes[i].updateAnimations(dt);
      }

      const solvedIds = this.puzzleManager.getSolvedIds();
      // Award +25s stability bonus in Level 5 for each outer pillar solved
      if (this.currentLevel.id === 5 && typeof this.currentLevel.remainingTime === 'number') {
        solvedIds.forEach((id) => {
          if (id !== 'l5_master' && !this.currentLevel.bonusAwardedIds.has(id)) {
            this.currentLevel.bonusAwardedIds.add(id);
            this.currentLevel.remainingTime += 25;
            this.animationManager.spawnFloatingText(this.player.x + 18, this.player.y - 24, '+25s LEDGER STABILITY!', '#fde68a');
          }
        });
      }

      let nearbyNode = null;
      for (let i = 0; i < this.currentLevel.abacusNodes.length; i += 1) {
        const node = this.currentLevel.abacusNodes[i];
        if (node.isNearPlayer(this.player)) {
          nearbyNode = node;
          break;
        }
      }

      if (st === GAME_STATES.INTERACTING && this.activeAbacus) {
        this.player.update(dt, this.inputManager, this.currentLevel, this.collisionManager, this.animationManager, true);
        this.activeAbacus.handleInteractiveInput(dt, this.inputManager, this.player, this.audioManager, this.animationManager);

        if (this.inputManager.wasAnyPressed(['e', 'Escape']) || this.activeAbacus.requestClose) {
          this.activeAbacus.requestClose = false;
          this.activeAbacus.dragging = null;
          this.activeAbacus = null;
          this.audioManager.playSfx('abacus_close');
          this.stateManager.setState(GAME_STATES.PLAYING);
        } else if (this.activeAbacus.solved && this.puzzleManager.isAllSolved()) {
          this._triggerLevelWin();
          return;
        }
      } else {
        this.player.update(dt, this.inputManager, this.currentLevel, this.collisionManager, this.animationManager, false);

        // Open abacus via E or clicking nearby abacus shrine
        let clickedNode = false;
        if (this.inputManager.pointer.justDown && nearbyNode) {
          const px = this.inputManager.pointer.x;
          const py = this.inputManager.pointer.y;
          if (
            px >= nearbyNode.x - 16 && px <= nearbyNode.x + nearbyNode.w + 16 &&
            py >= nearbyNode.y - 16 && py <= nearbyNode.y + nearbyNode.h + 16
          ) {
            clickedNode = true;
          }
        }

        if ((this.inputManager.wasPressed('e') || clickedNode) && nearbyNode) {
          if (nearbyNode.isLocked(solvedIds)) {
            this.audioManager.playSfx('incorrect');
            this.animationManager.spawnFloatingText(nearbyNode.x + 32, nearbyNode.y - 20, 'Balance prerequisite nodes first!', '#fb7185');
          } else {
            this.activeAbacus = nearbyNode;
            this.audioManager.playSfx('abacus_open');
            this.stateManager.setState(GAME_STATES.INTERACTING);
          }
        }
      }

      // Update Sentries
      for (let i = 0; i < this.currentLevel.sentries.length; i += 1) {
        const res = this.currentLevel.sentries[i].update(
          dt,
          this.player,
          this.currentLevel,
          this.collisionManager,
          this.audioManager
        );
        if (res.caught) {
          this.activeAbacus = null;
          this.player.setDefeat();
          this.audioManager.playSfx('game_over');
          this.stateManager.setState(GAME_STATES.GAME_OVER, { reason: res.reason });
          return;
        }
      }

      this.uiManager.updateHUD(
        this.currentLevel,
        this.player,
        this.puzzleManager,
        this.activeAbacus,
        nearbyNode,
        this.stateManager.is(GAME_STATES.INTERACTING)
      );
    }

    _triggerLevelWin() {
      this.activeAbacus = null;
      this.stateManager.setState(GAME_STATES.PLAYING);
      this.player.setVictory();
      this.saveManager.recordLevelCompletion(this.currentLevel.id, this.levelElapsed, 5);

      // Calm all sentries on victory
      for (let i = 0; i < this.currentLevel.sentries.length; i += 1) {
        this.currentLevel.sentries[i].setResting();
      }
      this.animationManager.spawnBurst(640, 320, '#38f9d7', 40);
      this.animationManager.spawnBurst(640, 320, '#fbbf24', 32);

      if (this.currentLevel.id === 5) {
        this.audioManager.playSfx('victory');
        this.victorySeqTimer = 2.6;
        this.pendingVictoryState = GAME_STATES.VICTORY;
      } else {
        this.audioManager.playSfx('level_complete');
        this.victorySeqTimer = 1.4;
        this.pendingVictoryState = GAME_STATES.LEVEL_COMPLETE;
      }
    }

    _updateIntro(dt) {
      this.introTime += dt;
      if (this.inputManager.wasAnyPressed(['Space', 'Escape', 'Enter'])) {
        this.finishIntro();
        return;
      }
      let acc = 0;
      let caption = INTRO_CHAPTERS[INTRO_CHAPTERS.length - 1].text;
      for (let i = 0; i < INTRO_CHAPTERS.length; i += 1) {
        acc += INTRO_CHAPTERS[i].duration;
        if (this.introTime < acc) {
          caption = INTRO_CHAPTERS[i].text;
          break;
        }
      }
      this.uiManager.setIntroCaption(caption);
      if (this.introTime >= acc) {
        this.finishIntro();
      }
    }

    render() {
      const ctx = this.ctx;
      const st = this.stateManager.getState();

      ctx.clearRect(0, 0, 1280, 720);

      if (st === GAME_STATES.INTRO) {
        this._renderIntroScene(ctx);
        return;
      }

      if (st === GAME_STATES.MAIN_MENU) {
        this._renderMenuBackdrop(ctx);
        return;
      }

      if (!this.currentLevel) {
        this._renderMenuBackdrop(ctx);
        return;
      }

      // World Render with subtle camera parallax
      const parallaxX = ((this.player.x + this.player.w * 0.5) - 640) * 0.14;
      this.levelManager.renderBackground(ctx, this.currentLevel, this.globalTime, this.currentLevel.restoredGlow, parallaxX);
      this.animationManager.renderAmbient(ctx, 1 + this.currentLevel.restoredGlow, parallaxX);
      this.levelManager.renderGeometry(ctx, this.currentLevel, this.globalTime);

      // Barriers
      for (let i = 0; i < this.currentLevel.barriers.length; i += 1) {
        this.currentLevel.barriers[i].render(ctx);
      }

      // Linked Resonance Energy Beams between prerequisite and master nodes (Levels 3 & 5)
      this._renderLinkedCurrentBeams(ctx);

      // Abacus world shrines
      const solvedIds = this.puzzleManager.getSolvedIds();
      for (let i = 0; i < this.currentLevel.abacusNodes.length; i += 1) {
        const node = this.currentLevel.abacusNodes[i];
        node.renderWorldNode(ctx, node.isNearPlayer(this.player), node.isLocked(solvedIds));
      }

      // Sentries
      for (let i = 0; i < this.currentLevel.sentries.length; i += 1) {
        this.currentLevel.sentries[i].render(ctx);
      }

      // Player
      this.player.render(ctx);

      // Foreground ripples, bursts & floating texts
      this.animationManager.renderForegroundEffects(ctx);

      // Interactive Abacus Panel Overlay
      if (st === GAME_STATES.INTERACTING && this.activeAbacus) {
        this.activeAbacus.renderInteractivePanel(ctx);
      }
    }

    _renderLinkedCurrentBeams(ctx) {
      const nodes = this.currentLevel.abacusNodes;
      const byId = new Map();
      for (let i = 0; i < nodes.length; i += 1) {
        byId.set(nodes[i].id, nodes[i]);
      }

      ctx.save();
      for (let i = 0; i < nodes.length; i += 1) {
        const target = nodes[i];
        if (!target.requiresSolvedIds || !target.requiresSolvedIds.length) continue;
        const tx = target.x + target.w * 0.5;
        const ty = target.y + target.h * 0.5;
        for (let k = 0; k < target.requiresSolvedIds.length; k += 1) {
          const src = byId.get(target.requiresSolvedIds[k]);
          if (!src) continue;
          const sx = src.x + src.w * 0.5;
          const sy = src.y + src.h * 0.5;

          ctx.strokeStyle = src.solved
            ? (this.currentLevel.restoredGlow > 0 ? '#fde047' : 'rgba(56, 249, 215, 0.55)')
            : 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = src.solved ? (3 + this.currentLevel.restoredGlow * 3) : 1.5;
          ctx.setLineDash(src.solved ? [] : [6, 6]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo((sx + tx) * 0.5, Math.min(sy, ty) - 42, tx, ty);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _renderIntroScene(ctx) {
      const t = this.introTime;
      const panX = Math.sin(t * 0.25) * 45;
      const flicker = t > 3.8 && t < 11.4 ? (0.48 + 0.52 * Math.abs(Math.sin(t * 9))) : 1.0;

      const grad = ctx.createLinearGradient(0, 0, 0, 720);
      grad.addColorStop(0, '#169cc2');
      grad.addColorStop(0.55, '#0d6e9e');
      grad.addColorStop(1, '#06335e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      // Sunlit turquoise light rays
      ctx.save();
      for (let i = 0; i < 7; i += 1) {
        const rx = 100 + i * 195 + panX * 0.5;
        ctx.fillStyle = `rgba(165, 243, 252, ${0.18 * flicker})`;
        ctx.beginPath();
        ctx.moveTo(rx - 30, 0);
        ctx.lineTo(rx + 60, 0);
        ctx.lineTo(rx + 195, 720);
        ctx.lineTo(rx - 90, 720);
        ctx.closePath();
        ctx.fill();
      }

      // Glowing Coral Towers & Golden Abacus Civilization
      for (let i = 0; i < 5; i += 1) {
        const tx = 180 + i * 230 - panX;
        const th = 220 + (i % 3) * 70;
        ctx.fillStyle = '#15446b';
        ctx.strokeStyle = flicker < 0.7 ? '#fb7185' : '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(tx - 46, 620 - th, 92, th, 16);
        ctx.fill();
        ctx.stroke();

        // Ornate golden rails & cyan/purple beads on each tower
        for (let r = 0; r < 3; r += 1) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(tx - 28, 620 - th + 48 + r * 28);
          ctx.lineTo(tx + 28, 620 - th + 48 + r * 28);
          ctx.stroke();
          ctx.fillStyle = flicker < 0.7 ? '#ef4444' : (r % 2 === 0 ? '#38bdf8' : '#c084fc');
          ctx.beginPath();
          ctx.arc(tx + Math.sin(t * 2 + r + i) * 16, 620 - th + 48 + r * 28, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Ocean floor & coral framing
      ctx.fillStyle = '#0e3c62';
      ctx.fillRect(0, 610, 1280, 110);
      this.levelManager._drawCoralCluster(ctx, 75, 622, 105, '#a855f7', t, 0.9);
      this.levelManager._drawCoralCluster(ctx, 1205, 622, 115, '#ec4899', t + 1, 0.9);

      // Moving Ocean Current Ribbon
      ctx.strokeStyle = `rgba(103, 232, 249, ${0.55 * flicker})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let x = 0; x <= 1280; x += 40) {
        const y = 320 + Math.sin(x * 0.012 + t * 2.6) * 32;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Ancient Incomplete Ledger Hologram (midway)
      if (t >= 3.5 && t <= 11.8) {
        ctx.fillStyle = 'rgba(7, 32, 68, 0.92)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(490, 125, 300, 130, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ANCIENT LEDGER: UNSTABLE', 640, 175);
        ctx.fillStyle = '#67e8f9';
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillText('5 CHAMBERS REQUIRE BALANCE', 640, 214);
      }

      // Smooth Character Entrance from Left
      if (t >= 7.2) {
        const enterProgress = Math.min(1, (t - 7.2) / 3.0);
        this.player.x = -50 + enterProgress * 310;
        this.player.y = 550;
        this.player.facing = 1;
        this.player.animTime = t;
        this.player.animState = enterProgress < 1 ? 'walk' : 'idle';
        this.player.render(ctx);
      }

      ctx.restore();
      this.animationManager.renderAmbient(ctx, flicker, panX * 0.25);
    }

    _renderMenuBackdrop(ctx) {
      const t = this.globalTime;
      const cfg = this.levelManager.getLevelConfig(1);
      const mockLevel = {
        theme: cfg.theme,
        coralColors: cfg.theme.coralColors
      };
      this.levelManager.renderBackground(ctx, mockLevel, t, 0.15, Math.sin(t * 0.25) * 18);
      this.animationManager.renderAmbient(ctx, 1.15, Math.sin(t * 0.25) * 18);
    }
  }

  const exportsObj = { GameEngine, INTRO_CHAPTERS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.GameEngine = GameEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
