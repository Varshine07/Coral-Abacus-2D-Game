const test = require('node:test');
const assert = require('node:assert/strict');

const { CollisionManager } = require('../js/collisionManager');
const { AnimationManager } = require('../js/animationManager');
const { Player } = require('../js/player');
const { PuzzleManager, findColumnSolution } = require('../js/puzzleManager');
const { LevelManager } = require('../js/levelManager');

function createMockInput() {
  const keys = new Set();
  const justPressed = new Set();
  const pointer = { x: 0, y: 0, down: false, justDown: false, justUp: false };
  return {
    keys,
    justPressed,
    pointer,
    isDown: (k) => keys.has(k),
    isAnyDown: (arr) => arr.some((k) => keys.has(k)),
    wasPressed: (k) => justPressed.has(k),
    wasAnyPressed: (arr) => arr.some((k) => justPressed.has(k)),
    endFrame() {
      justPressed.clear();
      pointer.justDown = false;
      pointer.justUp = false;
    }
  };
}

function findPlatformAt(platforms, cx, footY) {
  for (let i = 0; i < platforms.length; i += 1) {
    const p = platforms[i];
    if (cx >= p.x && cx <= p.x + p.w && Math.abs(p.y - footY) <= 10) {
      return i;
    }
  }
  return -1;
}

function findPathStep(level, px, footY, targetX, targetFootY) {
  const startPlat = findPlatformAt(level.platforms, px, footY);
  const goalPlat = findPlatformAt(level.platforms, targetX, targetFootY);
  if (startPlat === -1 || goalPlat === -1 || startPlat === goalPlat) {
    return { mode: 'walk', x: targetX, y: targetFootY };
  }

  // BFS over platform graph connected by ladders & ocean currents/jumps
  const adj = level.platforms.map(() => []);
  for (let i = 0; i < level.ladders.length; i += 1) {
    const ld = level.ladders[i];
    const lx = ld.x + ld.w * 0.5;
    const topP = findPlatformAt(level.platforms, lx, ld.y);
    const botP = findPlatformAt(level.platforms, lx, ld.y + ld.h);
    if (topP !== -1 && botP !== -1 && topP !== botP) {
      adj[botP].push({ to: topP, type: 'ladder', ladder: ld, dir: 'up' });
      adj[topP].push({ to: botP, type: 'ladder', ladder: ld, dir: 'down' });
    }
  }

  // Also allow horizontal gap jumps/current crossings between same-height adjacent shelves (< 90px gap)
  for (let a = 0; a < level.platforms.length; a += 1) {
    for (let b = 0; b < level.platforms.length; b += 1) {
      if (a === b) continue;
      const pa = level.platforms[a];
      const pb = level.platforms[b];
      if (Math.abs(pa.y - pb.y) <= 20) {
        const gap = Math.max(pb.x - (pa.x + pa.w), pa.x - (pb.x + pb.w));
        if (gap >= 0 && gap <= 95) {
          const edgeX = pa.x < pb.x ? pa.x + pa.w - 8 : pa.x + 8;
          adj[a].push({ to: b, type: 'jump', x: edgeX, dir: pa.x < pb.x ? 1 : -1 });
        }
      }
    }
  }

  const queue = [[startPlat, []]];
  const visited = new Set([startPlat]);
  while (queue.length) {
    const [curr, path] = queue.shift();
    if (curr === goalPlat) return path[0] || { mode: 'walk', x: targetX, y: targetFootY };
    for (const edge of adj[curr]) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push([edge.to, path.concat([edge])]);
      }
    }
  }
  return { mode: 'walk', x: targetX, y: targetFootY };
}

