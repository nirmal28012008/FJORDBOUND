import { IonSystem } from './ions.js';
import { soundFX } from './audio.js';

/**
 * Level 4: Apex Fjord
 * Features dangerous narrow passages, complex ice formations,
 * stronger environmental disturbances (wind gusts + interference),
 * and high-contrast readable obstacles.
 */
export class Level4Apex {
  constructor() {
    this.targetPerLane = 4; // per stage (2 stages = 8 total per channel)
    this.totalTime = 45.0;
    this.reset();
  }

  reset() {
    this.stage = 1; // 1 = Apex Approach, 2 = Cryo-Magnetic Maelstrom
    this.state = 'playing';
    this.failReason = '';
    this.overpressureTimer = 0;
    this.maxOverpressureTime = 1.4;
    this.timeRemaining = this.totalTime;
    this._warningCooldown = 0;

    this.activeLane = 0;
    this.laneOffsetY = -24; // dangerous narrow passage spacing
    this.time = 0;
    this.windForce = 0;
    this.focusDecayTimer = 0;
    this._lastTotalDelivered = 0;

    this.barriers = [
      { x: 10, yOffset: -24, vy: 42, width: 20, height: 38 },
      { x: 240, yOffset: 24, vy: -42, width: 20, height: 38 },
    ];

    this.lanes = [
      {
        name: 'APEX NORTH',
        yOffset: -24,
        ions: this._createApexIons(-140, 220),
        obstacles: [
          { x: -240, baseX: -240, width: 44, height: 32, vx: 46, range: 95, calveTimer: 2.8, pattern: 'patrol', isChunk: false },
          { x: 20, baseX: 20, width: 42, height: 30, vx: -38, range: 85, calveTimer: 4.5, pattern: 'sine', isChunk: false },
          { x: 210, baseX: 210, width: 48, height: 36, vx: -48, range: 105, calveTimer: 3.6, pattern: 'surge', isChunk: false },
        ],
      },
      {
        name: 'APEX SOUTH',
        yOffset: 24,
        ions: this._createApexIons(-80, 280),
        obstacles: [
          { x: -130, baseX: -130, width: 46, height: 34, vx: -44, range: 95, calveTimer: 3.2, pattern: 'sine', isChunk: false },
          { x: 110, baseX: 110, width: 44, height: 32, vx: 40, range: 90, calveTimer: 5.0, pattern: 'surge', isChunk: false },
          { x: 330, baseX: 330, width: 50, height: 38, vx: 46, range: 105, calveTimer: 4.0, pattern: 'patrol', isChunk: false },
        ],
      },
    ];
  }

  _createApexIons(startX, endX) {
    const sys = new IonSystem();
    sys.requireAllFourPoles = true;
    sys.interferenceZones = [
      { x: startX + 60, radius: 110 },
      { x: endX - 50, radius: 105 },
    ];
    const span = endX - startX;
    sys.tubePoints = [
      { x: startX, y: -62 },
      { x: startX + span * 0.2, y: -130 },
      { x: startX + span * 0.4, y: -52 },
      { x: startX + span * 0.6, y: -138 },
      { x: startX + span * 0.8, y: -60 },
      { x: endX, y: -112 },
    ];
    for (const ion of sys.ions) {
      ion.vx *= 1.6;
      ion.vy *= 1.6;
    }
    return sys;
  }

