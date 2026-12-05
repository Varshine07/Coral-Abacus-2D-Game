(function (root) {
  'use strict';

  const GAME_STATES = Object.freeze({
    MAIN_MENU: 'MAIN_MENU',
    INTRO: 'INTRO',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    INTERACTING: 'INTERACTING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
  });

  const VALID_STATES = new Set(Object.values(GAME_STATES));

  class GameStateManager {
    constructor(initialState = GAME_STATES.INTRO) {
      this.current = VALID_STATES.has(initialState) ? initialState : GAME_STATES.MAIN_MENU;
      this.previous = null;
      this.listeners = [];
    }

    getState() {
      return this.current;
    }

    is(state) {
      return this.current === state;
    }

    isActiveGameplay() {
      return this.current === GAME_STATES.PLAYING || this.current === GAME_STATES.INTERACTING;
    }

    setState(nextState, payload = {}) {
      if (!VALID_STATES.has(nextState)) {
        throw new Error('Invalid game state: ' + String(nextState));
      }
      if (this.current === nextState && !payload.force) {
        return false;
      }
      const prev = this.current;
      this.previous = prev;
      this.current = nextState;
      for (let i = 0; i < this.listeners.length; i += 1) {
        this.listeners[i](nextState, prev, payload);
      }
      return true;
    }

    onChange(listener) {
      if (typeof listener === 'function') {
        this.listeners.push(listener);
      }
      return () => {
        this.listeners = this.listeners.filter((fn) => fn !== listener);
      };
    }
  }

  const exportsObj = { GAME_STATES, GameStateManager };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.GAME_STATES = GAME_STATES;
    root.CoralAbacus.GameStateManager = GameStateManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
