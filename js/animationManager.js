(function (root) {
  'use strict';

  class AnimationManager {
    constructor(maxBubbles = 55, maxSpores = 45) {
      this.time = 0;
      this.bubbles = [];
      this.spores = [];
      this.ripples = [];
      this.bursts = [];
      this.floatingTexts = [];

      for (let i = 0; i < maxBubbles; i += 1) {
        this.bubbles.push({
          x: Math.random() * 1280,
          y: Math.random() * 720,
          r: 2 + Math.random() * 5,
          speed: 22 + Math.random() * 38,
          wobblePhase: Math.random() * Math.PI * 2,
          alpha: 0.2 + Math.random() * 0.45
        });
      }

      for (let i = 0; i < maxSpores; i += 1) {
        this.spores.push({
          x: Math.random() * 1280,
          y: Math.random() * 720,
          r: 1.5 + Math.random() * 3.2,
          vx: (Math.random() - 0.5) * 18,
          vy: (Math.random() - 0.5) * 14,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() > 0.4 ? '#38f9d7' : '#fbbf24'
        });
      }

      this.creatures = [];
      for (let i = 0; i < 8; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        this.creatures.push({
          kind: i < 5 ? 'fish' : 'jelly',
          x: Math.random() * 1280,
          y: 110 + Math.random() * 440,
          speed: (18 + Math.random() * 24) * dir,
          size: 7 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
          color: i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#c084fc' : '#fde047'
        });
      }
    }

    spawnRipple(x, y, maxRadius = 180, color = '#fbbf24') {
      if (this.ripples.length > 24) this.ripples.shift();
      this.ripples.push({
        x,
        y,
        r: 10,
        maxRadius,
        life: 0,
        duration: 0.85,
        color
      });
    }

    spawnBurst(x, y, color = '#38f9d7', count = 18) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 45 + Math.random() * 120;
        this.bursts.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.5 + Math.random() * 3.5,
          life: 0,
          duration: 0.65 + Math.random() * 0.35,
          color
        });
      }
    }

    spawnFloatingText(x, y, text, color = '#6ee7b7') {
      if (this.floatingTexts.length > 14) this.floatingTexts.shift();
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 0,
        duration: 1.4
      });
    }

    update(dt) {
      this.time += dt;

      for (let i = 0; i < this.bubbles.length; i += 1) {
        const b = this.bubbles[i];
        b.y -= b.speed * dt;
        b.x += Math.sin(this.time * 2 + b.wobblePhase) * 10 * dt;
        if (b.y < -15) {
          b.y = 735;
          b.x = Math.random() * 1280;
        }
      }

      for (let i = 0; i < this.spores.length; i += 1) {
        const s = this.spores[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x < 0) s.x = 1280;
        if (s.x > 1280) s.x = 0;
        if (s.y < 0) s.y = 720;
        if (s.y > 720) s.y = 0;
      }

      for (let i = 0; i < this.creatures.length; i += 1) {
        const c = this.creatures[i];
        c.x += c.speed * dt;
        c.y += Math.sin(this.time * 1.4 + c.phase) * 9 * dt;
        if (c.speed > 0 && c.x > 1320) c.x = -40;
        if (c.speed < 0 && c.x < -40) c.x = 1320;
      }

      for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
        const rp = this.ripples[i];
        rp.life += dt;
        const t = rp.life / rp.duration;
        rp.r = 12 + (rp.maxRadius - 12) * t;
        if (rp.life >= rp.duration) {
          this.ripples.splice(i, 1);
        }
      }

      for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
        const p = this.bursts[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        if (p.life >= p.duration) {
          this.bursts.splice(i, 1);
        }
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.life += dt;
        ft.y -= 26 * dt;
        if (ft.life >= ft.duration) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    renderAmbient(ctx, glowBoost = 1) {
      // Bubbles
      ctx.save();
      for (let i = 0; i < this.bubbles.length; i += 1) {
        const b = this.bubbles[i];
        ctx.globalAlpha = b.alpha;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bioluminescent spores
      for (let i = 0; i < this.spores.length; i += 1) {
        const s = this.spores[i];
        const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 2.4 + s.phase));
        ctx.globalAlpha = Math.min(1, pulse * glowBoost);
        ctx.fillStyle = s.hue;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Background reef fish & glowing jellyfish silhouettes
      for (let i = 0; i < this.creatures.length; i += 1) {
        const c = this.creatures[i];
        ctx.globalAlpha = 0.24 * Math.min(1.5, glowBoost);
        ctx.fillStyle = c.color;
        if (c.kind === 'fish') {
          const dir = c.speed >= 0 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.size, c.size * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(c.x - dir * c.size, c.y);
          ctx.lineTo(c.x - dir * (c.size + 6), c.y - 4);
          ctx.lineTo(c.x - dir * (c.size + 6), c.y + 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.size * 0.75, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 1.2;
          for (let t = -1; t <= 1; t += 1) {
            ctx.beginPath();
            ctx.moveTo(c.x + t * 3.5, c.y);
            ctx.lineTo(c.x + t * 4.5 + Math.sin(this.time * 3 + t) * 2, c.y + c.size);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    renderForegroundEffects(ctx) {
      ctx.save();
      // Sound ripples
      for (let i = 0; i < this.ripples.length; i += 1) {
        const rp = this.ripples[i];
        const alpha = Math.max(0, 1 - rp.life / rp.duration) * 0.65;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Bursts
      for (let i = 0; i < this.bursts.length; i += 1) {
        const p = this.bursts[i];
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.duration);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating feedback text
      ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatingTexts.length; i += 1) {
        const ft = this.floatingTexts[i];
        ctx.globalAlpha = Math.max(0, 1 - ft.life / ft.duration);
        ctx.fillStyle = '#031326';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }
  }

  const exportsObj = { AnimationManager };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.AnimationManager = AnimationManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