  update(dt, engine, vehicle) {
    this.time += dt;
    if (this.state !== 'playing') {
      if (this.state === 'victory' && (engine.wasKeyPressed('KeyN') || engine.wasKeyPressed('Enter'))) {
        return 'next_level';
      }
      if (engine.wasKeyPressed('Enter') || engine.wasKeyPressed('KeyR')) {
        return 'restart';
      }
      return null;
    }

    // Stronger environmental disturbance: arctic wind gusts + unstable magnetic field drift
    this.windForce = Math.sin(this.time * 0.9) * 38;
    vehicle.vx += this.windForce * dt;
    vehicle.targetFieldAngle = Math.max(
      -Math.PI / 4,
      Math.min(Math.PI / 4, vehicle.targetFieldAngle + Math.sin(this.time * 3.1) * 0.16 * dt)
    );

    // Track continuous ion focusing
    const totalDelivered = this.lanes[0].ions.deliveredCount + this.lanes[1].ions.deliveredCount;
    if (totalDelivered > this._lastTotalDelivered) {
      this._lastTotalDelivered = totalDelivered;
      this.focusDecayTimer = 0;
    } else {
      this.focusDecayTimer += dt;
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
      this.failReason = 'TIME EXPIRED — Apex Fjord requires faster focusing!';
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
    this.laneOffsetY += (targetY - this.laneOffsetY) * Math.min(10 * dt, 1);

    for (let i = 0; i < this.lanes.length; i++) {
      this.lanes[i].ions.update(dt * 1.35, vehicle, i === this.activeLane);
    }

    if (
      this.lanes[0].ions.deliveredCount >= this.targetPerLane &&
      this.lanes[1].ions.deliveredCount >= this.targetPerLane
    ) {
      if (this.stage === 1) {
        this.stage = 2;
        this.timeRemaining = Math.min(this.totalTime, this.timeRemaining + 22.0);
        this.lanes[0].ions.deliveredCount = 0;
        this.lanes[1].ions.deliveredCount = 0;
        for (const b of this.barriers) b.vy *= 1.3;
        soundFX.playIonFocus();
      } else {
        this.state = 'victory';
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
      if (b.yOffset > 32 || b.yOffset < -32) {
        b.vy = -b.vy;
        b.yOffset = Math.max(-32, Math.min(32, b.yOffset));
      }
      if (Math.abs(this.laneOffsetY - b.yOffset) < 20 && Math.abs(vehicle.x - b.x) < 46) {
        if (vehicle.hitFlashTimer <= 0) {
          vehicle.applyImpact(vehicle.x < b.x ? -190 : 190, 0.36);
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
          // Varied movement patterns: patrol, sine, surge
          if (obs.pattern === 'sine') {
            obs.x = obs.baseX + Math.sin(this.time * 1.4 + obs.baseX) * obs.range;
          } else if (obs.pattern === 'surge') {
            const burst = 0.6 + 0.8 * Math.abs(Math.sin(this.time * 2.2));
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
            obs.calveTimer = 4.0 + Math.random() * 2.0;
            const dir = obs.vx >= 0 ? 1 : -1;
            lane.obstacles.push({
              x: obs.x + dir * 24,
              width: 24,
              height: 18,
              vx: dir * 75,
              life: 3.2,
              isChunk: true,
            });
          }
        }
      }

      if (Math.abs(this.laneOffsetY - lane.yOffset) < 16) {
        for (const obs of lane.obstacles) {
          if (Math.abs(vehicle.x - obs.x) < obs.width * 0.42 + 44 && vehicle.hitFlashTimer <= 0) {
            vehicle.applyImpact(vehicle.x < obs.x ? -170 : 170, 0.35);
          }
        }
      }
    }

    if (vehicle.stability <= 0) {
      this.state = 'failed';
      this.failReason = 'STABILITY LOST — Hull fractured in Apex Fjord!';
      return null;
    }

    return null;
  }

  render(ctx, width, height, baseY, cameraX, vehicle) {
    const offsetX = width * 0.5 - cameraX;

    // Complex ice formations bordering the dangerous narrow passages
    ctx.save();
    ctx.fillStyle = 'rgba(130, 200, 235, 0.25)';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    for (const edgeY of [baseY - 48, baseY + 48]) {
      ctx.beginPath();
      ctx.moveTo(0, edgeY);
      for (let x = 0; x <= width; x += 60) {
        const jag = Math.sin((x - offsetX) * 0.03) * 8;
        ctx.lineTo(x, edgeY + jag);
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

    // Readable moving ice barriers
    ctx.save();
    for (const b of this.barriers) {
      const sx = offsetX + b.x;
      const sy = baseY + b.yOffset;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - b.width / 2, sy - b.height / 2, b.width, b.height);
    }
    ctx.restore();

    if (vehicle.hitFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(248, 113, 113, ${(vehicle.hitFlashTimer * 1.2).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    this._renderHUD(ctx, width);

    if (this.overpressureTimer > 0.05 && this.state === 'playing') {
      const ratio = Math.min(1, this.overpressureTimer / this.maxOverpressureTime);
      ctx.save();
      ctx.fillStyle = 'rgba(248, 113, 113, 0.95)';
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CRITICAL REDLINE — RELEASE BOOST!', width / 2, 82);
      const barW = 180;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect((width - barW) / 2, 88, barW, 6);
      ctx.fillStyle = '#f87171';
      ctx.fillRect((width - barW) / 2, 88, barW * ratio, 6);
      ctx.restore();
    }

    if (this.focusDecayTimer > 6.0 && this.state === 'playing') {
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CONTINUOUS FOCUSING REQUIRED — PRESSURE SURGING!', width / 2, 108);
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

      const isAboutToCalve = !obs.isChunk && obs.calveTimer < 1.2;
      ctx.fillStyle = obs.isChunk ? '#9ad7f5' : '#cceeff';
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
    const windDir = this.windForce >= 0 ? '→' : '←';

    ctx.save();
    const boxW = Math.min(540, width - 40);
    const boxX = (width - boxW) / 2;
    ctx.fillStyle = 'rgba(7, 19, 31, 0.8)';
    ctx.fillRect(boxX, 14, boxW, 56);
    ctx.strokeStyle = 'rgba(130, 220, 255, 0.4)';
    ctx.strokeRect(boxX, 14, boxW, 56);

    ctx.fillStyle = this.timeRemaining < 10 ? '#ff6b6b' : '#4ef5c8';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `LEVEL 4 (STAGE ${this.stage}/2)  |  TIME: ${Math.ceil(this.timeRemaining)}s  |  WIND: ${windDir}`,
      width / 2,
      28
    );

    ctx.fillStyle = '#e6f2f8';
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
    ctx.fillStyle = 'rgba(4, 12, 20, 0.75)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = isWin ? '#4ef5c8' : '#ff6b6b';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(isWin ? 'APEX FJORD CONQUERED!' : 'MISSION FAILED', width / 2, height / 2 - 22);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Apex Fjord conquered! LEVEL 5 UNLOCKED!' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(215, 243, 255, 0.8)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Press N or Enter for Level 5  •  Press R to Restart' : 'Press R or Enter for Instant Restart',
      width / 2,
      height / 2 + 44
    );
    ctx.restore();
  }
}
