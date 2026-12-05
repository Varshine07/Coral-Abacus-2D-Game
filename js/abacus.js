(function (root) {
  'use strict';

  const BEAD_SPACING = 0.16;
  const MIN_POS = 0.09;
  const MAX_POS = 0.91;
  const ACTIVE_THRESHOLD = 0.5;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  class AbacusNode {
    constructor(config) {
      this.id = config.id;
      this.name = config.name || 'Coral Abacus';
      this.x = config.x; // world position on reef
      this.y = config.y;
      this.w = 64;
      this.h = 74;
      this.requiresSolvedIds = Array.isArray(config.requiresSolvedIds) ? config.requiresSolvedIds.slice() : [];
      this.noisyMechanism = Boolean(config.noisyMechanism);

      this.columns = (config.columns || []).map((colCfg, colIdx) => this._buildColumn(colCfg, colIdx));
      this.solved = false;
      this.wasSolvedPreviously = false;
      this.selectedCol = 0;
      this.selectedRail = 0;
      this.selectedBead = 0;

      // Active dragging state
      this.dragging = null; // { colIdx, railIdx, beadIdx, startX, startPos, movedPx, lastPos }
      this.panelBounds = null;
      this.glowPulse = 0;
      this.feedbackFlash = 0; // >0 green, <0 amber/red

      this.recalculate();
    }

    _buildColumn(colCfg, colIdx) {
      const rails = (colCfg.rails || []).map((railValues, railIdx) => {
        const values = Array.isArray(railValues) ? railValues : [railValues];
        const beads = values.map((val, beadIdx) => ({
          id: `c${colIdx}_r${railIdx}_b${beadIdx}`,
          value: val,
          active: false,
          pos: MIN_POS + beadIdx * BEAD_SPACING,
          targetPos: MIN_POS + beadIdx * BEAD_SPACING,
          resonant: Boolean(colCfg.resonantRails && colCfg.resonantRails.includes(railIdx))
        }));
        return {
          railIdx,
          beads
        };
      });

      return {
        label: colCfg.label || `COL ${colIdx + 1}`,
        target: colCfg.target,
        currentSum: 0,
        solved: false,
        rails
      };
    }

    isLocked(solvedNodeIds) {
      if (!this.requiresSolvedIds.length) return false;
      for (let i = 0; i < this.requiresSolvedIds.length; i += 1) {
        if (!solvedNodeIds.has(this.requiresSolvedIds[i])) return true;
      }
      return false;
    }

    isNearPlayer(player) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      const nx = this.x + this.w * 0.5;
      const ny = this.y + this.h * 0.5;
      return Math.hypot(px - nx, py - ny) <= 86;
    }

    _packRail(rail) {
      const dormant = [];
      const active = [];
      for (let i = 0; i < rail.beads.length; i += 1) {
        const b = rail.beads[i];
        b.active = b.pos >= ACTIVE_THRESHOLD;
        if (b.active) active.push(b);
        else dormant.push(b);
      }
      for (let i = 0; i < dormant.length; i += 1) {
        dormant[i].targetPos = MIN_POS + i * BEAD_SPACING;
      }
      for (let i = 0; i < active.length; i += 1) {
        const offsetFromRight = active.length - 1 - i;
        active[i].targetPos = MAX_POS - offsetFromRight * BEAD_SPACING;
      }
    }

    moveBeadTo(colIdx, railIdx, beadIdx, desiredPos) {
      const col = this.columns[colIdx];
      if (!col) return 0;
      const rail = col.rails[railIdx];
      if (!rail || !rail.beads[beadIdx]) return 0;

      const beads = rail.beads;
      const prevPos = beads[beadIdx].pos;
      const minBound = MIN_POS + beadIdx * BEAD_SPACING;
      const maxBound = MAX_POS - (beads.length - 1 - beadIdx) * BEAD_SPACING;
      const clamped = clamp(desiredPos, minBound, maxBound);
      beads[beadIdx].pos = clamped;

      // Push left neighbors so beads never overlap
      for (let i = beadIdx - 1; i >= 0; i -= 1) {
        if (beads[i].pos > beads[i + 1].pos - BEAD_SPACING) {
          beads[i].pos = clamp(beads[i + 1].pos - BEAD_SPACING, MIN_POS + i * BEAD_SPACING, MAX_POS);
        }
      }
      // Push right neighbors so beads never overlap
      for (let i = beadIdx + 1; i < beads.length; i += 1) {
        if (beads[i].pos < beads[i - 1].pos + BEAD_SPACING) {
          beads[i].pos = clamp(beads[i - 1].pos + BEAD_SPACING, MIN_POS, MAX_POS - (beads.length - 1 - i) * BEAD_SPACING);
        }
      }

      this._packRail(rail);
      this.recalculate();
      return Math.abs(beads[beadIdx].pos - prevPos);
    }

    toggleBead(colIdx, railIdx, beadIdx) {
      const col = this.columns[colIdx];
      if (!col) return false;
      const rail = col.rails[railIdx];
      if (!rail || !rail.beads[beadIdx]) return false;
      const bead = rail.beads[beadIdx];
      const target = bead.active ? MIN_POS + beadIdx * BEAD_SPACING : MAX_POS - (rail.beads.length - 1 - beadIdx) * BEAD_SPACING;
      this.moveBeadTo(colIdx, railIdx, beadIdx, target);
      return true;
    }

    setBeadActive(colIdx, railIdx, beadIdx, activeState) {
      const col = this.columns[colIdx];
      if (!col) return false;
      const rail = col.rails[railIdx];
      if (!rail || !rail.beads[beadIdx]) return false;
      const target = activeState
        ? MAX_POS - (rail.beads.length - 1 - beadIdx) * BEAD_SPACING
        : MIN_POS + beadIdx * BEAD_SPACING;
      this.moveBeadTo(colIdx, railIdx, beadIdx, target);
      return true;
    }

    recalculate() {
      let allSolved = true;
      for (let c = 0; c < this.columns.length; c += 1) {
        const col = this.columns[c];
        let sum = 0;
        for (let r = 0; r < col.rails.length; r += 1) {
          const rail = col.rails[r];
          for (let b = 0; b < rail.beads.length; b += 1) {
            if (rail.beads[b].active) {
              sum += rail.beads[b].value;
            }
          }
        }
        col.currentSum = sum;
        col.solved = (sum === col.target);
        if (!col.solved) allSolved = false;
      }

      const newlySolved = allSolved && !this.solved;
      this.solved = allSolved;
      if (newlySolved) {
        this.wasSolvedPreviously = true;
        this.feedbackFlash = 1.0;
      }
      return newlySolved;
    }

    updateAnimations(dt) {
      this.glowPulse += dt * 3;
      if (this.feedbackFlash > 0) this.feedbackFlash = Math.max(0, this.feedbackFlash - dt * 1.4);
      if (this.feedbackFlash < 0) this.feedbackFlash = Math.min(0, this.feedbackFlash + dt * 1.4);

      for (let c = 0; c < this.columns.length; c += 1) {
        const col = this.columns[c];
        for (let r = 0; r < col.rails.length; r += 1) {
          const rail = col.rails[r];
          for (let b = 0; b < rail.beads.length; b += 1) {
            const bead = rail.beads[b];
            const isDragged = this.dragging &&
              this.dragging.colIdx === c &&
              this.dragging.railIdx === r &&
              this.dragging.beadIdx === b;
            if (!isDragged) {
              bead.pos += (bead.targetPos - bead.pos) * Math.min(1, dt * 16);
            }
          }
        }
      }
    }

    computePanelLayout() {
      const colCount = this.columns.length;
      const colWidth = colCount >= 4 ? 228 : colCount === 3 ? 255 : 285;
      const maxRails = Math.max(...this.columns.map((c) => c.rails.length), 2);
      const railStep = 58;
      const width = Math.min(1040, colCount * colWidth + (colCount - 1) * 18 + 64);
      const height = 220 + maxRails * railStep;
      const x = (1280 - width) * 0.5;
      const y = (720 - height) * 0.5 + 16;
      const topY = y + 162;
      const closeBtn = { x: x + width - 46, y: y + 14, w: 30, h: 30 };
      const resetBtn = { x: x + width - 122, y: y + 14, w: 68, h: 30 };
      return { x, y, topY, width, height, colWidth, railStep, colGap: 18, closeBtn, resetBtn };
    }

    resetAllBeads() {
      for (let c = 0; c < this.columns.length; c += 1) {
        const col = this.columns[c];
        for (let r = 0; r < col.rails.length; r += 1) {
          const rail = col.rails[r];
          for (let b = 0; b < rail.beads.length; b += 1) {
            const bead = rail.beads[b];
            bead.active = false;
            bead.pos = MIN_POS + b * BEAD_SPACING;
            bead.targetPos = bead.pos;
          }
        }
      }
      this.recalculate();
    }

    isPointInRect(px, py, rect) {
      return Boolean(rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h);
    }

    handleInteractiveInput(dt, input, player, audioManager, animationManager) {
      const layout = this.computePanelLayout();
      this.panelBounds = layout;
      let changed = false;

      // Keyboard navigation & sliding
      const col = this.columns[this.selectedCol];
      const railCount = col ? col.rails.length : 1;

      if (input.wasPressed('Tab')) {
        this.selectedCol = (this.selectedCol + 1) % this.columns.length;
        this.selectedRail = Math.min(this.selectedRail, this.columns[this.selectedCol].rails.length - 1);
        this.selectedBead = 0;
      }
      if (input.wasAnyPressed(['w', 'ArrowUp'])) {
        this.selectedRail = (this.selectedRail - 1 + railCount) % railCount;
        this.selectedBead = 0;
      }
      if (input.wasAnyPressed(['s', 'ArrowDown'])) {
        this.selectedRail = (this.selectedRail + 1) % railCount;
        this.selectedBead = 0;
      }

      const activeRail = col && col.rails[this.selectedRail];
      if (activeRail && activeRail.beads.length > 0) {
        if (input.wasPressed('q') && activeRail.beads.length > 1) {
          this.selectedBead = (this.selectedBead - 1 + activeRail.beads.length) % activeRail.beads.length;
        }
        if (input.wasPressed('f') && activeRail.beads.length > 1) {
          this.selectedBead = (this.selectedBead + 1) % activeRail.beads.length;
        }
        if (input.wasAnyPressed(['d', 'ArrowRight'])) {
          const bead = activeRail.beads[this.selectedBead];
          if (!bead.active) {
            this.setBeadActive(this.selectedCol, this.selectedRail, this.selectedBead, true);
            changed = true;
            this._emitBeadFeedback(bead, 0.55, player, audioManager, animationManager);
          } else if (this.selectedCol < this.columns.length - 1) {
            this.selectedCol += 1;
            this.selectedRail = Math.min(this.selectedRail, this.columns[this.selectedCol].rails.length - 1);
            this.selectedBead = 0;
          }
        }
        if (input.wasAnyPressed(['a', 'ArrowLeft'])) {
          const bead = activeRail.beads[this.selectedBead];
          if (bead.active) {
            this.setBeadActive(this.selectedCol, this.selectedRail, this.selectedBead, false);
            changed = true;
            this._emitBeadFeedback(bead, 0.55, player, audioManager, animationManager);
          } else if (this.selectedCol > 0) {
            this.selectedCol -= 1;
            this.selectedRail = Math.min(this.selectedRail, this.columns[this.selectedCol].rails.length - 1);
            this.selectedBead = 0;
          }
        }
      }

      // Mouse dragging & clicking on beads or panel buttons
      const ptr = input.pointer;
      if (ptr.justDown) {
        if (this.isPointInRect(ptr.x, ptr.y, layout.closeBtn)) {
          this.requestClose = true;
          return;
        }
        if (this.isPointInRect(ptr.x, ptr.y, layout.resetBtn)) {
          this.resetAllBeads();
          if (audioManager) audioManager.playSfx('abacus_close');
          player.addNoise(8, animationManager, '#fbbf24');
          return;
        }
        const hit = this._hitTestBead(ptr.x, ptr.y, layout);
        if (hit) {
          this.selectedCol = hit.colIdx;
          this.selectedRail = hit.railIdx;
          this.selectedBead = hit.beadIdx;
          this.dragging = {
            ...hit,
            startX: ptr.x,
            startPos: hit.bead.pos,
            lastX: ptr.x,
            movedPx: 0
          };
        }
      } else if (ptr.down && this.dragging) {
        const { colIdx, railIdx, beadIdx, railX, railW } = this.dragging;
        const deltaPx = ptr.x - this.dragging.lastX;
        this.dragging.movedPx += Math.abs(deltaPx);
        this.dragging.lastX = ptr.x;
        const desiredPos = (ptr.x - railX) / railW;
        const prevActive = this.columns[colIdx].rails[railIdx].beads[beadIdx].active;
        const deltaPos = this.moveBeadTo(colIdx, railIdx, beadIdx, desiredPos);
        const speedIntensity = Math.min(1, Math.abs(deltaPx) / Math.max(0.016, dt) / 900);
        const nowActive = this.columns[colIdx].rails[railIdx].beads[beadIdx].active;
        if (deltaPos > 0.008) {
          player.triggerSlideBeadAnim();
          if (nowActive !== prevActive) {
            changed = true;
            this._emitBeadFeedback(
              this.columns[colIdx].rails[railIdx].beads[beadIdx],
              Math.max(0.22, speedIntensity),
              player,
              audioManager,
              animationManager
            );
          } else if (speedIntensity > 0.45) {
            player.addNoise((6 + speedIntensity * 14) * dt * 8, animationManager);
          }
        }
      } else if (ptr.justUp && this.dragging) {
        const { colIdx, railIdx, beadIdx, movedPx } = this.dragging;
        if (movedPx < 7) {
          // Crisp click toggles bead cleanly
          const bead = this.columns[colIdx].rails[railIdx].beads[beadIdx];
          this.toggleBead(colIdx, railIdx, beadIdx);
          changed = true;
          this._emitBeadFeedback(bead, 0.48, player, audioManager, animationManager);
        }
        this.dragging = null;
      }

      if (changed) {
        if (this.solved) {
          if (audioManager) audioManager.playSfx('correct');
          if (animationManager) {
            animationManager.spawnBurst(layout.x + layout.width * 0.5, layout.y + 42, '#34d399', 24);
            animationManager.spawnFloatingText(this.x + this.w * 0.5, this.y - 16, `${this.name} Balanced!`, '#34d399');
          }
        } else {
          // Subtle pulse if column just matched or missed
          const colNow = this.columns[this.selectedCol];
          if (colNow && colNow.solved && audioManager) {
            audioManager.playTone(587.33, 0.12, 'sine', null, 0.25);
          }
        }
      }
    }

    _emitBeadFeedback(bead, speedIntensity, player, audioManager, animationManager) {
      player.triggerSlideBeadAnim();
      const baseNoise = bead.resonant ? 24 : this.noisyMechanism ? 18 : 6;
      const totalNoise = baseNoise + speedIntensity * (bead.resonant ? 20 : 18);
      player.addNoise(totalNoise, animationManager, totalNoise > 22 ? '#fb7185' : '#fbbf24');
      if (audioManager) {
        audioManager.playSfx('bead_slide', speedIntensity);
      }
    }

    _hitTestBead(mx, my, layout) {
      const startX = layout.x + 32;
      const topY = layout.topY;
      for (let c = 0; c < this.columns.length; c += 1) {
        const colX = startX + c * (layout.colWidth + layout.colGap);
        const railX = colX + 20;
        const railW = layout.colWidth - 40;
        const col = this.columns[c];
        for (let r = 0; r < col.rails.length; r += 1) {
          const railY = topY + r * layout.railStep;
          const rail = col.rails[r];
          for (let b = 0; b < rail.beads.length; b += 1) {
            const bead = rail.beads[b];
            const bx = railX + bead.pos * railW;
            if (Math.hypot(mx - bx, my - railY) <= 22) {
              return { colIdx: c, railIdx: r, beadIdx: b, bead, railX, railW };
            }
          }
        }
      }
      return null;
    }

    renderWorldNode(ctx, isNear, locked) {
      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.5;
      const pulse = 0.5 + 0.5 * Math.sin(this.glowPulse);

      ctx.save();
      const haloColor = this.solved
        ? `rgba(52, 211, 153, ${0.34 + pulse * 0.2})`
        : locked
          ? 'rgba(148, 163, 184, 0.16)'
          : isNear
            ? `rgba(56, 249, 215, ${0.42 + pulse * 0.24})`
            : `rgba(34, 211, 238, ${0.22 + pulse * 0.12})`;

      const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62);
      rad.addColorStop(0, haloColor);
      rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.fill();

      // Ornate golden & weathered stone outer frame
      const stoneFrame = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
      stoneFrame.addColorStop(0, '#475569');
      stoneFrame.addColorStop(1, '#1e293b');
      ctx.fillStyle = stoneFrame;
      ctx.strokeStyle = this.solved ? '#34d399' : locked ? '#64748b' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.w, this.h, 10);
      ctx.fill();
      ctx.stroke();

      // Inner dark slate recess
      ctx.fillStyle = '#0b1d36';
      ctx.fillRect(this.x + 6, this.y + 8, this.w - 12, this.h - 16);

      // Top Glowing Cyan Diamond Crest
      ctx.fillStyle = locked ? '#64748b' : '#67e8f9';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, this.y - 9);
      ctx.lineTo(cx + 9, this.y);
      ctx.lineTo(cx, this.y + 8);
      ctx.lineTo(cx - 9, this.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mini golden rails with glossy blue & purple beads
      for (let i = 0; i < 3; i += 1) {
        const ry = this.y + 20 + i * 16;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(this.x + 9, ry);
        ctx.lineTo(this.x + this.w - 9, ry);
        ctx.stroke();

        const bx = this.solved ? this.x + this.w - 17 : this.x + 18 + ((i % 2) * 14);
        ctx.fillStyle = this.solved ? '#34d399' : (i === 1 ? '#c084fc' : '#38bdf8');
        ctx.strokeStyle = '#082040';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(bx, ry, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Status pill above shrine
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.solved ? '#6ee7b7' : locked ? '#cbd5e1' : '#fde047';
      const label = this.solved ? 'BALANCED' : locked ? 'LOCKED' : this.name.toUpperCase();
      ctx.fillText(label, cx, this.y - 14);
      ctx.restore();
    }

    renderInteractivePanel(ctx) {
      const layout = this.computePanelLayout();
      this.panelBounds = layout;
      const { x, y, width, height, colWidth, railStep, colGap } = layout;

      ctx.save();
      ctx.fillStyle = 'rgba(2, 12, 28, 0.34)';
      ctx.fillRect(0, 0, 1280, 720);

      // Outer Stone + Golden Scrollwork Frame
      const frameGrad = ctx.createLinearGradient(x, y, x, y + height);
      frameGrad.addColorStop(0, '#546b7d');
      frameGrad.addColorStop(0.5, '#334759');
      frameGrad.addColorStop(1, '#1e2c3b');
      ctx.fillStyle = frameGrad;
      ctx.strokeStyle = this.solved ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 10, y - 10, width + 20, height + 20, 24);
      ctx.fill();
      ctx.stroke();

      // Golden spiral corner medallions & glowing cyan side runes
      const corners = [
        [x + 6, y + 6],
        [x + width - 6, y + 6],
        [x + 6, y + height - 6],
        [x + width - 6, y + height - 6]
      ];
      for (let i = 0; i < corners.length; i += 1) {
        const [gx, gy] = corners[i];
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(gx, gy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top Center Glowing Cyan Diamond Crystal
      const crestX = x + width * 0.5;
      const crestY = y - 10;
      const crystalGlow = ctx.createRadialGradient(crestX, crestY, 2, crestX, crestY, 34);
      crystalGlow.addColorStop(0, 'rgba(103, 232, 249, 0.85)');
      crystalGlow.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = crystalGlow;
      ctx.beginPath();
      ctx.arc(crestX, crestY, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#67e8f9';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(crestX, crestY - 16);
      ctx.lineTo(crestX + 16, crestY);
      ctx.lineTo(crestX, crestY + 14);
      ctx.lineTo(crestX - 16, crestY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner Carved Slate-Blue Panel
      const bgGrad = ctx.createLinearGradient(x, y, x, y + height);
      bgGrad.addColorStop(0, 'rgba(11, 35, 66, 0.96)');
      bgGrad.addColorStop(1, 'rgba(6, 22, 46, 0.98)');
      ctx.fillStyle = bgGrad;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, width - 8, height - 8, 16);
      ctx.fill();
      ctx.stroke();

      // Header bar
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(this.name, x + 28, y + 36);

      ctx.font = '600 13px "Segoe UI", sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('Drag beads slowly (low noise) or use Arrows/WASD + Tab. Press E or ESC to step back.', x + 28, y + 58);

      // Ledger Status Pill & Panel Action Buttons
      ctx.textAlign = 'right';
      ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
      ctx.fillStyle = this.solved ? '#4ade80' : '#fde047';
      ctx.fillText(this.solved ? 'NODE BALANCED ✓' : 'BALANCE INCOMPLETE', layout.resetBtn.x - 14, y + 34);

      // Reset Button
      ctx.fillStyle = '#0d4b82';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(layout.resetBtn.x, layout.resetBtn.y, layout.resetBtn.w, layout.resetBtn.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RESET', layout.resetBtn.x + layout.resetBtn.w * 0.5, layout.resetBtn.y + 19);

      // Close Button
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(layout.closeBtn.x, layout.closeBtn.y, layout.closeBtn.w, layout.closeBtn.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
      ctx.fillText('✕', layout.closeBtn.x + layout.closeBtn.w * 0.5, layout.closeBtn.y + 20);

      // Render columns
      const startX = x + 32;
      const topY = layout.topY;

      for (let c = 0; c < this.columns.length; c += 1) {
        const col = this.columns[c];
        const colX = startX + c * (colWidth + colGap);
        const colY = y + 76;
        const colH = height - 96;

        // Dark carved stone brick backing inside column
        ctx.fillStyle = col.solved ? 'rgba(6, 78, 59, 0.5)' : 'rgba(17, 36, 62, 0.88)';
        ctx.strokeStyle = col.solved
          ? '#34d399'
          : (c === this.selectedCol ? '#fde047' : 'rgba(251, 191, 36, 0.45)');
        ctx.lineWidth = c === this.selectedCol ? 2.6 : 1.6;
        ctx.beginPath();
        ctx.roundRect(colX, colY, colWidth, colH, 14);
        ctx.fill();
        ctx.stroke();

        // Subtle stone grid seams
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = 1;
        for (let gy = topY - 12; gy < colY + colH - 40; gy += 36) {
          ctx.beginPath();
          ctx.moveTo(colX + 8, gy);
          ctx.lineTo(colX + colWidth - 8, gy);
          ctx.stroke();
        }

        // Column Target Header
        ctx.textAlign = 'center';
        ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#93c5fd';
        ctx.fillText(col.label, colX + colWidth * 0.5, colY + 18);

        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`TARGET: ${col.target}`, colX + colWidth * 0.5, colY + 38);

        // Center threshold divider (dormant left | active right)
        const railX = colX + 20;
        const railW = colWidth - 40;
        const midX = railX + railW * ACTIVE_THRESHOLD;

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(midX, topY - 22);
        ctx.lineTo(midX, colY + colH - 36);
        ctx.stroke();
        ctx.setLineDash([]);

        // Active zone tint on right half & subtle zone labels
        ctx.fillStyle = 'rgba(56, 249, 215, 0.08)';
        ctx.fillRect(midX, topY - 22, railX + railW - midX, (colY + colH - 36) - (topY - 22));
        ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.fillText('OFF', railX + railW * 0.25, colY + 58);
        ctx.fillStyle = 'rgba(56, 249, 215, 0.9)';
        ctx.fillText('ACTIVE', railX + railW * 0.75, colY + 58);

        // Golden Horizontal Brass Rails and 3D Glossy Beads
        for (let r = 0; r < col.rails.length; r += 1) {
          const rail = col.rails[r];
          const railY = topY + r * railStep;

          // Metallic golden rail bar
          const railGrad = ctx.createLinearGradient(railX, railY - 4, railX, railY + 4);
          railGrad.addColorStop(0, '#fef08a');
          railGrad.addColorStop(0.5, '#f59e0b');
          railGrad.addColorStop(1, '#92400e');

          ctx.strokeStyle = '#061529';
          ctx.lineWidth = 8.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(railX, railY);
          ctx.lineTo(railX + railW, railY);
          ctx.stroke();

          ctx.strokeStyle = (c === this.selectedCol && r === this.selectedRail) ? '#67e8f9' : railGrad;
          ctx.lineWidth = 5.5;
          ctx.stroke();

          // Beads (alternating bright cyan-blue & vibrant purple columns like reference!)
          for (let b = 0; b < rail.beads.length; b += 1) {
            const bead = rail.beads[b];
            const bx = railX + bead.pos * railW;
            const isSelected = (c === this.selectedCol && r === this.selectedRail && b === this.selectedBead);

            if (isSelected) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(bx, railY, 21, 0, Math.PI * 2);
              ctx.stroke();
            }

            const beadGrad = ctx.createRadialGradient(bx - 5, railY - 6, 2, bx, railY, 17);
            if (bead.value < 0) {
              beadGrad.addColorStop(0, bead.active ? '#fda4af' : '#fb7185');
              beadGrad.addColorStop(1, bead.active ? '#e11d48' : '#881337');
            } else if (bead.resonant) {
              beadGrad.addColorStop(0, bead.active ? '#fef08a' : '#fbbf24');
              beadGrad.addColorStop(1, bead.active ? '#f59e0b' : '#92400e');
            } else if (c % 2 === 0) {
              // Bright electric cyan-blue sphere
              beadGrad.addColorStop(0, bead.active ? '#a5f3fc' : '#7dd3fc');
              beadGrad.addColorStop(0.6, bead.active ? '#06b6d4' : '#0284c7');
              beadGrad.addColorStop(1, bead.active ? '#0e7490' : '#1e3a8a');
            } else {
              // Rich vibrant purple-magenta sphere
              beadGrad.addColorStop(0, bead.active ? '#f5d0fe' : '#e879f9');
              beadGrad.addColorStop(0.6, bead.active ? '#c026d3' : '#9333ea');
              beadGrad.addColorStop(1, bead.active ? '#701a75' : '#4c1d95');
            }

            ctx.fillStyle = beadGrad;
            ctx.strokeStyle = bead.active ? '#fde047' : '#0f172a';
            ctx.lineWidth = bead.active ? 2.4 : 2;
            ctx.beginPath();
            ctx.arc(bx, railY, 16.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Glossy sphere specular shine
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.ellipse(bx - 5, railY - 6, 5, 2.8, -0.5, 0, Math.PI * 2);
            ctx.fill();

            // Bead numerical value with dark outline for readability
            ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const txt = bead.value > 0 ? `+${bead.value}` : `${bead.value}`;
            ctx.strokeStyle = '#04152e';
            ctx.lineWidth = 3;
            ctx.strokeText(txt, bx, railY + 0.5);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(txt, bx, railY + 0.5);
            ctx.textBaseline = 'alphabetic';
          }
        }

        // Current Sum Footer
        const sumY = colY + colH - 14;
        ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = col.solved ? '#4ade80' : (col.currentSum > col.target ? '#fb7185' : '#ffffff');
        ctx.fillText(`SUM: ${col.currentSum}${col.solved ? ' ✓' : ''}`, colX + colWidth * 0.5, sumY);
      }

      ctx.restore();
    }
  }

  const exportsObj = {
    AbacusNode,
    BEAD_SPACING,
    MIN_POS,
    MAX_POS,
    ACTIVE_THRESHOLD
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.AbacusNode = AbacusNode;
  }
})(typeof window !== 'undefined' ? window : globalThis);
