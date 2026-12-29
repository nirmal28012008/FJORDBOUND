import { IonSystem } from './ions.js';
import { soundFX } from './audio.js';

/**
 * Level 3: Narrow Fjord Gauntlet
 * Features narrower fjord channels, complex multi-bend winding tubes,
 * faster ion speeds, and denser moving/calving iceberg hazards.
 */
export class Level3Gauntlet {
  constructor() {
    this.targetPerLane = 4; // per stage (2 stages = 8 total per channel)
    this.totalTime = 45.0;
    this.reset();
  }

  reset() {
    this.stage = 1; // 1 = Calibration, 2 = Core Surge
    this.stageBannerTimer = 2.0;
    this.state = 'playing';
    this.failReason = '';
    this.overpressureTimer = 0;
    this.maxOverpressureTime = 1.6;
    this.timeRemaining = this.totalTime;
    this._warningCooldown = 0;

    this.activeLane = 0;
    this.laneOffsetY = -28; // narrower channel spacing
    this.time = 0;

    // Moving ice barriers that slide vertically between channels
    this.barriers = [
      { x: 30, yOffset: -28, vy: 34, width: 20, height: 42 },
      { x: 260, yOffset: 28, vy: -34, width: 20, height: 42 },
    ];

    this.lanes = [
      {
        name: 'NORTH CHANNEL',
        yOffset: -28,
        ions: this._createComplexIons(-140, 220),
        obstacles: [
          { x: -230, baseX: -230, width: 48, height: 34, vx: 38, range: 115, calveTimer: 3.5, isChunk: false },
          { x: 180, baseX: 180, width: 52, height: 38, vx: -42, range: 125, calveTimer: 5.0, isChunk: false },
        ],
      },
      {
        name: 'SOUTH CHANNEL',
        yOffset: 28,
        ions: this._createComplexIons(-80, 280),
        obstacles: [
          { x: -110, baseX: -110, width: 50, height: 36, vx: -36, range: 115, calveTimer: 4.0, isChunk: false },
          { x: 340, baseX: 340, width: 54, height: 40, vx: 40, range: 125, calveTimer: 6.0, isChunk: false },
        ],
      },
    ];
  }

  _createComplexIons(startX, endX) {
    const sys = new IonSystem();
    sys.requireAllFourPoles = true;
    sys.interferenceZones = [
      { x: startX + 70, radius: 95 },
      { x: endX - 60, radius: 90 },
    ];
    const span = endX - startX;
    // Complex 6-point winding tube
    sys.tubePoints = [
      { x: startX, y: -62 },
      { x: startX + span * 0.2, y: -125 },
      { x: startX + span * 0.4, y: -55 },
      { x: startX + span * 0.6, y: -135 },
      { x: startX + span * 0.8, y: -65 },
      { x: endX, y: -110 },
    ];
    // Increase initial ion drift speed
    for (const ion of sys.ions) {
      ion.vx *= 1.45;
      ion.vy *= 1.45;
    }
    return sys;
  }

  update(dt, engine, vehicle) {
    this.time += dt;
    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }
    if (this.state !== 'playing') {
      if (this.state === 'victory' && (engine.wasKeyPressed('KeyN') || engine.wasKeyPressed('Enter'))) {
        return 'next_level';
      }
      if (engine.wasKeyPressed('Enter') || engine.wasKeyPressed('KeyR')) {
        return 'restart';
      }
      return null;
    }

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
      this.failReason = 'TIME EXPIRED — Channel both complex tubes faster!';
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
    this.laneOffsetY += (targetY - this.laneOffsetY) * Math.min(9 * dt, 1);

    // Update ions with faster tick for increased ion speed
    for (let i = 0; i < this.lanes.length; i++) {
      this.lanes[i].ions.update(dt * 1.25, vehicle, i === this.activeLane);
    }

    const northDone = this.lanes[0].ions.deliveredCount >= this.targetPerLane;
    const southDone = this.lanes[1].ions.deliveredCount >= this.targetPerLane;
    if (northDone && southDone) {
      if (this.stage === 1) {
        // Advance to Stage 2: Core Surge
        this.stage = 2;
        this.stageBannerTimer = 2.5;
        this.timeRemaining = Math.min(this.totalTime, this.timeRemaining + 20.0);
        this.lanes[0].ions.deliveredCount = 0;
        this.lanes[1].ions.deliveredCount = 0;
        for (const b of this.barriers) b.vy *= 1.35;
        soundFX.playIonFocus();
      } else {
        this.state = 'victory';
        return null;
      }
    }

