(function (root) {
  'use strict';

  const SENTRY_STATES = Object.freeze({
    IDLE: 'IDLE',
    PATROL: 'PATROL',
    SUSPICIOUS: 'SUSPICIOUS',
    INVESTIGATING: 'INVESTIGATING',
    ALERT: 'ALERT',
    RETURN: 'RETURN',
    RESTING: 'RESTING'
  });

  class Sentry {
    constructor(config) {
      this.id = config.id || 'sentry';
      this.waypoints = (config.waypoints && config.waypoints.length)
        ? config.waypoints.map((p) => ({ x: p.x, y: p.y }))
        : [{ x: config.x || 500, y: config.y || 520 }];

      this.x = this.waypoints[0].x;
      this.y = this.waypoints[0].y;
      this.w = 46;
      this.h = 44;

      this.patrolSpeed = config.patrolSpeed || 72;
      this.alertSpeed = config.alertSpeed || 142;
      this.visionRange = config.visionRange || 210;
      this.hearingRange = config.hearingRange || 250;
      this.sensitivity = config.sensitivity || 1.0;

      this.facing = config.facing || 1;
      this.waypointIdx = this.waypoints.length > 1 ? 1 : 0;
      this.state = this.waypoints.length > 1 ? SENTRY_STATES.PATROL : SENTRY_STATES.IDLE;

      this.suspicion = 0; // 0..100
      this.stateTimer = 0;
      this.investigateTarget = null;
      this.bobTime = Math.random() * Math.PI * 2;
      this.sweepDir = 1;
    }

    getCenter() {
      return { x: this.x + this.w * 0.5, y: this.y + this.h * 0.5 };
    }

    setResting() {
      this.state = SENTRY_STATES.RESTING;
      this.suspicion = 0;
    }

    update(dt, player, level, collisionManager, audioManager) {
      this.bobTime += dt * 3;
      if (this.state === SENTRY_STATES.RESTING) {
        return { caught: false };
      }

      const prevState = this.state;
      const obstacles = collisionManager.getSolidObstacles(level.platforms, level.barriers);
      const sc = this.getCenter();
      const pc = player.getCenter();
      const dx = pc.x - sc.x;
      const dy = pc.y - sc.y;
      const dist = Math.hypot(dx, dy);

      const hasLOS = dist <= this.visionRange + 40 &&
        collisionManager.hasLineOfSight(sc.x, sc.y, pc.x, pc.y, obstacles);

      // Visual check: cone in front of sentry, blocked by walls or hiding alcoves
      const inFront = (this.facing > 0 && dx >= -18) || (this.facing < 0 && dx <= 18);
      const sameTier = Math.abs(dy) < 95;
      const canSeePlayer = !player.isHiding && hasLOS && inFront && sameTier && dist <= this.visionRange;

      // Acoustic check: noise waves travel through water, muffled by solid walls
      const effectiveNoiseRadius = this.hearingRange * (0.35 + (player.noise / 100) * 0.95) * this.sensitivity;
      const wallMuffle = collisionManager.hasLineOfSight(sc.x, sc.y, pc.x, pc.y, obstacles) ? 1.0 : 0.42;
      const canHearPlayer = player.noise >= 10 && dist <= effectiveNoiseRadius * wallMuffle;

      if (canSeePlayer) {
        const proximityFactor = 1.4 - (dist / this.visionRange) * 0.6;
        this.suspicion = Math.min(100, this.suspicion + 78 * proximityFactor * this.sensitivity * dt);
        this.investigateTarget = { x: pc.x - this.w * 0.5, y: this.y };
        this.facing = dx >= 0 ? 1 : -1;
      } else if (canHearPlayer) {
        const noiseFactor = (player.noise / 55) * (1.2 - dist / (effectiveNoiseRadius + 20));
        this.suspicion = Math.min(100, this.suspicion + Math.max(18, 52 * noiseFactor) * this.sensitivity * dt);
        this.investigateTarget = { x: pc.x - this.w * 0.5, y: this.y };
        this.facing = dx >= 0 ? 1 : -1;
      } else {
        this.suspicion = Math.max(0, this.suspicion - 19 * dt);
      }

      // State transitions
      if (this.suspicion >= 95 || (canSeePlayer && this.suspicion >= 72)) {
        this.state = SENTRY_STATES.ALERT;
        this.stateTimer = 3.2;
      } else if (this.state === SENTRY_STATES.ALERT) {
        if (!canSeePlayer && !canHearPlayer) {
          this.stateTimer -= dt;
          if (this.stateTimer <= 0) {
            this.state = SENTRY_STATES.INVESTIGATING;
            this.stateTimer = 2.6;
          }
        } else {
          this.stateTimer = 3.2;
        }
      } else if (this.suspicion >= 55 && this.investigateTarget) {
        if (this.state !== SENTRY_STATES.INVESTIGATING) {
          this.state = SENTRY_STATES.INVESTIGATING;
          this.stateTimer = 3.0;
        }
      } else if (this.suspicion >= 24) {
        if (this.state === SENTRY_STATES.PATROL || this.state === SENTRY_STATES.IDLE || this.state === SENTRY_STATES.RETURN) {
          this.state = SENTRY_STATES.SUSPICIOUS;
          this.stateTimer = 1.4;
        }
      } else if (this.state === SENTRY_STATES.SUSPICIOUS || this.state === SENTRY_STATES.INVESTIGATING) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && this.suspicion < 20) {
          this.state = SENTRY_STATES.RETURN;
        }
      }

      // Sound alerts on state escalation
      if (prevState !== this.state && audioManager) {
        if (this.state === SENTRY_STATES.SUSPICIOUS) {
          audioManager.playSfx('sentry_warn');
        } else if (this.state === SENTRY_STATES.ALERT) {
          audioManager.playSfx('sentry_alert');
          player.triggerStartled();
        }
      }

      // Execute state movement
      if (this.state === SENTRY_STATES.IDLE) {
        this.stateTimer -= dt;
        if (this.waypoints.length === 1) {
          // Stationary scanner alternates facing smoothly
          if (this.stateTimer <= 0) {
            this.facing *= -1;
            this.stateTimer = 2.4;
          }
        } else if (this.stateTimer <= 0) {
          this.state = SENTRY_STATES.PATROL;
        }
      } else if (this.state === SENTRY_STATES.PATROL) {
        this._moveAlongWaypoints(dt);
      } else if (this.state === SENTRY_STATES.SUSPICIOUS) {
        this.stateTimer -= dt * 0.4;
      } else if (this.state === SENTRY_STATES.INVESTIGATING) {
        if (this.investigateTarget) {
          const arrived = this._moveTowardX(this.investigateTarget.x, this.patrolSpeed * 1.12, dt, obstacles);
          if (arrived) {
            this.stateTimer -= dt;
            if (Math.floor(this.stateTimer * 2) % 2 === 0) this.facing = 1;
            else this.facing = -1;
            if (this.stateTimer <= 0 && this.suspicion < 25) {
              this.state = SENTRY_STATES.RETURN;
            }
          }
        }
      } else if (this.state === SENTRY_STATES.ALERT) {
        const targetX = pc.x - this.w * 0.5;
        this._moveTowardX(targetX, this.alertSpeed, dt, obstacles);
        if (dist <= 44 && !player.isHiding && Math.abs(dy) < 62 && hasLOS) {
          return { caught: true, reason: 'An acoustic sentry intercepted you!' };
        }
      } else if (this.state === SENTRY_STATES.RETURN) {
        const home = this.waypoints[this.waypointIdx];
        const arrived = this._moveTowardX(home.x, this.patrolSpeed, dt, obstacles);
        if (arrived) {
          this.state = this.waypoints.length > 1 ? SENTRY_STATES.PATROL : SENTRY_STATES.IDLE;
        }
      }

      return { caught: false };
    }

    _moveTowardX(targetX, speed, dt, obstacles) {
      const diff = targetX - this.x;
      if (Math.abs(diff) <= 5) return true;
      const dir = diff > 0 ? 1 : -1;
      this.facing = dir;
      const step = dir * Math.min(Math.abs(diff), speed * dt);
      const nextBox = { x: this.x + step, y: this.y, w: this.w, h: this.h };
      for (let i = 0; i < obstacles.length; i += 1) {
        const ob = obstacles[i];
        if (ob.oneWay) continue;
        if (
          nextBox.x < ob.x + ob.w &&
          nextBox.x + nextBox.w > ob.x &&
          nextBox.y < ob.y + ob.h &&
          nextBox.y + nextBox.h > ob.y
        ) {
          return true; // Blocked by wall/barrier
        }
      }
      this.x += step;
      return false;
    }

    _moveAlongWaypoints(dt) {
      if (this.waypoints.length < 2) {
        this.state = SENTRY_STATES.IDLE;
        this.stateTimer = 2.0;
        return;
      }
      const wp = this.waypoints[this.waypointIdx];
      const dx = wp.x - this.x;
      const dy = wp.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 5) {
        this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
        this.state = SENTRY_STATES.IDLE;
        this.stateTimer = 0.75;
        return;
      }
      if (Math.abs(dx) > 1) this.facing = dx > 0 ? 1 : -1;
      const step = this.patrolSpeed * dt;
      this.x += (dx / dist) * Math.min(step, dist);
      this.y += (dy / dist) * Math.min(step, dist);
    }

    render(ctx) {
      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.5 + Math.sin(this.bobTime) * 3.5;

      ctx.save();
      // Acoustic sonar pulse ring when suspicious or investigating
      if (this.state === SENTRY_STATES.SUSPICIOUS || this.state === SENTRY_STATES.INVESTIGATING) {
        const pulseProg = (this.bobTime * 0.45) % 1;
        const r = 24 + pulseProg * (this.hearingRange * 0.48);
        ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - pulseProg) * 0.42})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Red / Amber Scanning Light Cone (hidden when resting)
      if (this.state !== SENTRY_STATES.RESTING) {
        const coneColor = this.state === SENTRY_STATES.ALERT
          ? 'rgba(239, 68, 68, 0.42)'
          : (this.state === SENTRY_STATES.SUSPICIOUS || this.state === SENTRY_STATES.INVESTIGATING)
            ? 'rgba(251, 191, 36, 0.32)'
            : 'rgba(239, 68, 68, 0.24)';
        const coneGrad = ctx.createLinearGradient(cx, cy, cx + this.facing * this.visionRange, cy);
        coneGrad.addColorStop(0, coneColor);
        coneGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(cx + this.facing * 12, cy - 2);
        ctx.lineTo(cx + this.facing * this.visionRange, cy - 58);
        ctx.lineTo(cx + this.facing * this.visionRange, cy + 54);
        ctx.closePath();
        ctx.fill();
      }

      ctx.translate(cx, cy);
      ctx.scale(this.facing, 1);

      const tailWag = Math.sin(this.bobTime * 2.8) * 5;

      // Forked Metallic Robotic Tail Fin
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-32, -14 + tailWag * 0.6);
      ctx.lineTo(-26, 0);
      ctx.lineTo(-32, 14 + tailWag * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Metallic Dorsal Crest Fin
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(-14, -25);
      ctx.lineTo(4, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Charcoal-Steel Robotic Fish Hull
      const hullGrad = ctx.createRadialGradient(-4, -5, 3, 0, 0, 26);
      if (this.state === SENTRY_STATES.ALERT) {
        hullGrad.addColorStop(0, '#94a3b8');
        hullGrad.addColorStop(0.55, '#475569');
        hullGrad.addColorStop(1, '#7f1d1d');
      } else if (this.state === SENTRY_STATES.RESTING) {
        hullGrad.addColorStop(0, '#a7f3d0');
        hullGrad.addColorStop(1, '#065f46');
      } else {
        hullGrad.addColorStop(0, '#94a3b8');
        hullGrad.addColorStop(0.55, '#334155');
        hullGrad.addColorStop(1, '#0f172a');
      }

      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Armor Seam Line & Specular Rim
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(1, 0, 14, -1.1, 1.1);
      ctx.stroke();

      // Glowing Cyan / Red Side Gill Stripes
      const gillColor = this.state === SENTRY_STATES.ALERT ? '#fb7185' : '#38bdf8';
      ctx.fillStyle = gillColor;
      ctx.fillRect(-10, -4, 3, 8);
      ctx.fillRect(-5, -3, 3, 6);

      // Animated Pectoral Fin
      ctx.save();
      ctx.translate(-2, 7);
      ctx.rotate(Math.sin(this.bobTime * 3) * 0.25);
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, 10);
      ctx.lineTo(4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Mechanical Jaw / Teeth Notch
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(14, 5);
      ctx.lineTo(22, 2);
      ctx.lineTo(20, 8);
      ctx.closePath();
      ctx.fill();

      // Glowing Red Mechanical Eye
      const eyeOuter = this.state === SENTRY_STATES.RESTING
        ? '#34d399'
        : (this.state === SENTRY_STATES.SUSPICIOUS || this.state === SENTRY_STATES.INVESTIGATING)
          ? '#fbbf24'
          : '#ef4444';

      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(11, -3, 7.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = eyeOuter;
      ctx.beginPath();
      ctx.arc(12, -3, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(13, -3.5, 2.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Suspicion/Alert overhead badge
      if (this.suspicion > 15 || this.state === SENTRY_STATES.ALERT) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
        const badgeY = cy - 28;
        ctx.fillStyle = this.state === SENTRY_STATES.ALERT ? '#fb7185' : '#fbbf24';
        const symbol = this.state === SENTRY_STATES.ALERT ? '!' : '?';
        ctx.fillText(symbol, cx, badgeY);

        // Mini suspicion bar
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(cx - 18, badgeY + 5, 36, 5);
        ctx.fillStyle = this.state === SENTRY_STATES.ALERT ? '#fb7185' : '#fbbf24';
        ctx.fillRect(cx - 18, badgeY + 5, 36 * Math.min(1, this.suspicion / 100), 5);
        ctx.restore();
      }
    }
  }

  const exportsObj = { Sentry, SENTRY_STATES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.Sentry = Sentry;
    root.CoralAbacus.SENTRY_STATES = SENTRY_STATES;
  }
})(typeof window !== 'undefined' ? window : globalThis);
