import { QuadrupoleVehicle } from './vehicle.js';
import { IonSystem } from './ions.js';
import { Level1Tutorial } from './level1.js';
import { TwoLaneLevel } from './level2.js';
import { Level3Gauntlet } from './level3.js';
import { Level4Apex } from './level4.js';
import { Level5Maelstrom } from './level5.js';

/**
 * Icy Fjord Environment & Rendering System
 * Renders an atmospheric arctic fjord with aurora borealis, parallax mountains,
 * animated water, drifting ice floes, falling snow, and the quadrupole vehicle.
 */
export class FjordEnvironment {
  constructor() {
    this.time = 0;
    this.cameraX = 0;
    this.vehicle = new QuadrupoleVehicle(0);
    this.ions = new IonSystem();
    this.level1 = new Level1Tutorial();
    this.level2 = new TwoLaneLevel();
    this.level3 = new Level3Gauntlet();
    this.level4 = new Level4Apex();
    this.level5 = new Level5Maelstrom();
    this.currentLevel = 1; // 1..5
    this.level3Unlocked = false;
    this.level4Unlocked = false;
    this.level5Unlocked = false;

    this.width = 1280;
    this.height = 720;

    this.stars = this._createStars(90);
    this.snowflakes = this._createSnowflakes(140);
    this.iceFloes = this._createIceFloes(8);
  }

  onResize(width, height) {
    this.width = width;
    this.height = height;
  }

