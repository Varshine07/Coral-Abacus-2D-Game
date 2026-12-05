(function (root) {
  'use strict';

  class AnimationManager {
    constructor(maxBubbles = 68, maxSpores = 55) {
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
          r: 2 + Math.random() * 5.8,
          speed: 22 + Math.random() * 40,
          wobblePhase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.5
        });
      }

      for (let i = 0; i < maxSpores; i += 1) {
        this.spores.push({
          x: Math.random() * 1280,
          y: Math.random() * 720,
          r: 1.6 + Math.random() * 3.4,
          vx: (Math.random() - 0.5) * 20,
          vy: (Math.random() - 0.5) * 14,
          phase: Math.random() * Math.PI * 2,
          hue: i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#fde047' : '#e879f9'
        });
      }

      // Colorful cartoon reef fish & background schools
      this.creatures = [];
      const fishColors = [
        { body: '#fde047', fin: '#f59e0b', stripe: '#f97316' },
        { body: '#38bdf8', fin: '#0284c7', stripe: '#bae6fd' },
        { body: '#f472b6', fin: '#db2777', stripe: '#fbcfe8' },
        { body: '#34d399', fin: '#059669', stripe: '#a7f3d0' }
      ];
      for (let i = 0; i < 12; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        this.creatures.push({
          kind: i < 9 ? 'fish' : 'jelly',
          x: Math.random() * 1280,
          y: 120 + Math.random() * 410,
          speed: (22 + Math.random() * 28) * dir,
          size: 8 + Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          palette: fishColors[i % fishColors.length],
          depth: i < 4 ? 0.5 : 1.0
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
          r: 2.5 + Math.random() * 3.8,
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
        c.y += Math.sin(this.time * 1.6 + c.phase) * 10 * dt;
        if (c.speed > 0 && c.x > 1330) c.x = -50;
        if (c.speed < 0 && c.x < -50) c.x = 1330;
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

    renderAmbient(ctx, glowBoost = 1, parallaxX = 0) {
      ctx.save();

      // Animated Reef Fish & Glowing Jellyfish
      for (let i = 0; i < this.creatures.length; i += 1) {
        const c = this.creatures[i];
        const drawX = c.x - parallaxX * (c.depth === 0.5 ? 0.35 : 0.7);
        const dir = c.speed >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(drawX, c.y);
        if (c.kind === 'fish') {
          ctx.scale(dir, 1);
          ctx.globalAlpha = c.depth === 0.5 ? 0.35 : 0.78;
          const wag = Math.sin(this.time * 8 + c.phase) * 3.5;

          // Tail fin
          ctx.fillStyle = c.palette.fin;
          ctx.strokeStyle = '#041938';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-c.size * 0.85, 0);
          ctx.lineTo(-c.size * 1.55, -c.size * 0.5 + wag * 0.4);
          ctx.lineTo(-c.size * 1.35, 0);
          ctx.lineTo(-c.size * 1.55, c.size * 0.5 + wag * 0.4);
          ctx.closePath();
          ctx.fill();
          if (c.depth > 0.5) ctx.stroke();

          // Top fin
          ctx.beginPath();
          ctx.moveTo(-c.size * 0.2, -c.size * 0.45);
          ctx.quadraticCurveTo(0, -c.size * 0.9, c.size * 0.35, -c.size * 0.42);
          ctx.closePath();
          ctx.fill();

          // Body
          ctx.fillStyle = c.palette.body;
          ctx.beginPath();
          ctx.ellipse(0, 0, c.size, c.size * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          if (c.depth > 0.5) ctx.stroke();

          // Cartoon eye & stripe
          if (c.depth > 0.5) {
            ctx.fillStyle = c.palette.stripe;
            ctx.beginPath();
            ctx.ellipse(-c.size * 0.18, 0, c.size * 0.16, c.size * 0.46, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(c.size * 0.48, -c.size * 0.1, c.size * 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(c.size * 0.53, -c.size * 0.1, c.size * 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.globalAlpha = 0.45 * Math.min(1.4, glowBoost);
          ctx.fillStyle = c.palette.body;
          ctx.beginPath();
          ctx.arc(0, 0, c.size * 0.85, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = c.palette.stripe;
          ctx.lineWidth = 1.6;
          for (let t = -1; t <= 1; t += 1) {
            ctx.beginPath();
            ctx.moveTo(t * 4, 0);
            ctx.quadraticCurveTo(t * 6 + Math.sin(this.time * 4 + t) * 4, c.size * 0.7, t * 4, c.size * 1.4);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Glossy Underwater Bubbles
      for (let i = 0; i < this.bubbles.length; i += 1) {
        const b = this.bubbles[i];
        const bx = b.x - parallaxX * 0.5;
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.18)';
        ctx.strokeStyle = '#e0f7ff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bioluminescent spores
      for (let i = 0; i < this.spores.length; i += 1) {
        const s = this.spores[i];
        const pulse = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 2.4 + s.phase));
        ctx.globalAlpha = Math.min(1, pulse * glowBoost);
        ctx.fillStyle = s.hue;
        ctx.beginPath();
        ctx.arc(s.x - parallaxX * 0.4, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    renderForegroundEffects(ctx) {
      ctx.save();
      for (let i = 0; i < this.ripples.length; i += 1) {
        const rp = this.ripples[i];
        const alpha = Math.max(0, 1 - rp.life / rp.duration) * 0.72;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = 0; i < this.bursts.length; i += 1) {
        const p = this.bursts[i];
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.duration);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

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