    if (vehicle.isCritical) {
      this.state = 'failed';
      this.failReason = 'PRESSURE LIMIT EXCEEDED — Stabilize alignment and release boost!';
      return null;
    }
    if (vehicle.isRedline) {
      this.overpressureTimer += dt;
      if (this.overpressureTimer >= this.maxOverpressureTime) {
        this.state = 'failed';
        this.failReason = 'PRESSURE OVERLOAD — Release W / ↑ boost before redlining!';
        return null;
      }
    } else {
      this.overpressureTimer = Math.max(0, this.overpressureTimer - dt * 1.5);
    }

    // Update faster moving & calving icebergs
    for (const lane of this.lanes) {
      for (let i = lane.obstacles.length - 1; i >= 0; i--) {
        const obs = lane.obstacles[i];
        obs.x += obs.vx * dt;

        if (obs.isChunk) {
          obs.life -= dt;
          if (obs.life <= 0) {
            lane.obstacles.splice(i, 1);
            continue;
          }
        } else {
          if (obs.x > obs.baseX + obs.range || obs.x < obs.baseX - obs.range) {
            obs.vx = -obs.vx;
            obs.x = Math.max(obs.baseX - obs.range, Math.min(obs.baseX + obs.range, obs.x));
          }

          obs.calveTimer -= dt;
          if (obs.calveTimer <= 0) {
            obs.calveTimer = 4.8 + Math.random() * 2.5;
            const dir = obs.vx >= 0 ? 1 : -1;
            lane.obstacles.push({
              x: obs.x + dir * 24,
              width: 26,
              height: 20,
              vx: dir * 68,
              life: 3.5,
              isChunk: true,
            });
          }
        }
      }
    }

    // Update moving ice barriers
    for (const b of this.barriers) {
      b.yOffset += b.vy * dt;
      if (b.yOffset > 36 || b.yOffset < -36) {
        b.vy = -b.vy;
        b.yOffset = Math.max(-36, Math.min(36, b.yOffset));
      }
      if (Math.abs(this.laneOffsetY - b.yOffset) < 22 && Math.abs(vehicle.x - b.x) < 46) {
        if (vehicle.hitFlashTimer <= 0) {
          const knock = vehicle.x < b.x ? -180 : 180;
          vehicle.applyImpact(knock, 0.35);
        }
      }
    }

    // Narrower channel 2D collision check with stability impact
    for (const lane of this.lanes) {
      if (Math.abs(this.laneOffsetY - lane.yOffset) < 18) {
        for (const obs of lane.obstacles) {
          const hitDistX = obs.width * 0.42 + 44;
          if (Math.abs(vehicle.x - obs.x) < hitDistX) {
            if (vehicle.hitFlashTimer <= 0) {
              const knock = vehicle.x < obs.x ? -160 : 160;
              vehicle.applyImpact(knock, 0.34);
            }
          }
        }
      }
    }

    if (vehicle.stability <= 0) {
      this.state = 'failed';
      this.failReason = 'STABILITY LOST — Too many collisions with ice barriers & obstacles!';
      return null;
    }

