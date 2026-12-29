/**
 * Core HTML5 Canvas Game Engine
 * Handles the requestAnimationFrame loop, delta time, DPR-aware resizing, and input state.
 */
export class GameEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.running = false;
    this.paused = false;
    this.lastTimestamp = 0;
    this.rafId = null;

    /** @type {Set<string>} */
    this.keys = new Set();

    /** @type {Array<{ update?: (dt: number, engine: GameEngine) => void, render?: (ctx: CanvasRenderingContext2D, engine: GameEngine) => void, onResize?: (w: number, h: number) => void }>} */
    this.systems = [];

    this._onResize = this._handleResize.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._loop = this._tick.bind(this);

    this._handleResize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  /**
   * Register a game system or scene object with update/render/onResize hooks.
   * @param {object} system
   */
  addSystem(system) {
    this.systems.push(system);
    if (typeof system.onResize === 'function') {
      system.onResize(this.width, this.height);
    }
  }

  /**
   * Check if a key code is currently pressed.
   * @param {string} code
   * @returns {boolean}
   */
  isKeyDown(code) {
    return this.keys.has(code);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  togglePause() {
    this.paused = !this.paused;
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  _handleResize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    for (const system of this.systems) {
      if (typeof system.onResize === 'function') {
        system.onResize(this.width, this.height);
      }
    }
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyDown(e) {
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      this.togglePause();
    }
    this.keys.add(e.code);
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  /**
   * @param {number} timestamp
   */
  _tick(timestamp) {
    if (!this.running) return;

    // Clamp delta time to avoid huge jumps when tabbing back in
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.lastTimestamp = timestamp;

    if (!this.paused) {
      for (const system of this.systems) {
        if (typeof system.update === 'function') {
          system.update(dt, this);
        }
      }
    }

    this.ctx.clearRect(0, 0, this.width, this.height);
    for (const system of this.systems) {
      if (typeof system.render === 'function') {
        system.render(this.ctx, this);
      }
    }

    if (this.paused) {
      this._renderPauseOverlay();
    }

    this.rafId = requestAnimationFrame(this._loop);
  }

  _renderPauseOverlay() {
    const { ctx, width, height } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 19, 31, 0.45)';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', width / 2, height / 2);
    ctx.restore();
  }
}
