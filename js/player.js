(function (root) {
  'use strict';

  const { rectsOverlap } = (typeof module !== 'undefined' && module.exports)
    ? require('./collisionManager')
    : root.CoralAbacus.CollisionUtils;

  const PLAYER_ANIMS = Object.freeze({
    IDLE: 'idle',
    WALK: 'walk',
    RUN: 'run',
    INTERACT: 'interact',
    SLIDE_BEAD: 'slide_bead',
    HIDE: 'hide',
    STARTLED: 'startled',
    VICTORY: 'victory',
    DEFEAT: 'defeat'
  });

  class Player {
    constructor(x = 120, y = 520) {
      this.x = x;
      this.y = y;
      this.w = 38;
      this.h = 60;
      this.baseH = 60;
      this.crouchH = 44;

      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 right, -1 left
      this.onGround = false;
      this.onLadder = false;
      this.isCrouching = false;
      this.isHiding = false;
      this.inHidingZone = false;
      this.onNoisyFloor = false;

      this.animState = PLAYER_ANIMS.IDLE;
      this.animTime = 0;
      this.slideTimer = 0;
      this.startledTimer = 0;

      // Noise system (0..100)
      this.noise = 0;
      this.rippleCooldown = 0;
      this.stepSoundTimer = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.h = this.baseH;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.onLadder = false;
      this.isCrouching = false;
      this.isHiding = false;
      this.inHidingZone = false;
      this.onNoisyFloor = false;
      this.animState = PLAYER_ANIMS.IDLE;
      this.animTime = 0;
      this.slideTimer = 0;
      this.startledTimer = 0;
      this.noise = 0;
      this.rippleCooldown = 0;
    }

    getCenter() {
      return { x: this.x + this.w * 0.5, y: this.y + this.h * 0.5 };
    }

    addNoise(amount, animationManager = null, color = '#fbbf24') {
      this.noise = Math.min(100, this.noise + amount);
      if (animationManager && amount >= 6 && this.rippleCooldown <= 0) {
        const c = this.getCenter();
        const radius = 70 + this.noise * 2.1;
        animationManager.spawnRipple(c.x, c.y, radius, color);
        this.rippleCooldown = 0.28;
      }
    }

    triggerSlideBeadAnim() {
      this.slideTimer = 0.28;
      this.animState = PLAYER_ANIMS.SLIDE_BEAD;
    }

    triggerStartled() {
      this.startledTimer = 0.55;
      this.animState = PLAYER_ANIMS.STARTLED;
    }

    setVictory() {
      this.animState = PLAYER_ANIMS.VICTORY;
    }

    setDefeat() {
      this.animState = PLAYER_ANIMS.DEFEAT;
    }

    update(dt, input, level, collisionManager, animationManager, isInteracting = false) {
      this.animTime += dt;
      if (this.rippleCooldown > 0) this.rippleCooldown -= dt;
      if (this.slideTimer > 0) this.slideTimer -= dt;
      if (this.startledTimer > 0) this.startledTimer -= dt;

      // Natural noise decay
      this.noise = Math.max(0, this.noise - 24 * dt);
      if (this.stepSoundTimer > 0) this.stepSoundTimer -= dt;

      if (isInteracting) {
        this.vx = 0;
        this.vy = 0;
        this.animState = this.slideTimer > 0 ? PLAYER_ANIMS.SLIDE_BEAD : PLAYER_ANIMS.INTERACT;
        return;
      }

      const moveLeft = input.isAnyDown(['a', 'ArrowLeft']);
      const moveRight = input.isAnyDown(['d', 'ArrowRight']);
      const moveUp = input.isAnyDown(['w', 'ArrowUp']);
      const moveDown = input.isAnyDown(['s', 'ArrowDown']);
      const runHeld = input.isDown('Shift');
      const hideHeld = input.isDown('Space');

      // Check hiding zones
      this.inHidingZone = false;
      const hidingAreas = level.hidingAreas || [];
      for (let i = 0; i < hidingAreas.length; i += 1) {
        if (rectsOverlap(this, hidingAreas[i])) {
          this.inHidingZone = true;
          break;
        }
      }

      // Check noisy floors
      this.onNoisyFloor = false;
      const noisyZones = level.noisyZones || [];
      for (let i = 0; i < noisyZones.length; i += 1) {
        if (rectsOverlap(this, noisyZones[i])) {
          this.onNoisyFloor = true;
          break;
        }
      }

      // Check climbable ladders/vents (prefer ladder leading in desired climb direction when stacked)
      let overlappingLadder = null;
      const ladders = level.ladders || [];
      const cx = this.x + this.w * 0.5;
      const footY = this.y + this.h;
      for (let i = 0; i < ladders.length; i += 1) {
        const ld = ladders[i];
        if (cx >= ld.x && cx <= ld.x + ld.w && footY >= ld.y && this.y <= ld.y + ld.h) {
          if (!overlappingLadder) {
            overlappingLadder = ld;
          } else if (moveUp && ld.y < overlappingLadder.y) {
            overlappingLadder = ld;
          } else if (moveDown && (ld.y + ld.h) > (overlappingLadder.y + overlappingLadder.h)) {
            overlappingLadder = ld;
          }
        }
      }

      this.isCrouching = (moveDown && !overlappingLadder) || hideHeld;
      this.isHiding = this.inHidingZone && (hideHeld || moveDown);

      // Adjust hitbox height cleanly when crouching
      const targetH = this.isCrouching ? this.crouchH : this.baseH;
      if (targetH !== this.h) {
        this.y += (this.h - targetH);
        this.h = targetH;
      }

      const dirX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      if (dirX !== 0) this.facing = dirX;

      let speed = 190;
      if (this.isCrouching) {
        speed = 105;
      } else if (runHeld) {
        speed = 295;
      }

      this.vx = dirX * speed;

      // Apply ocean current channels if active
      let currentPushX = 0;
      let currentPushY = 0;
      const currents = level.currents || [];
      for (let i = 0; i < currents.length; i += 1) {
        const cur = currents[i];
        if (cur.active && rectsOverlap(this, cur)) {
          currentPushX += cur.vx || 0;
          currentPushY += cur.vy || 0;
        }
      }

      // Climbing vs underwater gravity
      if (overlappingLadder && (moveUp || (moveDown && !this.onGround) || (moveDown && this.y + this.h <= overlappingLadder.y + 6))) {
        this.onLadder = true;
      } else if (!overlappingLadder || (this.onGround && !moveUp && !moveDown)) {
        this.onLadder = false;
      }

      if (this.onLadder) {
        const climbDir = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
        this.vy = climbDir * 175;
        if (moveUp && overlappingLadder && this.y + this.h <= overlappingLadder.y) {
          // Reached top of ladder cleanly onto shelf
          this.y = overlappingLadder.y - this.h;
          this.vy = 0;
          this.onLadder = false;
          this.onGround = true;
        }
      } else {
        this.vy = Math.min(460, this.vy + 760 * dt + currentPushY * dt);
        if (moveUp && this.onGround && !this.isCrouching) {
          // Gentle underwater buoyancy hop for stepping onto low coral ledges
          this.vy = -265;
          this.onGround = false;
        }
      }

      const ignoreOneWay = Boolean(moveDown && !this.onLadder);
      collisionManager.moveAndCollide(
        this,
        (this.vx + currentPushX) * dt,
        this.vy * dt,
        level.platforms,
        level.barriers,
        ignoreOneWay,
        { active: this.onLadder, climbingDown: Boolean(moveDown) }
      );

      // Disengage ladder cleanly when reaching the bottom floor while climbing down
      if (this.onLadder && moveDown && this.onGround && overlappingLadder && this.y + this.h > overlappingLadder.y + 16) {
        this.onLadder = false;
      }

      // Noise calculation from movement
      const isMovingHoriz = Math.abs(dirX) > 0;
      const isClimbing = this.onLadder && Math.abs(this.vy) > 5;
      if (isMovingHoriz || isClimbing) {
        const floorMult = (this.onNoisyFloor && !this.isCrouching) ? 2.1 : 1.0;
        if (this.isCrouching) {
          this.addNoise(7 * floorMult * dt, animationManager, '#38f9d7');
        } else if (runHeld) {
          this.addNoise(42 * floorMult * dt, animationManager, '#fb7185');
        } else {
          this.addNoise(19 * floorMult * dt, animationManager, '#fbbf24');
        }
      }

      // Choose animation state
      if (this.startledTimer > 0) {
        this.animState = PLAYER_ANIMS.STARTLED;
      } else if (this.isHiding || this.isCrouching) {
        this.animState = PLAYER_ANIMS.HIDE;
      } else if (isMovingHoriz || isClimbing) {
        this.animState = runHeld ? PLAYER_ANIMS.RUN : PLAYER_ANIMS.WALK;
      } else {
        this.animState = PLAYER_ANIMS.IDLE;
      }
    }

    render(ctx) {
      const cx = this.x + this.w * 0.5;
      const bottomY = this.y + this.h;
      const t = this.animTime;

      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.scale(this.facing, 1);

      if (this.isHiding) {
        ctx.globalAlpha = 0.65;
      }

      let bobY = Math.sin(t * 3.2) * 2.2;
      let tilt = 0;
      let legSwing = 0;
      let armReach = 0;
      let crouchScaleY = 1;
      const hairWave = Math.sin(t * 4.5) * 4.5 + (Math.abs(this.vx) > 20 ? -5 : 0);

      if (this.animState === PLAYER_ANIMS.WALK) {
        bobY = Math.abs(Math.sin(t * 9)) * -3.5;
        legSwing = Math.sin(t * 9) * 10;
        tilt = 0.06;
      } else if (this.animState === PLAYER_ANIMS.RUN) {
        bobY = Math.abs(Math.sin(t * 15)) * -5;
        legSwing = Math.sin(t * 15) * 14;
        tilt = 0.16;
      } else if (this.animState === PLAYER_ANIMS.HIDE) {
        crouchScaleY = 0.76;
        bobY = Math.sin(t * 2.2) * 1.2;
      } else if (this.animState === PLAYER_ANIMS.INTERACT) {
        armReach = 10 + Math.sin(t * 5) * 2;
        tilt = 0.08;
      } else if (this.animState === PLAYER_ANIMS.SLIDE_BEAD) {
        armReach = 14 + Math.sin(t * 26) * 5;
        tilt = 0.12;
      } else if (this.animState === PLAYER_ANIMS.STARTLED) {
        bobY = -Math.abs(Math.sin(t * 24)) * 7;
        tilt = -0.14;
      } else if (this.animState === PLAYER_ANIMS.VICTORY) {
        bobY = Math.sin(t * 6) * -7;
        armReach = -14;
      } else if (this.animState === PLAYER_ANIMS.DEFEAT) {
        tilt = -0.55;
        crouchScaleY = 0.72;
      }

      ctx.translate(0, bobY);
      ctx.rotate(tilt);
      ctx.scale(1, crouchScaleY);

      // Soft shadow on reef floor
      ctx.fillStyle = 'rgba(0, 10, 25, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Yellow-Gold Oxygen Tank behind torso
      const tankGrad = ctx.createLinearGradient(-17, -45, -7, -20);
      tankGrad.addColorStop(0, '#fde047');
      tankGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = tankGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-16, -45, 10, 24, 5);
      ctx.fill();
      ctx.stroke();
      // Valve cap
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-13, -49, 4, 4);

      // Flowing Brown Ponytail Hair (trailing out behind helmet)
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = '#3b1206';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-10, -56);
      ctx.quadraticCurveTo(-24, -62 + hairWave * 0.5, -28, -48 + hairWave);
      ctx.quadraticCurveTo(-22, -42 + hairWave * 0.6, -15, -46);
      ctx.quadraticCurveTo(-18, -50, -10, -52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Back Leg & Boot
      this._drawLeg(ctx, -4, -20, -5 - legSwing * 0.65, -3, '#0f766e');
      // Front Leg & Boot with Knee Pad
      this._drawLeg(ctx, 4, -20, 5 + legSwing * 0.65, -3, '#14b8a6');

      // Teal Diving Suit Torso with Shoulder Trim & Golden Belt
      const suitGrad = ctx.createLinearGradient(-11, -45, 12, -16);
      suitGrad.addColorStop(0, '#2dd4bf');
      suitGrad.addColorStop(1, '#0f766e');
      ctx.fillStyle = suitGrad;
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-11, -44, 22, 26, 8);
      ctx.fill();
      ctx.stroke();

      // Golden belt & glowing chest emblem
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-10, -25, 20, 4.5);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, -25.5, 6, 5.5);

      ctx.fillStyle = '#38f9d7';
      ctx.beginPath();
      ctx.arc(2, -35, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Front Arm + Glowing Cyan Wrist Device + Gloved Hand
      ctx.save();
      ctx.translate(6, -38);
      const armAngle = this.animState === PLAYER_ANIMS.VICTORY
        ? -1.25
        : (this.animState === PLAYER_ANIMS.INTERACT || this.animState === PLAYER_ANIMS.SLIDE_BEAD)
          ? -0.25 + armReach * 0.02
          : Math.sin(t * 4) * 0.08 - legSwing * 0.03;
      ctx.rotate(armAngle);
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13, 9);
      ctx.stroke();

      // Cyan wrist device glow
      ctx.fillStyle = '#38f9d7';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(6, 3, 7, 5.5, 2);
      ctx.fill();
      ctx.stroke();

      // Dark navy gloved hand
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(14, 10, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Small underwater lantern glow
      const glow = ctx.createRadialGradient(14, 10, 2, 14, 10, 38);
      glow.addColorStop(0, 'rgba(56, 249, 215, 0.42)');
      glow.addColorStop(1, 'rgba(56, 249, 215, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(14, 10, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Metallic Collar Ring
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-12, -46, 24, 5.5, 3);
      ctx.fill();
      ctx.stroke();

      // Transparent Rounded Glass Diving Helmet
      ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -56, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner Cartoon Head & Warm Face
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(1, -55.5, 10.2, 0, Math.PI * 2);
      ctx.fill();

      // Brown Front Hair Fringe
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(0, -59.5, 9.8, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(4, -56, -4, -57);
      ctx.closePath();
      ctx.fill();

      // Large Expressive Cartoon Eye & Eyebrow
      if (this.animState === PLAYER_ANIMS.DEFEAT) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(2.5, -57.5);
        ctx.lineTo(7, -53.5);
        ctx.moveTo(7, -57.5);
        ctx.lineTo(2.5, -53.5);
        ctx.stroke();
      } else {
        // Eye sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(5.2, -55.5, 3.2, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Warm brown iris & dark pupil
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(5.8, -55.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(6.0, -55.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
        // Specular eye glint
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5.0, -56.8, 0.85, 0, Math.PI * 2);
        ctx.fill();

        // Expressive eyebrow
        ctx.strokeStyle = '#5c1d0c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(2.5, -60.2);
        ctx.lineTo(8.2, -59.2);
        ctx.stroke();
      }

      // Smile / startled mouth
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (this.animState === PLAYER_ANIMS.STARTLED) {
        ctx.arc(5.5, -50.8, 2.2, 0, Math.PI * 2);
      } else {
        ctx.arc(5.2, -51.8, 3.2, 0.1, Math.PI * 0.85);
      }
      ctx.stroke();

      // Glass Helmet Rim & Glossy Visor Arc
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -56, 14.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-5.5, -63, 4.8, 2.1, -0.55, 0, Math.PI * 2);
      ctx.fill();

      if (this.isHiding) {
        ctx.scale(this.facing, 1);
        ctx.fillStyle = '#38f9d7';
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HIDDEN', 0, -76);
      }

      ctx.restore();
    }

    _drawLeg(ctx, x1, y1, x2, y2, suitColor) {
      ctx.strokeStyle = suitColor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Knee pad
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc((x1 + x2) * 0.5 + 1.5, (y1 + y2) * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Diving boot with gold buckle
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(x2 - 4, y2 - 2, 10, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();
    }
  }

  const exportsObj = { Player, PLAYER_ANIMS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.Player = Player;
    root.CoralAbacus.PLAYER_ANIMS = PLAYER_ANIMS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
