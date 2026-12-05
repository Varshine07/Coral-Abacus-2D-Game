(function (root) {
  'use strict';

  class InputManager {
    constructor(canvas, logicalWidth = 1280, logicalHeight = 720) {
      this.canvas = canvas;
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;

      this.keys = new Set();
      this.justPressed = new Set();
      this.pointer = {
        x: 0,
        y: 0,
        down: false,
        justDown: false,
        justUp: false
      };

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._onBlur = this._handleBlur.bind(this);

      this.attach();
    }

    attach() {
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('blur', this._onBlur);
      }
      if (this.canvas) {
        this.canvas.addEventListener('mousedown', this._onPointerDown);
        window.addEventListener('mousemove', this._onPointerMove);
        window.addEventListener('mouseup', this._onPointerUp);
        this.canvas.addEventListener('touchstart', this._onPointerDown, { passive: false });
        window.addEventListener('touchmove', this._onPointerMove, { passive: false });
        window.addEventListener('touchend', this._onPointerUp);
      }
    }

    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('blur', this._onBlur);
        window.removeEventListener('mousemove', this._onPointerMove);
        window.removeEventListener('mouseup', this._onPointerUp);
        window.removeEventListener('touchmove', this._onPointerMove);
        window.removeEventListener('touchend', this._onPointerUp);
      }
      if (this.canvas) {
        this.canvas.removeEventListener('mousedown', this._onPointerDown);
        this.canvas.removeEventListener('touchstart', this._onPointerDown);
      }
    }

    _normalizeKey(e) {
      const k = e.key || '';
      if (k === ' ') return 'Space';
      return k.length === 1 ? k.toLowerCase() : k;
    }

    _handleKeyDown(e) {
      const code = this._normalizeKey(e);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    }

    _handleKeyUp(e) {
      const code = this._normalizeKey(e);
      this.keys.delete(code);
    }

    _handleBlur() {
      this.keys.clear();
      this.justPressed.clear();
      this.pointer.down = false;
    }

    _toCanvasCoords(e) {
      if (!this.canvas) return { x: 0, y: 0 };
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches && e.touches.length ? e.touches[0].clientY : e.clientY;
      if (typeof clientX !== 'number' || rect.width === 0 || rect.height === 0) {
        return { x: this.pointer.x, y: this.pointer.y };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * this.logicalWidth,
        y: ((clientY - rect.top) / rect.height) * this.logicalHeight
      };
    }

    _handlePointerDown(e) {
      if (e.type === 'touchstart') e.preventDefault();
      const pt = this._toCanvasCoords(e);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.pointer.down = true;
      this.pointer.justDown = true;
    }

    _handlePointerMove(e) {
      if (e.type === 'touchmove' && this.pointer.down) e.preventDefault();
      const pt = this._toCanvasCoords(e);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
    }

    _handlePointerUp() {
      if (this.pointer.down) {
        this.pointer.justUp = true;
      }
      this.pointer.down = false;
    }

    isDown(key) {
      return this.keys.has(key);
    }

    isAnyDown(list) {
      for (let i = 0; i < list.length; i += 1) {
        if (this.keys.has(list[i])) return true;
      }
      return false;
    }

    wasPressed(key) {
      return this.justPressed.has(key);
    }

    wasAnyPressed(list) {
      for (let i = 0; i < list.length; i += 1) {
        if (this.justPressed.has(list[i])) return true;
      }
      return false;
    }

    endFrame() {
      this.justPressed.clear();
      this.pointer.justDown = false;
      this.pointer.justUp = false;
    }
  }

  const exportsObj = { InputManager };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.InputManager = InputManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
