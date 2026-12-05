(function (root) {
  'use strict';

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  /**
   * Liang-Barsky segment vs AABB intersection test.
   * Returns true if segment (x1,y1)->(x2,y2) intersects rectangle r.
   */
  function segmentIntersectsRect(x1, y1, x2, y2, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;

    const p = [-dx, dx, -dy, dy];
    const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];

    for (let i = 0; i < 4; i += 1) {
      if (p[i] === 0) {
        if (q[i] < 0) return false;
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  class CollisionManager {
    constructor(worldWidth = 1280, worldHeight = 720) {
      this.worldWidth = worldWidth;
      this.worldHeight = worldHeight;
    }

    getSolidObstacles(platforms, barriers) {
      const list = [];
      for (let i = 0; i < platforms.length; i += 1) {
        list.push(platforms[i]);
      }
      if (barriers) {
        for (let i = 0; i < barriers.length; i += 1) {
          const b = barriers[i];
          if (b.isBlocking()) {
            list.push(b.getCollisionBox());
          }
        }
      }
      return list;
    }

    hasLineOfSight(x1, y1, x2, y2, obstacles) {
      for (let i = 0; i < obstacles.length; i += 1) {
        const ob = obstacles[i];
        if (ob.oneWay) continue;
        if (segmentIntersectsRect(x1, y1, x2, y2, ob)) {
          return false;
        }
      }
      return true;
    }

    moveAndCollide(entity, dx, dy, platforms, barriers, ignoreOneWay = false, ladderState = null) {
      const solids = this.getSolidObstacles(platforms, barriers);
      entity.onGround = false;
      const onLadder = Boolean(ladderState && ladderState.active);
      const climbingDown = Boolean(ladderState && ladderState.climbingDown);

      // Horizontal move against platforms and active tide barriers
      entity.x += dx;
      entity.x = clamp(entity.x, 16, this.worldWidth - entity.w - 16);

      for (let i = 0; i < solids.length; i += 1) {
        const s = solids[i];
        if (s.oneWay) continue;
        if (onLadder && s.y < 630 && s.h <= 40) continue;
        if (rectsOverlap(entity, s)) {
          if (dx > 0) {
            entity.x = s.x - entity.w;
          } else if (dx < 0) {
            entity.x = s.x + s.w;
          }
        }
      }

      // Vertical move against floor/shelf platforms
      const prevBottom = entity.y + entity.h;
      entity.y += dy;
      entity.y = clamp(entity.y, 64, this.worldHeight - entity.h);

      for (let i = 0; i < platforms.length; i += 1) {
        const s = platforms[i];
        if (s.oneWay) {
          if (!ignoreOneWay && dy >= 0 && prevBottom <= s.y + 8 && rectsOverlap(entity, s)) {
            entity.y = s.y - entity.h;
            entity.vy = 0;
            entity.onGround = true;
          }
          continue;
        }
        if (onLadder && s.y < 630) {
          // While on a ladder, allow climbing through shelf thickness; land cleanly on top surface unless climbing down
          if (!climbingDown && dy >= 0 && prevBottom <= s.y + 6 && rectsOverlap(entity, s)) {
            entity.y = s.y - entity.h;
            entity.vy = 0;
            entity.onGround = true;
          }
          continue;
        }
        if (rectsOverlap(entity, s)) {
          if (dy >= 0) {
            entity.y = s.y - entity.h;
            entity.vy = 0;
            entity.onGround = true;
          } else if (dy < 0) {
            entity.y = s.y + s.h;
            entity.vy = 0;
          }
        }
      }

      // Ensure active barriers never trap the player permanently inside them
      if (barriers) {
        for (let i = 0; i < barriers.length; i += 1) {
          const b = barriers[i];
          if (!b.isBlocking()) continue;
          const box = b.getCollisionBox();
          if (rectsOverlap(entity, box)) {
            const leftPush = (entity.x + entity.w) - box.x;
            const rightPush = (box.x + box.w) - entity.x;
            if (leftPush <= rightPush) {
              entity.x = clamp(box.x - entity.w - 2, 16, this.worldWidth - entity.w - 16);
            } else {
              entity.x = clamp(box.x + box.w + 2, 16, this.worldWidth - entity.w - 16);
            }
          }
        }
      }
    }
  }

  const exportsObj = {
    CollisionManager,
    rectsOverlap,
    pointInRect,
    segmentIntersectsRect,
    clamp
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.CollisionManager = CollisionManager;
    root.CoralAbacus.CollisionUtils = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
