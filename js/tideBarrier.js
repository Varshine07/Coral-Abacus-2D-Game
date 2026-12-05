(function (root) {
  'use strict';

  const BARRIER_PHASES = Object.freeze({
    OPEN: 'OPEN',
    WARNING: 'WARNING',
    GROWING: 'GROWING',
    CLOSED: 'CLOSED',
    RETRACTING: 'RETRACTING'
  });

  class TideBarrier {
    constructor(config) {
      this.id = config.id || 'barrier';
      this.x = config.x;
      this.y = config.y;
      this.w = config.w || 28;
      this.maxH = config.h || 110;

      this.openDuration = config.openDuration || 3.4;
      this.warnDuration = config.warnDuration || 1.6;
      this.growDuration = config.growDuration || 0.7;
      this.closedDuration = config.closedDuration || 2.8;
      this.retractDuration = config.retractDuration || 0.7;

      this.cycleLength = this.openDuration + this.warnDuration + this.growDuration + this.closedDuration + this.retractDuration;
      this.timer = config.phaseOffset ? (config.phaseOffset % this.cycleLength) : 0;

      this.phase = BARRIER_PHASES.OPEN;
      this.growth = 0; // 0 = fully retracted, 1 = fully calcified
      this.countdownSeconds = 0;
    }

    isBlocking() {
      return this.growth >= 0.6;
    }

    getCollisionBox() {
      const currentH = this.maxH * this.growth;
      return {
        x: this.x,
        y: this.y + (this.maxH - currentH),
        w: this.w,
        h: currentH
      };
    }

    update(dt, audioManager = null) {
      const prevPhase = this.phase;
      this.timer = (this.timer + dt) % this.cycleLength;

      let t = this.timer;
      if (t < this.openDuration) {
        this.phase = BARRIER_PHASES.OPEN;
        this.growth = 0;
        this.countdownSeconds = (this.openDuration + this.warnDuration) - t;
      } else if ((t -= this.openDuration) < this.warnDuration) {
        this.phase = BARRIER_PHASES.WARNING;
        this.growth = 0.08 + 0.08 * Math.sin(t * 14);
        this.countdownSeconds = this.warnDuration - t;
      } else if ((t -= this.warnDuration) < this.growDuration) {
        this.phase = BARRIER_PHASES.GROWING;
        this.growth = Math.min(1, t / this.growDuration);
        this.countdownSeconds = 0;
      } else if ((t -= this.growDuration) < this.closedDuration) {
        this.phase = BARRIER_PHASES.CLOSED;
        this.growth = 1;
        this.countdownSeconds = this.closedDuration - t;
      } else {
        t -= this.closedDuration;
        this.phase = BARRIER_PHASES.RETRACTING;
        this.growth = Math.max(0, 1 - t / this.retractDuration);
        this.countdownSeconds = 0;
      }

      if (prevPhase !== this.phase && this.phase === BARRIER_PHASES.GROWING && audioManager) {
        audioManager.playSfx('barrier');
      }
    }

    render(ctx) {
      const box = this.getCollisionBox();
      ctx.save();

      // Anchor coral socket at floor & ceiling outline
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = this.phase === BARRIER_PHASES.WARNING ? '#fbbf24' : '#38f9d7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(this.x - 4, this.y + this.maxH - 8, this.w + 8, 10, 4);
      ctx.fill();
      ctx.stroke();

      // Warning shimmer column before activation
      if (this.phase === BARRIER_PHASES.WARNING) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.fillRect(this.x, this.y, this.w, this.maxH);
        ctx.strokeStyle = '#fbbf24';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(this.x, this.y, this.w, this.maxH);
        ctx.setLineDash([]);
      }

      // Calcified coral crystals
      if (this.growth > 0.05) {
        const grad = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
        grad.addColorStop(0, '#fda4af');
        grad.addColorStop(0.5, '#f59e0b');
        grad.addColorStop(1, '#9f1239');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, box.w, box.h, 8);
        ctx.fill();
        ctx.stroke();

        // Crystal ridges
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        for (let ry = box.y + 14; ry < box.y + box.h - 10; ry += 18) {
          ctx.moveTo(box.x + 4, ry);
          ctx.lineTo(box.x + box.w - 4, ry + 6);
        }
        ctx.stroke();
      }

      // Visual countdown badge above gate
      if (this.phase === BARRIER_PHASES.WARNING || this.phase === BARRIER_PHASES.CLOSED) {
        const cx = this.x + this.w * 0.5;
        ctx.fillStyle = 'rgba(7, 25, 54, 0.88)';
        ctx.beginPath();
        ctx.roundRect(cx - 22, this.y - 24, 44, 18, 6);
        ctx.fill();
        ctx.fillStyle = this.phase === BARRIER_PHASES.WARNING ? '#fbbf24' : '#fda4af';
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        const txt = this.phase === BARRIER_PHASES.WARNING
          ? `! ${this.countdownSeconds.toFixed(1)}s`
          : `${this.countdownSeconds.toFixed(1)}s`;
        ctx.fillText(txt, cx, this.y - 11);
      }

      ctx.restore();
    }
  }

  const exportsObj = { TideBarrier, BARRIER_PHASES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.TideBarrier = TideBarrier;
    root.CoralAbacus.BARRIER_PHASES = BARRIER_PHASES;
  }
})(typeof window !== 'undefined' ? window : globalThis);