  _createStars(count) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.48,
        radius: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.5,
      });
    }
    return stars;
  }

  _createSnowflakes(count) {
    const flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random(),
        y: Math.random(),
        radius: 1 + Math.random() * 2.2,
        speedY: 0.03 + Math.random() * 0.05,
        speedX: -0.015 - Math.random() * 0.02,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.55,
      });
    }
    return flakes;
  }

  _createIceFloes(count) {
    const floes = [];
    for (let i = 0; i < count; i++) {
      floes.push({
        offset: (i / count) * 2400 - 1200,
        width: 70 + Math.random() * 110,
        height: 10 + Math.random() * 10,
        speed: 8 + Math.random() * 12,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
    return floes;
  }

  update(dt, engine) {
    this.time += dt;

    // Press L to cycle through unlocked levels
    if (engine.wasKeyPressed('KeyL')) {
      const maxLevel = this.level5Unlocked ? 5 : this.level4Unlocked ? 4 : this.level3Unlocked ? 3 : 2;
      this.currentLevel = (this.currentLevel % maxLevel) + 1;
      this.cameraX = 0;
      this.vehicle = new QuadrupoleVehicle(0);
      this.ions = new IonSystem();
      this.level1.reset();
      this.level2.reset();
      this.level3.reset();
      this.level4.reset();
      this.level5.reset();
      return;
    }

    if (this.currentLevel === 1) {
      const action = this.level1.update(dt, engine, this.vehicle, this.ions);
      if (action === 'restart') {
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.ions = new IonSystem();
        this.level1.reset();
        return;
      }

      if (this.level1.state === 'playing') {
        this.vehicle.update(dt, engine, this.ions.instability);
        this.ions.update(dt, this.vehicle);
        this.cameraX += (this.vehicle.x - this.cameraX) * Math.min(4 * dt, 1);
      }
    } else if (this.currentLevel === 2) {
      const action = this.level2.update(dt, engine, this.vehicle);
      if (action === 'next_level') {
        this.level3Unlocked = true;
        this.currentLevel = 3;
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        return;
      }
      if (action === 'restart') {
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.level2.reset();
        return;
      }

      if (this.level2.state === 'playing') {
        const activeInstability = this.level2.lanes[this.level2.activeLane].ions.instability;
        this.vehicle.update(dt, engine, activeInstability);
        this.cameraX += (this.vehicle.x - this.cameraX) * Math.min(4 * dt, 1);
      }
    } else if (this.currentLevel === 3) {
      const action = this.level3.update(dt, engine, this.vehicle);
      if (action === 'next_level') {
        this.level4Unlocked = true;
        this.currentLevel = 4;
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.ions = new IonSystem();
        return;
      }
      if (action === 'restart') {
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.level3.reset();
        return;
      }

      if (this.level3.state === 'playing') {
        const activeInstability = this.level3.lanes[this.level3.activeLane].ions.instability;
        const timePressure = (1 - this.level3.timeRemaining / this.level3.totalTime) * 0.28;
        this.vehicle.update(dt, engine, activeInstability, timePressure);
        this.cameraX += (this.vehicle.x - this.cameraX) * Math.min(4 * dt, 1);
      }
    } else if (this.currentLevel === 4) {
      const action = this.level4.update(dt, engine, this.vehicle);
      if (action === 'next_level') {
        this.level5Unlocked = true;
        this.currentLevel = 5;
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.ions = new IonSystem();
        return;
      }
      if (action === 'restart') {
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.level4.reset();
        return;
      }

      if (this.level4.state === 'playing') {
        const activeInstability = this.level4.lanes[this.level4.activeLane].ions.instability;
        const baseTimePressure = (1 - this.level4.timeRemaining / this.level4.totalTime) * 0.3;
        const fluctuation = Math.sin(this.level4.time * 5.2) * 0.08 + Math.cos(this.level4.time * 8.1) * 0.05;
        const decayPressure = this.level4.focusDecayTimer > 6.0 ? 0.14 : 0;
        const timePressure = baseTimePressure + fluctuation + decayPressure;
        this.vehicle.update(dt, engine, activeInstability, timePressure);
        this.cameraX += (this.vehicle.x - this.cameraX) * Math.min(4 * dt, 1);
      }
    } else {
      const action = this.level5.update(dt, engine, this.vehicle);
      if (action === 'restart') {
        this.cameraX = 0;
        this.vehicle = new QuadrupoleVehicle(0);
        this.level5.reset();
        return;
      }

      if (this.level5.state === 'playing') {
        const activeInstability = this.level5.lanes[this.level5.activeLane].ions.instability;
        const baseTimePressure = (1 - this.level5.timeRemaining / this.level5.totalTime) * 0.34;
        const fluctuation = Math.sin(this.level5.time * 6.0) * 0.09 + Math.cos(this.level5.time * 9.0) * 0.06;
        this.vehicle.update(dt, engine, activeInstability, baseTimePressure + fluctuation);
        this.cameraX += (this.vehicle.x - this.cameraX) * Math.min(4 * dt, 1);
      }
    }

    // Update snowflakes
    for (const flake of this.snowflakes) {
      flake.y += flake.speedY * dt;
      flake.x += (flake.speedX + Math.sin(this.time * 1.2 + flake.driftPhase) * 0.008) * dt;

      if (flake.y > 1.02) {
        flake.y = -0.02;
        flake.x = Math.random();
      }
      if (flake.x < -0.02) flake.x = 1.02;
      if (flake.x > 1.02) flake.x = -0.02;
    }

    // Update drifting ice floes
    for (const floe of this.iceFloes) {
      floe.offset -= floe.speed * dt;
      if (floe.offset < this.cameraX - 1400) {
        floe.offset = this.cameraX + 1400;
      }
    }
  }

  render(ctx) {
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.62;

    this._renderSky(ctx, w, h, horizonY);
    this._renderStars(ctx, w, h);
    this._renderAurora(ctx, w, h);
    this._renderMoon(ctx, w, h);

    // Parallax fjord mountain ranges
    this._renderMountainLayer(ctx, w, horizonY, 0.08, 170, '#10273b', '#c6e2f0', 0);
    this._renderMountainLayer(ctx, w, horizonY, 0.18, 125, '#0b1e30', '#9ec5da', 140);
    this._renderMountainLayer(ctx, w, horizonY, 0.32, 85, '#071524', '#6d9bb5', 310);

    this._renderWater(ctx, w, h, horizonY);
    this._renderIceFloes(ctx, w, horizonY);

    const vehicleScreenX = w * 0.5 + (this.vehicle.x - this.cameraX);
    const vehicleBaseY = horizonY + (h - horizonY) * 0.52;
    if (this.currentLevel === 1) {
      this.ions.render(ctx, w, vehicleBaseY, this.cameraX, this.vehicle);
      this.vehicle.render(ctx, vehicleScreenX, vehicleBaseY);
      this.level1.render(ctx, w, h, vehicleBaseY, this.cameraX, this.vehicle, this.ions);
    } else if (this.currentLevel === 2) {
      this.level2.render(ctx, w, h, vehicleBaseY, this.cameraX, this.vehicle);
      this.vehicle.render(ctx, vehicleScreenX, vehicleBaseY + this.level2.laneOffsetY);
    } else if (this.currentLevel === 3) {
      this.level3.render(ctx, w, h, vehicleBaseY, this.cameraX, this.vehicle);
      this.vehicle.render(ctx, vehicleScreenX, vehicleBaseY + this.level3.laneOffsetY);
    } else if (this.currentLevel === 4) {
      this.level4.render(ctx, w, h, vehicleBaseY, this.cameraX, this.vehicle);
      this.vehicle.render(ctx, vehicleScreenX, vehicleBaseY + this.level4.laneOffsetY);
    } else {
      this.level5.render(ctx, w, h, vehicleBaseY, this.cameraX, this.vehicle);
      this.vehicle.render(ctx, vehicleScreenX, vehicleBaseY + this.level5.laneOffsetY);
    }

    this._renderSnow(ctx, w, h);
  }

  _renderSky(ctx, w, h, horizonY) {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
    grad.addColorStop(0, '#040b14');
    grad.addColorStop(0.55, '#0b2238');
    grad.addColorStop(1, '#1a4361');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, horizonY + 2);
  }

  _renderStars(ctx, w, h) {
    ctx.save();
    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(this.time * s.speed + s.phase);
      ctx.fillStyle = `rgba(225, 245, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderAurora(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let band = 0; band < 2; band++) {
      const baseY = h * (0.16 + band * 0.08);
      const grad = ctx.createLinearGradient(0, baseY - 60, 0, baseY + 80);
      if (band === 0) {
        grad.addColorStop(0, 'rgba(30, 220, 165, 0)');
        grad.addColorStop(0.5, 'rgba(55, 235, 180, 0.16)');
        grad.addColorStop(1, 'rgba(30, 160, 220, 0)');
      } else {
        grad.addColorStop(0, 'rgba(80, 190, 255, 0)');
        grad.addColorStop(0.5, 'rgba(110, 215, 255, 0.11)');
        grad.addColorStop(1, 'rgba(40, 220, 175, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 90);
      for (let x = 0; x <= w; x += 24) {
        const wave =
          Math.sin(x * 0.004 + this.time * 0.35 + band * 1.7) * 28 +
          Math.cos(x * 0.009 - this.time * 0.22) * 14;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, baseY + 110);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _renderMoon(ctx, w, h) {
    const mx = w * 0.78;
    const my = h * 0.18;
    const glow = ctx.createRadialGradient(mx, my, 8, mx, my, 95);
    glow.addColorStop(0, 'rgba(230, 246, 255, 0.95)');
    glow.addColorStop(0.22, 'rgba(195, 232, 255, 0.35)');
    glow.addColorStop(1, 'rgba(195, 232, 255, 0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderMountainLayer(ctx, w, horizonY, parallax, maxPeak, bodyColor, snowColor, seed) {
    const step = 90;
    const offset = (this.cameraX * parallax) % step;
    const startIdx = Math.floor((this.cameraX * parallax) / step) - 1;
    const count = Math.ceil(w / step) + 3;

    const peakAt = (idx) => {
      const n = Math.sin((idx + seed) * 12.9898) * 43758.5453;
      const frac = n - Math.floor(n);
      return horizonY - (0.35 + frac * 0.65) * maxPeak;
    };

    // Mountain body
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-step, horizonY + 2);
    for (let i = 0; i <= count; i++) {
      const x = i * step - offset;
      const y = peakAt(startIdx + i);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + step, horizonY + 2);
    ctx.closePath();
    ctx.fill();

    // Subtle snow caps on peaks
    ctx.fillStyle = snowColor;
    ctx.globalAlpha = 0.35;
    for (let i = 1; i < count; i++) {
      const x = i * step - offset;
      const y = peakAt(startIdx + i);
      const leftY = peakAt(startIdx + i - 1);
      const rightY = peakAt(startIdx + i + 1);
      if (y < leftY && y < rightY) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 22, y + 24);
        ctx.lineTo(x + 22, y + 24);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  _renderWater(ctx, w, h, horizonY) {
    const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    waterGrad.addColorStop(0, '#12334c');
    waterGrad.addColorStop(0.35, '#0b2236');
    waterGrad.addColorStop(1, '#040e18');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Animated wave highlights
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 215, 245, 0.16)';
    ctx.lineWidth = 1.5;

    for (let row = 0; row < 7; row++) {
      const yBase = horizonY + 12 + row * ((h - horizonY) / 7);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 20) {
        const waveY =
          yBase + Math.sin(x * 0.02 + this.time * (1.2 + row * 0.15) + row) * (1.5 + row * 0.35);
        if (x === 0) ctx.moveTo(x, waveY);
        else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderIceFloes(ctx, w, horizonY) {
    const waterY = horizonY + (this.height - horizonY) * 0.38;
    ctx.save();
    for (const floe of this.iceFloes) {
      const screenX = w * 0.5 + (floe.offset - this.cameraX);
      if (screenX < -200 || screenX > w + 200) continue;

      const bob = Math.sin(this.time * 1.4 + floe.bobPhase) * 2.2;
      const y = waterY + bob;

      // Ice top
      ctx.fillStyle = '#cbe7f5';
      ctx.beginPath();
      ctx.moveTo(screenX - floe.width * 0.5, y);
      ctx.lineTo(screenX - floe.width * 0.35, y - floe.height * 0.55);
      ctx.lineTo(screenX + floe.width * 0.38, y - floe.height * 0.45);
      ctx.lineTo(screenX + floe.width * 0.5, y);
      ctx.closePath();
      ctx.fill();

      // Ice underwater edge
      ctx.fillStyle = '#6da6c4';
      ctx.fillRect(screenX - floe.width * 0.48, y, floe.width * 0.96, 4);
    }
    ctx.restore();
  }

  _renderBoat(ctx, w, horizonY) {
    const screenX = w * 0.5 + (this.boatX - this.cameraX);
    const baseY = horizonY + (this.height - horizonY) * 0.52;
    const bob = Math.sin(this.time * 2.2) * 3;
    const tilt = Math.sin(this.time * 1.6) * 0.03 + (this.boatVx / 220) * 0.04;

    ctx.save();
    ctx.translate(screenX, baseY + bob);
    ctx.rotate(tilt);
    ctx.scale(this.boatFacing, 1);

    // Hull
    ctx.fillStyle = '#2d1c13';
    ctx.beginPath();
    ctx.moveTo(-46, -6);
    ctx.quadraticCurveTo(-30, 14, 0, 14);
    ctx.quadraticCurveTo(32, 14, 48, -8);
    ctx.lineTo(40, -14);
    ctx.quadraticCurveTo(0, -2, -38, -12);
    ctx.closePath();
    ctx.fill();

    // Mast
    ctx.strokeStyle = '#4a3121';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -56);
    ctx.stroke();

    // Sail
    ctx.fillStyle = '#d9e6ee';
    ctx.beginPath();
    ctx.moveTo(2, -52);
    ctx.quadraticCurveTo(28, -34, 24, -12);
    ctx.lineTo(2, -14);
    ctx.closePath();
    ctx.fill();

    // Lantern glow
    const lantern = ctx.createRadialGradient(-28, -12, 1, -28, -12, 16);
    lantern.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
    lantern.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(-28, -12, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderSnow(ctx, w, h) {
    ctx.save();
    for (const flake of this.snowflakes) {
      ctx.fillStyle = `rgba(235, 247, 255, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x * w, flake.y * h, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
