import { IonSystem } from './ions.js';
import { soundFX } from './audio.js';

/**
 * Level 5: Maelstrom Core (Final Level)
 * The most dangerous fjord with a unique crimson-violet storm atmosphere,
 * ultra-narrow channels, 7-point complex winding tubes, multiple icebergs, and fastest ions.
 */
export class Level5Maelstrom {
  constructor() {
    this.targetPerLane = 3; // per stage (3 stages total)
    this.totalTime = 40.0;
    this.reset();
  }

  reset() {
    this.stage = 1; // 1 = Approach, 2 = Surge, 3 = Massive Iceberg Finale
    this.state = 'playing';
    this.failReason = '';
    this.overpressureTimer = 0;
    this.maxOverpressureTime = 1.3;
    this.timeRemaining = this.totalTime;
    this._warningCooldown = 0;

    this.activeLane = 0;
    this.laneOffsetY = -22; // ultra-narrow channels
    this.time = 0;
    this.windForce = 0;

    // Massive moving iceberg (activates in Stage 3 finale)
    this.massiveBerg = { x: 320, baseX: 80, range: 260, width: 108, height: 72, vx: -56, active: false };

    this.barriers = [
      { x: -30, yOffset: -22, vy: 46, width: 20, height: 36 },
      { x: 130, yOffset: 22, vy: -48, width: 20, height: 36 },
      { x: 290, yOffset: -22, vy: 46, width: 20, height: 36 },
    ];

    this.lanes = [
      {
        name: 'CORE NORTH',
        yOffset: -22,
        ions: this._createMaelstromIons(-150, 240),
        obstacles: [
          { x: -240, baseX: -240, width: 44, height: 32, vx: 50, range: 90, calveTimer: 2.5, pattern: 'patrol', isChunk: false },
          { x: 10, baseX: 10, width: 42, height: 30, vx: -44, range: 85, calveTimer: 3.8, pattern: 'sine', isChunk: false },
          { x: 220, baseX: 220, width: 48, height: 36, vx: -52, range: 100, calveTimer: 3.0, pattern: 'surge', isChunk: false },
        ],
      },
      {
        name: 'CORE SOUTH',
        yOffset: 22,
        ions: this._createMaelstromIons(-90, 300),
        obstacles: [
          { x: -130, baseX: -130, width: 46, height: 34, vx: -48, range: 90, calveTimer: 2.8, pattern: 'sine', isChunk: false },
          { x: 110, baseX: 110, width: 44, height: 32, vx: 44, range: 85, calveTimer: 4.2, pattern: 'surge', isChunk: false },
          { x: 330, baseX: 330, width: 50, height: 38, vx: 50, range: 100, calveTimer: 3.4, pattern: 'patrol', isChunk: false },
        ],
      },
    ];
  }

  _createMaelstromIons(startX, endX) {
    const sys = new IonSystem();
    sys.requireAllFourPoles = true;
    sys.maxAlignDiffOverride = 0.11; // Ultimate ~6 deg alignment challenge
    sys.interferenceZones = [
      { x: startX + 60, radius: 115 },
      { x: endX - 50, radius: 110 },
    ];
    const span = endX - startX;
    // 7-point complex winding tube
    sys.tubePoints = [
      { x: startX, y: -60 },
      { x: startX + span * 0.16, y: -132 },
      { x: startX + span * 0.33, y: -50 },
      { x: startX + span * 0.5, y: -140 },
      { x: startX + span * 0.66, y: -52 },
      { x: startX + span * 0.83, y: -128 },
      { x: endX, y: -108 },
    ];
    for (const ion of sys.ions) {
      ion.vx *= 1.8;
      ion.vy *= 1.8;
    }
    return sys;
  }

  update(dt, engine, vehicle) {
    this.time += dt;
    if (this.state !== 'playing') {
      if (engine.wasKeyPressed('Enter') || engine.wasKeyPressed('KeyR')) {
        return 'restart';
      }
      return null;
    }

    this.windForce = Math.sin(this.time * 1.1) * 44;
    vehicle.vx += this.windForce * dt;
    vehicle.targetFieldAngle = Math.max(
      -Math.PI / 4,
      Math.min(Math.PI / 4, vehicle.targetFieldAngle + Math.sin(this.time * 3.6) * 0.18 * dt)
    );

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining < 10 && this.timeRemaining > 0) {
      this._warningCooldown -= dt;
      if (this._warningCooldown <= 0) {
        this._warningCooldown = 1.0;
        soundFX.playWarning();
      }
    }
    if (this.timeRemaining <= 0) {
      this.state = 'failed';
      this.failReason = 'TIME EXPIRED — The Maelstrom Core consumed the fjord!';
      return null;
    }

    if (
      engine.wasKeyPressed('Tab') ||
      engine.wasKeyPressed('KeyS') ||
      engine.wasKeyPressed('ArrowDown')
    ) {
      this.activeLane = this.activeLane === 0 ? 1 : 0;
    }

    const targetY = this.lanes[this.activeLane].yOffset;
    this.laneOffsetY += (targetY - this.laneOffsetY) * Math.min(11 * dt, 1);

