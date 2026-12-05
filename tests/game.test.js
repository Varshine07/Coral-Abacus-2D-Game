const test = require('node:test');
const assert = require('node:assert/strict');

const { GAME_STATES, GameStateManager } = require('../js/gameState');
const { SaveManager } = require('../js/saveManager');
const { CollisionManager, segmentIntersectsRect } = require('../js/collisionManager');
const { Player } = require('../js/player');
const { AbacusNode, BEAD_SPACING, MIN_POS, MAX_POS } = require('../js/abacus');
const { PuzzleManager, findColumnSolution, isAbacusSolvable } = require('../js/puzzleManager');
const { Sentry, SENTRY_STATES } = require('../js/sentryAI');
const { TideBarrier, BARRIER_PHASES } = require('../js/tideBarrier');
const { LevelManager } = require('../js/levelManager');

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };
}

test('GameStateManager enforces strict states and transitions', () => {
  const sm = new GameStateManager(GAME_STATES.INTRO);
  assert.equal(sm.getState(), 'INTRO');
  assert.equal(sm.isActiveGameplay(), false);

  sm.setState(GAME_STATES.PLAYING);
  assert.equal(sm.is(GAME_STATES.PLAYING), true);
  assert.equal(sm.isActiveGameplay(), true);

  assert.throws(() => sm.setState('BOGUS_STATE'), /Invalid game state/);
});

test('SaveManager persists unlocked levels, best times, and settings', () => {
  const storage = createMockStorage();
  const save1 = new SaveManager(storage);
  assert.equal(save1.isLevelUnlocked(1), true);
  assert.equal(save1.isLevelUnlocked(2), false);

  save1.recordLevelCompletion(1, 42.34, 5);
  save1.updateSettings({ muted: true, musicVolume: 0.3 });

  const save2 = new SaveManager(storage);
  assert.equal(save2.isLevelCompleted(1), true);
  assert.equal(save2.isLevelUnlocked(2), true);
  assert.equal(save2.getBestTime(1), 42.3);
  assert.equal(save2.data.settings.muted, true);
  assert.equal(save2.data.settings.musicVolume, 0.3);
});

test('AbacusNode prevents bead overlap, keeps bounds, and computes exact column sums', () => {
  const node = new AbacusNode({
    id: 'test_node',
    x: 100,
    y: 500,
    columns: [
      { label: 'A', target: 5, rails: [[2, 2, 3], [-2]] }
    ]
  });

  // Push leftmost bead all the way to the right; neighbors must not overlap or escape rail
  node.moveBeadTo(0, 0, 0, 0.99);
  const beads = node.columns[0].rails[0].beads;
  for (let i = 0; i < beads.length; i += 1) {
    assert.ok(beads[i].pos >= MIN_POS - 1e-6 && beads[i].pos <= MAX_POS + 1e-6);
    if (i > 0) {
      assert.ok(beads[i].pos - beads[i - 1].pos >= BEAD_SPACING - 1e-6);
    }
  }

  // Deactivate all first, then activate rightmost two beads (3 + 2 = 5)
  node.setBeadActive(0, 0, 0, false);
  node.setBeadActive(0, 0, 1, true);
  node.setBeadActive(0, 0, 2, true);
  node.setBeadActive(0, 1, 0, false);
  assert.equal(node.columns[0].currentSum, 5);
  assert.equal(node.columns[0].solved, true);
  assert.equal(node.solved, true);

  // Incorrect combination must stay unsolved
  node.setBeadActive(0, 1, 0, true); // 5 - 2 = 3
  assert.equal(node.columns[0].currentSum, 3);
  assert.equal(node.solved, false);
});

test('All five levels exist, have distinct themes, and every puzzle column is mathematically solvable', () => {
  const lm = new LevelManager();
  const configs = lm.getLevelConfigs();
  assert.equal(configs.length, 5);

  const styles = new Set();
  for (let id = 1; id <= 5; id += 1) {
    const level = lm.loadLevel(id);
    styles.add(level.theme.style);

    const pm = new PuzzleManager(level.abacusNodes);
    const check = pm.validateAllSolvable();
    assert.equal(check.ok, true, `Level ${id} failed solvability on node ${check.failedNode}`);

    // Apply found solution to every node and verify completion
    for (let n = 0; n < level.abacusNodes.length; n += 1) {
      const node = level.abacusNodes[n];
      assert.equal(isAbacusSolvable(node), true);
      for (let c = 0; c < node.columns.length; c += 1) {
        const sol = findColumnSolution(node.columns[c]);
        assert.ok(sol && sol.length > 0);
        for (let s = 0; s < sol.length; s += 1) {
          node.setBeadActive(c, sol[s].r, sol[s].b, true);
        }
      }
      assert.equal(node.solved, true, `Node ${node.id} did not solve when solution applied`);
    }
    assert.equal(pm.isAllSolved(), true, `Level ${id} PuzzleManager did not mark all solved`);
  }

  assert.equal(styles.size, 5, 'All 5 levels must have distinct visual styles');
});

