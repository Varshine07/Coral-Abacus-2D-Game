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

      // Slight dimming & stealth outline if hidden in alcove
      if (this.isHiding) {
        ctx.globalAlpha = 0.65;
      }

      let bobY = Math.sin(t * 3.2) * 2.2;
      let tilt = 0;
      let legSwing = 0;
      let armReach = 0;
      let crouchScaleY = 1;

      if (this.animState === PLAYER_ANIMS.WALK) {
        bobY = Math.abs(Math.sin(t * 9)) * -3.5;
        legSwing = Math.sin(t * 9) * 9;
        tilt = 0.06;
      } else if (this.animState === PLAYER_ANIMS.RUN) {
        bobY = Math.abs(Math.sin(t * 15)) * -5;
        legSwing = Math.sin(t * 15) * 14;
        tilt = 0.16;
      } else if (this.animState === PLAYER_ANIMS.HIDE) {
        crouchScaleY = 0.78;
        bobY = Math.sin(t * 2.2) * 1.2;
      } else if (this.animState === PLAYER_ANIMS.INTERACT) {
        armReach = 10 + Math.sin(t * 5) * 2;
        tilt = 0.08;
      } else if (this.animState === PLAYER_ANIMS.SLIDE_BEAD) {
        armReach = 14 + Math.sin(t * 26) * 5;
        tilt = 0.12;
      } else if (this.animState === PLAYER_ANIMS.STARTLED) {
        bobY = -Math.abs(Math.sin(t * 24)) * 6;
        tilt = -0.14;
      } else if (this.animState === PLAYER_ANIMS.VICTORY) {
        bobY = Math.sin(t * 6) * -7;
        armReach = -12;
      } else if (this.animState === PLAYER_ANIMS.DEFEAT) {
        tilt = -0.55;
        crouchScaleY = 0.72;
      }

      ctx.translate(0, bobY);
      ctx.rotate(tilt);
      ctx.scale(1, crouchScaleY);

      // Soft shadow on reef floor
      ctx.fillStyle = 'rgba(0, 10, 25, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Oxygen tank behind torso
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -42, 9, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Legs / diving boots
      ctx.strokeStyle = '#0f766e';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -20);
      ctx.lineTo(-5 - legSwing * 0.65, -4);
      ctx.moveTo(4, -20);
      ctx.lineTo(5 + legSwing * 0.65, -4);
      ctx.stroke();

      // Teal diving suit torso
      const suitGrad = ctx.createLinearGradient(-11, -44, 12, -16);
      suitGrad.addColorStop(0, '#2dd4bf');
      suitGrad.addColorStop(1, '#0f766e');
      ctx.fillStyle = suitGrad;
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-11, -43, 22, 25, 8);
      ctx.fill();
      ctx.stroke();

      // Chest emblem stripe
      ctx.fillStyle = '#38f9d7';
      ctx.fillRect(-5, -36, 10, 3);

      // Front arm + glowing cyan wrist device + small underwater lantern
      ctx.save();
      ctx.translate(6, -37);
      const armAngle = this.animState === PLAYER_ANIMS.VICTORY
        ? -1.25
        : (this.animState === PLAYER_ANIMS.INTERACT || this.animState === PLAYER_ANIMS.SLIDE_BEAD)
          ? -0.25 + armReach * 0.02
          : Math.sin(t * 4) * 0.08 - legSwing * 0.03;
      ctx.rotate(armAngle);
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13, 8);
      ctx.stroke();

      // Cyan wrist device
      ctx.fillStyle = '#38f9d7';
      ctx.beginPath();
      ctx.roundRect(7, 3, 6, 5, 2);
      ctx.fill();

      // Small underwater lantern in hand
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(16, 10, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Warm lantern cone
      const glow = ctx.createRadialGradient(16, 10, 2, 16, 10, 44);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(16, 10, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Transparent diving helmet + friendly determined face
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -53, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner face
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(1, -53, 8.8, 0, Math.PI * 2);
      ctx.fill();

      // Hair tuft
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(-1, -58, 7, Math.PI, Math.PI * 2);
      ctx.fill();

      // Eyes & expression
      ctx.fillStyle = '#0f172a';
      if (this.animState === PLAYER_ANIMS.DEFEAT) {
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(2, -55);
        ctx.lineTo(6, -51);
        ctx.moveTo(6, -55);
        ctx.lineTo(2, -51);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(5, -54, 1.7, 0, Math.PI * 2);
        ctx.fill();
        // Determined eyebrow
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(2.5, -57.5);
        ctx.lineTo(7.5, -56.8);
        ctx.stroke();
      }

      // Friendly smile / gasp
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (this.animState === PLAYER_ANIMS.STARTLED) {
        ctx.arc(5, -49.5, 2, 0, Math.PI * 2);
      } else {
        ctx.arc(4.5, -50.5, 3, 0.1, Math.PI * 0.85);
      }
      ctx.stroke();

      // Glass visor sheen
      ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -53, 12.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-4.5, -58, 3.5, 1.8, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Hiding shield icon
      if (this.isHiding) {
        ctx.scale(this.facing, 1);
        ctx.fillStyle = '#38f9d7';
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HIDDEN', 0, -72);
      }

      ctx.restore();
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