    return null;
  }

  render(ctx, width, height, baseY, cameraX, vehicle) {
    const offsetX = width * 0.5 - cameraX;

    // Narrower channel walls & center divider
    ctx.save();
    ctx.strokeStyle = 'rgba(160, 225, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, baseY - 56);
    ctx.lineTo(width, baseY - 56);
    ctx.moveTo(0, baseY + 56);
    ctx.lineTo(width, baseY + 56);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(180, 230, 250, 0.35)';
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(width, baseY);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < this.lanes.length; i++) {
      const lane = this.lanes[i];
      const laneY = baseY + lane.yOffset;
      this._renderObstacles(ctx, offsetX, laneY, lane.obstacles, vehicle, i === this.activeLane);
      lane.ions.render(ctx, width, laneY, cameraX, vehicle, false);
    }

    // Render moving ice barriers
    ctx.save();
    for (const b of this.barriers) {
      const sx = offsetX + b.x;
      const sy = baseY + b.yOffset;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
    }
    ctx.restore();

    // Red hit-flash overlay on impact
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
      ctx.fillStyle = '#e879f9';
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        'INTERFERENCE ZONE — ALL 4 POLES & PRECISE ALIGNMENT REQUIRED!',
        width / 2,
        104
      );
      ctx.restore();
    }

    if (this.overpressureTimer > 0.05 && this.state === 'playing') {
      this._renderOverpressureWarning(ctx, width);
    }

    if (this.timeRemaining < 10 && this.state === 'playing') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
      ctx.save();
      ctx.fillStyle = `rgba(255, 107, 107, ${(0.6 + pulse * 0.4).toFixed(2)})`;
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOW TIME — PRESSURE RISING!', width / 2, 122);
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

      const dist = Math.abs(vehicle.x - obs.x);
      if (isActiveLane && dist < 170) {
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 12));
        ctx.strokeStyle = `rgba(255, 107, 107, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, laneY - h * 0.3, hw + 9, 0, Math.PI * 2);
        ctx.stroke();
      }

      const isAboutToCalve = !obs.isChunk && obs.calveTimer < 1.2;
      ctx.fillStyle = obs.isChunk ? '#9ad7f5' : '#b4e1f5';
      ctx.beginPath();
      ctx.moveTo(sx - hw, laneY + 5);
      ctx.lineTo(sx - hw * 0.4, laneY - h * 0.7);
      ctx.lineTo(sx + hw * 0.1, laneY - h);
      ctx.lineTo(sx + hw, laneY + 5);
      ctx.closePath();
      ctx.fill();

      if (isAboutToCalve) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, laneY - h * 0.85);
        ctx.lineTo(sx - 4, laneY - h * 0.4);
        ctx.lineTo(sx + 4, laneY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _renderHUD(ctx, width) {
    const nCount = Math.min(this.lanes[0].ions.deliveredCount, this.targetPerLane);
    const sCount = Math.min(this.lanes[1].ions.deliveredCount, this.targetPerLane);

    ctx.save();
    const boxW = Math.min(540, width - 40);
    const boxX = (width - boxW) / 2;
    ctx.fillStyle = 'rgba(7, 19, 31, 0.78)';
    ctx.fillRect(boxX, 14, boxW, 56);
    ctx.strokeStyle = 'rgba(130, 220, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, 14, boxW, 56);

    ctx.fillStyle = this.timeRemaining < 10 ? '#ff6b6b' : '#4ef5c8';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `LEVEL 3 (STAGE ${this.stage}/2)  |  TIME: ${Math.ceil(this.timeRemaining)}s  (S / ↓ / Tab)`,
      width / 2,
      28
    );

    const barW = 140;
    this._renderTargetBar(ctx, width / 2 - barW - 20, 50, barW, 'NORTH', nCount, this.targetPerLane, this.activeLane === 0);
    this._renderTargetBar(ctx, width / 2 + 20, 50, barW, 'SOUTH', sCount, this.targetPerLane, this.activeLane === 1);
    ctx.restore();
  }

  _renderTargetBar(ctx, x, y, w, label, count, target, isActive) {
    const ratio = Math.min(1, count / target);
    const done = count >= target;

    ctx.textAlign = 'left';
    ctx.fillStyle = done ? '#4ef5c8' : isActive ? '#ffffff' : 'rgba(215, 243, 255, 0.7)';
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${label}: ${count}/${target}${done ? ' ✓' : ''}`, x, y - 5);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = done ? '#4ef5c8' : '#5ef2ff';
    ctx.fillRect(x, y, w * ratio, 6);
  }

  _renderOverpressureWarning(ctx, width) {
    const ratio = Math.min(1, this.overpressureTimer / this.maxOverpressureTime);
    ctx.save();
    ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARNING: HIGH PRESSURE!', width / 2, 78);

    const barW = 180;
    const barX = (width - barW) / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, 84, barW, 6);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(barX, 84, barW * ratio, 6);
    ctx.restore();
  }

  _renderEndOverlay(ctx, width, height) {
    const isWin = this.state === 'victory';
    ctx.save();
    ctx.fillStyle = 'rgba(4, 12, 20, 0.72)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = isWin ? '#4ef5c8' : '#ff6b6b';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(isWin ? 'GAUNTLET COMPLETE!' : 'MISSION FAILED', width / 2, height / 2 - 22);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Multistage mission cleared! LEVEL 4 UNLOCKED!' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(215, 243, 255, 0.8)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Press N or Enter for Level 4  •  Press R to Restart' : 'Press R or Enter for Instant Restart',
      width / 2,
      height / 2 + 44
    );
    ctx.restore();
  }
}
