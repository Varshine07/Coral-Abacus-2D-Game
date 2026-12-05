(function (root) {
  'use strict';

  function bootstrap() {
    const ns = root.CoralAbacus;
    if (!ns) return;

    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    const saveManager = new ns.SaveManager();
    const stateManager = new ns.GameStateManager(
      saveManager.data.introSeen ? ns.GAME_STATES.MAIN_MENU : ns.GAME_STATES.INTRO
    );
    const audioManager = new ns.AudioManager(saveManager);
    const inputManager = new ns.InputManager(canvas, 1280, 720);
    const animationManager = new ns.AnimationManager();
    const collisionManager = new ns.CollisionManager(1280, 720);
    const player = new ns.Player(96, 570);
    const puzzleManager = new ns.PuzzleManager();
    const levelManager = new ns.LevelManager();
    const uiManager = new ns.UIManager(stateManager, saveManager, audioManager, levelManager);

    const engine = new ns.GameEngine(canvas, {
      stateManager,
      saveManager,
      audioManager,
      inputManager,
      animationManager,
      collisionManager,
      player,
      puzzleManager,
      levelManager,
      uiManager
    });

    // Expose clean debug/test hook without polluting gameplay
    root.coralAbacusApp = engine;
    engine.start();

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        engine.stop();
        inputManager.destroy();
        audioManager.destroy();
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
      bootstrap();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