    for (let i = 0; i < this.lanes.length; i++) {
      this.lanes[i].ions.update(dt * 1.45, vehicle, i === this.activeLane);
    }

    if (
      this.lanes[0].ions.deliveredCount >= this.targetPerLane &&
      this.lanes[1].ions.deliveredCount >= this.targetPerLane
    ) {
      if (this.stage < 3) {
        this.stage += 1;
        this.timeRemaining = Math.min(this.totalTime, this.timeRemaining + 18.0);
        this.lanes[0].ions.deliveredCount = 0;
        this.lanes[1].ions.deliveredCount = 0;
        for (const b of this.barriers) b.vy *= 1.2;
        if (this.stage === 3) {
          this.massiveBerg.active = true;
          soundFX.playCollision();
        } else {
          soundFX.playIonFocus();
        }
      } else {
        this.state = 'victory';
        soundFX.playIonFocus();
        return null;
      }
    }

    if (vehicle.isCritical) {
      this.state = 'failed';
      this.failReason = 'PRESSURE LIMIT EXCEEDED!';
      return null;
    }
    if (vehicle.isRedline) {
      this.overpressureTimer += dt;
      if (this.overpressureTimer >= this.maxOverpressureTime) {
        this.state = 'failed';
        this.failReason = 'PRESSURE OVERLOAD!';
        return null;
      }
    } else {
      this.overpressureTimer = Math.max(0, this.overpressureTimer - dt * 1.5);
    }

    for (const b of this.barriers) {
      b.yOffset += b.vy * dt;
      if (b.yOffset > 28 || b.yOffset < -28) {
        b.vy = -b.vy;
        b.yOffset = Math.max(-28, Math.min(28, b.yOffset));
      }
      if (Math.abs(this.laneOffsetY - b.yOffset) < 18 && Math.abs(vehicle.x - b.x) < 46) {
        if (vehicle.hitFlashTimer <= 0) {
          vehicle.applyImpact(vehicle.x < b.x ? -200 : 200, 0.36);
        }
      }
    }

    for (const lane of this.lanes) {
      for (let i = lane.obstacles.length - 1; i >= 0; i--) {
        const obs = lane.obstacles[i];
        if (obs.isChunk) {
          obs.x += obs.vx * dt;
          obs.life -= dt;
          if (obs.life <= 0) lane.obstacles.splice(i, 1);
        } else {
          if (obs.pattern === 'sine') {
            obs.x = obs.baseX + Math.sin(this.time * 1.6 + obs.baseX) * obs.range;
          } else if (obs.pattern === 'surge') {
            const burst = 0.65 + 0.85 * Math.abs(Math.sin(this.time * 2.4));
            obs.x += obs.vx * burst * dt;
            if (obs.x > obs.baseX + obs.range || obs.x < obs.baseX - obs.range) {
              obs.vx = -obs.vx;
              obs.x = Math.max(obs.baseX - obs.range, Math.min(obs.baseX + obs.range, obs.x));
            }
          } else {
            obs.x += obs.vx * dt;
            if (obs.x > obs.baseX + obs.range || obs.x < obs.baseX - obs.range) {
              obs.vx = -obs.vx;
              obs.x = Math.max(obs.baseX - obs.range, Math.min(obs.baseX + obs.range, obs.x));
            }
          }
          obs.calveTimer -= dt;
          if (obs.calveTimer <= 0) {
            obs.calveTimer = 3.6 + Math.random() * 1.8;
            const dir = obs.vx >= 0 ? 1 : -1;
            lane.obstacles.push({
              x: obs.x + dir * 22,
              width: 22,
              height: 18,
              vx: dir * 82,
              life: 3.0,
              isChunk: true,
            });
          }
        }
      }

      if (Math.abs(this.laneOffsetY - lane.yOffset) < 15) {
        for (const obs of lane.obstacles) {
          if (Math.abs(vehicle.x - obs.x) < obs.width * 0.42 + 44 && vehicle.hitFlashTimer <= 0) {
            vehicle.applyImpact(vehicle.x < obs.x ? -180 : 180, 0.35);
          }
        }
      }
    }

    // Update massive moving iceberg in Stage 3
    if (this.massiveBerg.active) {
      const mb = this.massiveBerg;
      mb.x += mb.vx * dt;
      if (mb.x > mb.baseX + mb.range || mb.x < mb.baseX - mb.range) {
        mb.vx = -mb.vx;
        mb.x = Math.max(mb.baseX - mb.range, Math.min(mb.baseX + mb.range, mb.x));
      }
      if (Math.abs(vehicle.x - mb.x) < mb.width * 0.44 + 44 && vehicle.hitFlashTimer <= 0) {
        vehicle.applyImpact(vehicle.x < mb.x ? -220 : 220, 0.45);
      }
    }

    if (vehicle.stability <= 0) {
      this.state = 'failed';
      this.failReason = 'STABILITY LOST — Shattered in the Maelstrom Core!';
      return null;
    }