test('Sentry AI respects line-of-sight occlusion, hiding alcoves, and sound waves', () => {
  const cm = new CollisionManager(1280, 720);
  const player = new Player(400, 570);
  const wallLevel = {
    platforms: [
      { x: 0, y: 636, w: 1280, h: 84 },
      { x: 300, y: 500, w: 40, h: 136 } // Solid pillar between sentry and player
    ],
    barriers: []
  };

  const sentry = new Sentry({
    id: 'test_s',
    waypoints: [{ x: 160, y: 590 }, { x: 240, y: 590 }],
    visionRange: 300,
    hearingRange: 200
  });
  sentry.facing = 1;

  // Occluded by wall & silent -> should stay PATROL / IDLE with zero suspicion
  player.noise = 0;
  for (let i = 0; i < 10; i += 1) {
    sentry.update(0.1, player, wallLevel, cm, null);
  }
  assert.equal(sentry.suspicion, 0);

  // Remove wall, player hides inside hiding alcove -> should not visually detect
  const openLevel = { platforms: [{ x: 0, y: 636, w: 1280, h: 84 }], barriers: [] };
  sentry.x = 260;
  sentry.facing = 1;
  player.x = 340;
  player.isHiding = true;
  sentry.update(0.2, player, openLevel, cm, null);
  assert.equal(sentry.suspicion, 0);

  // Uncover and emit loud noise -> should escalate to SUSPICIOUS / INVESTIGATING / ALERT
  player.isHiding = false;
  player.noise = 85;
  for (let i = 0; i < 20; i += 1) {
    sentry.update(0.1, player, openLevel, cm, null);
  }
  assert.ok(
    sentry.state === SENTRY_STATES.ALERT || sentry.state === SENTRY_STATES.INVESTIGATING,
    `Expected escalated state, got ${sentry.state}`
  );
});

test('TideBarrier cycles through phases and never traps player permanently', () => {
  const cm = new CollisionManager(1280, 720);
  const barrier = new TideBarrier({
    id: 'tb',
    x: 400,
    y: 526,
    w: 28,
    h: 110,
    openDuration: 1,
    warnDuration: 1,
    growDuration: 0.5,
    closedDuration: 1,
    retractDuration: 0.5
  });

  const seenPhases = new Set();
  for (let i = 0; i < 50; i += 1) {
    barrier.update(0.1);
    seenPhases.add(barrier.phase);
  }
  assert.ok(seenPhases.has(BARRIER_PHASES.OPEN));
  assert.ok(seenPhases.has(BARRIER_PHASES.WARNING));
  assert.ok(seenPhases.has(BARRIER_PHASES.CLOSED));

  // Force closed barrier and verify player inside barrier gets pushed out cleanly
  barrier.growth = 1.0;
  const player = new Player(402, 570);
  cm.moveAndCollide(player, 0, 0, [{ x: 0, y: 636, w: 1280, h: 84 }], [barrier], false);
  const box = barrier.getCollisionBox();
  const stillOverlapping = player.x < box.x + box.w && player.x + player.w > box.x;
  assert.equal(stillOverlapping, false, 'Player should be pushed safely outside closed barrier');
});

test('AbacusNode RESET and CLOSE panel buttons and AudioManager volume clamping work reliably', () => {
  const { AudioManager } = require('../js/audioManager');
  const storage = createMockStorage();
  const save = new SaveManager(storage);
  const audio = new AudioManager(save);

  audio.setMusicVolume(1.8);
  audio.setSfxVolume(-0.4);
  assert.equal(audio.musicVolume, 1);
  assert.equal(audio.sfxVolume, 0);
  assert.equal(audio.toggleMute(), true);
  assert.equal(save.data.settings.muted, true);

  const node = new AbacusNode({
    id: 'btn_test',
    x: 200,
    y: 500,
    columns: [{ label: 'SUM', target: 5, rails: [[2], [3]] }]
  });
  node.setBeadActive(0, 0, 0, true);
  node.setBeadActive(0, 1, 0, true);
  assert.equal(node.solved, true);

  const layout = node.computePanelLayout();
  assert.equal(node.isPointInRect(layout.closeBtn.x + 5, layout.closeBtn.y + 5, layout.closeBtn), true);
  assert.equal(node.isPointInRect(layout.resetBtn.x + 5, layout.resetBtn.y + 5, layout.resetBtn), true);

  node.resetAllBeads();
  assert.equal(node.columns[0].currentSum, 0);
  assert.equal(node.solved, false);
});