function stepPlayerToward(player, targetX, targetFootY, level, cm, am, input, maxSteps = 2200) {
  const dt = 1 / 60;
  let activeLadderDir = null;
  for (let step = 0; step < maxSteps; step += 1) {
    input.keys.clear();
    const px = player.x + player.w * 0.5;
    const footY = player.y + player.h;
    if (Math.hypot(px - targetX, (player.y + player.h * 0.5) - (targetFootY - 30)) <= 74) {
      return true;
    }

    if (player.onLadder && activeLadderDir) {
      input.keys.add(activeLadderDir === 'up' ? 'w' : 's');
    } else {
      activeLadderDir = null;
      const nextEdge = findPathStep(level, px, footY, targetX, targetFootY);
      if (nextEdge.type === 'ladder') {
        const lcx = nextEdge.ladder.x + nextEdge.ladder.w * 0.5;
        if (Math.abs(px - lcx) > 8) {
          input.keys.add(px < lcx ? 'd' : 'a');
        } else {
          activeLadderDir = nextEdge.dir;
          input.keys.add(nextEdge.dir === 'up' ? 'w' : 's');
        }
      } else if (nextEdge.type === 'jump') {
        if (Math.abs(px - nextEdge.x) > 14) {
          input.keys.add(px < nextEdge.x ? 'd' : 'a');
        } else {
          input.keys.add(nextEdge.dir > 0 ? 'd' : 'a');
          input.keys.add('w');
        }
      } else {
        input.keys.add(px < targetX ? 'd' : 'a');
      }
    }

    for (let i = 0; i < level.barriers.length; i += 1) {
      level.barriers[i].update(dt);
    }
    level.currents.forEach((c) => { c.active = true; });
    player.update(dt, input, level, cm, am, false);
  }
  return false;
}

test('Every abacus node in all 5 levels is physically reachable and solvable via simulated mouse clicks', () => {
  const lm = new LevelManager();
  const cm = new CollisionManager(1280, 720);
  const am = new AnimationManager();

  for (let levelId = 1; levelId <= 5; levelId += 1) {
    const level = lm.loadLevel(levelId);
    const pm = new PuzzleManager(level.abacusNodes);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const input = createMockInput();

    // Verify every node has a valid platform beneath it and can be solved via panel click layout
    for (let i = 0; i < level.abacusNodes.length; i += 1) {
      const node = level.abacusNodes[i];
      const ncx = node.x + node.w * 0.5;
      const ncy = node.y + node.h * 0.5;

      // Check platform directly below shrine
      const hasFloor = level.platforms.some((p) =>
        ncx >= p.x && ncx <= p.x + p.w && Math.abs(p.y - (node.y + node.h)) <= 4
      );
      assert.equal(hasFloor, true, `Level ${levelId} node ${node.id} does not rest on a platform`);

      // Simulate reaching EVERY node across all 5 levels by walking/climbing
      const reached = stepPlayerToward(player, ncx, node.y + node.h, level, cm, am, input, 2400);
      assert.equal(reached, true, `Level ${levelId} player failed to walk/climb to ${node.id} (at ${Math.round(player.x)},${Math.round(player.y)})`);

      // Solve node via actual panel layout pointer clicks
      const layout = node.computePanelLayout();
      const startX = layout.x + 32;
      const topY = layout.y + 108;

      for (let c = 0; c < node.columns.length; c += 1) {
        const sol = findColumnSolution(node.columns[c]);
        assert.ok(sol, `No solution for ${node.id} col ${c}`);

        const colX = startX + c * (layout.colWidth + layout.colGap);
        const railX = colX + 20;
        const railW = layout.colWidth - 40;

        // Click each bead in solution (from rightmost bead down so order is preserved)
        const sortedSol = sol.slice().sort((a, b) => (a.r !== b.r ? a.r - b.r : b.b - a.b));
        for (let s = 0; s < sortedSol.length; s += 1) {
          const { r, b } = sortedSol[s];
          const bead = node.columns[c].rails[r].beads[b];
          const bx = railX + bead.pos * railW;
          const by = topY + r * layout.railStep;

          // Pointer down & up (click)
          input.pointer.x = bx;
          input.pointer.y = by;
          input.pointer.down = true;
          input.pointer.justDown = true;
          input.pointer.justUp = false;
          node.handleInteractiveInput(1 / 60, input, player, null, am);

          input.pointer.down = false;
          input.pointer.justDown = false;
          input.pointer.justUp = true;
          node.handleInteractiveInput(1 / 60, input, player, null, am);
          input.endFrame();
        }
      }

      assert.equal(node.solved, true, `Level ${levelId} node ${node.id} not solved after pointer clicks`);
    }

    assert.equal(pm.isAllSolved(), true, `Level ${levelId} did not complete all nodes`);
  }
});