    return null;
  }

  render(ctx, width, height, baseY, cameraX, vehicle) {
    const offsetX = width * 0.5 - cameraX;

    // Unique crimson-violet Maelstrom storm atmosphere
    ctx.save();
    const stormAlpha = 0.16 + 0.06 * Math.sin(this.time * 2.5);
    ctx.fillStyle = `rgba(135, 25, 95, ${stormAlpha.toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Narrow channel edges
    ctx.save();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    for (const edgeY of [baseY - 44, baseY + 44]) {
      ctx.beginPath();
      ctx.moveTo(0, edgeY);
      for (let x = 0; x <= width; x += 50) {
        ctx.lineTo(x, edgeY + Math.sin((x - offsetX) * 0.035) * 7);
      }
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < this.lanes.length; i++) {
      const lane = this.lanes[i];
      const laneY = baseY + lane.yOffset;
      this._renderObstacles(ctx, offsetX, laneY, lane.obstacles, vehicle, i === this.activeLane);
      lane.ions.render(ctx, width, laneY, cameraX, vehicle, false);
    }

    ctx.save();
    for (const b of this.barriers) {
      const sx = offsetX + b.x;
      const sy = baseY + b.yOffset;
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
    }
    ctx.restore();

    // Render massive moving iceberg in Stage 3 with dramatic aura
    if (this.massiveBerg.active) {
      const mb = this.massiveBerg;
      const sx = offsetX + mb.x;
      const hw = mb.width * 0.5;
      const h = mb.height;

      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      ctx.strokeStyle = `rgba(248, 113, 113, ${(0.45 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, baseY - h * 0.25, hw + 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f5d0fe';
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - hw, baseY + 18);
      ctx.lineTo(sx - hw * 0.55, baseY - h * 0.75);
      ctx.lineTo(sx - hw * 0.1, baseY - h);
      ctx.lineTo(sx + hw * 0.45, baseY - h * 0.8);
      ctx.lineTo(sx + hw, baseY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (vehicle.hitFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(248, 113, 113, ${(vehicle.hitFlashTimer * 1.2).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    this._renderHUD(ctx, width);

    const activeIons = this.lanes[this.activeLane].ions;
    if ((activeIons._inInterference || activeIons._needsPrecision) && this.state === 'playing') {
      ctx.save();
      ctx.fillStyle = '#f0abfc';
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        'ULTIMATE ALIGNMENT: ALL 4 POLES + ±6° LOCK REQUIRED!',
        width / 2,
        84
      );
      ctx.restore();
    }

    if (this.state !== 'playing') {
      this._renderEndOverlay(ctx, width, height);
    }
  }

  _renderObstacles(ctx, offsetX, laneY, obstacles, vehicle, isActiveLane) {
    ctx.save();
    for (const obs of obstacles) {
      const sx = offsetX + obs.x;
      const hw = obs.width * 0.5;
      const h = obs.height;

      if (isActiveLane && Math.abs(vehicle.x - obs.x) < 170) {
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 12));
        ctx.strokeStyle = `rgba(255, 107, 107, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, laneY - h * 0.3, hw + 9, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = obs.isChunk ? '#c084fc' : '#e9d5ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - hw, laneY + 5);
      ctx.lineTo(sx - hw * 0.4, laneY - h * 0.7);
      ctx.lineTo(sx + hw * 0.1, laneY - h);
      ctx.lineTo(sx + hw, laneY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderHUD(ctx, width) {
    const nCount = Math.min(this.lanes[0].ions.deliveredCount, this.targetPerLane);
    const sCount = Math.min(this.lanes[1].ions.deliveredCount, this.targetPerLane);
    const windDir = this.windForce >= 0 ? '→' : '←';

    ctx.save();
    const boxW = Math.min(540, width - 40);
    const boxX = (width - boxW) / 2;
    ctx.fillStyle = 'rgba(18, 8, 28, 0.82)';
    ctx.fillRect(boxX, 14, boxW, 56);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.5)';
    ctx.strokeRect(boxX, 14, boxW, 56);

    ctx.fillStyle = this.timeRemaining < 10 ? '#ff6b6b' : '#f0abfc';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `LEVEL 5 (STAGE ${this.stage}/3)  |  TIME: ${Math.ceil(this.timeRemaining)}s  |  WIND: ${windDir}`,
      width / 2,
      28
    );

    ctx.fillStyle = '#f5d0fe';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `North: ${nCount}/${this.targetPerLane}   |   South: ${sCount}/${this.targetPerLane}   |   Active: ${this.lanes[this.activeLane].name}`,
      width / 2,
      50
    );
    ctx.restore();
  }

  _renderEndOverlay(ctx, width, height) {
    const isWin = this.state === 'victory';
    ctx.save();
    ctx.fillStyle = 'rgba(10, 4, 18, 0.78)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = isWin ? '#4ef5c8' : '#ff6b6b';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(isWin ? 'FJORD CONQUERED!' : 'MISSION FAILED', width / 2, height / 2 - 22);

    ctx.fillStyle = '#f5d0fe';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Master of the Quadrupole — All 5 levels complete!' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(245, 208, 254, 0.85)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('Press R or Enter for Instant Restart', width / 2, height / 2 + 44);
    ctx.restore();
  }
}
