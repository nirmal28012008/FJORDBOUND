import { IonSystem } from './ions.js';

/**
 * Level 2: Two Narrow Fjord Lanes
 * Features Upper & Lower fjord lanes with separate winding tubes,
 * independent ion targets, lane-specific obstacles, and lane switching.
 */
export class TwoLaneLevel {
  constructor() {
    this.targetPerLane = 4;
    this.reset();
  }

  reset() {
    this.state = 'playing'; // 'playing' | 'victory' | 'failed'
    this.failReason = '';
    this.overpressureTimer = 0;
    this.maxOverpressureTime = 1.8; // tighter pressure timing
    this.timeRemaining = 45.0; // tighter level countdown timer

    // 0 = Upper Lane, 1 = Lower Lane
    this.activeLane = 0;
    this.laneOffsetY = -36; // smooth visual Y offset
    this.time = 0;

    // Separate IonSystems for each lane with staggered, avoidable moving & calving icebergs
    this.lanes = [
      {
        name: 'UPPER LANE',
        yOffset: -42,
        ions: this._createLaneIons(-120, 140),
        obstacles: [
          { x: -240, baseX: -240, width: 54, height: 40, vx: 28, range: 110, calveTimer: 4.5, isChunk: false },
          { x: 260, baseX: 260, width: 58, height: 44, vx: -32, range: 120, calveTimer: 7.0, isChunk: false },
        ],
      },
      {
        name: 'LOWER LANE',
        yOffset: 42,
        ions: this._createLaneIons(-60, 220),
        obstacles: [
          { x: -90, baseX: -90, width: 56, height: 42, vx: -26, range: 110, calveTimer: 5.5, isChunk: false },
          { x: 410, baseX: 410, width: 60, height: 46, vx: 30, range: 120, calveTimer: 8.5, isChunk: false },
        ],
      },
    ];
  }

  _createLaneIons(startX, endX) {
    const sys = new IonSystem();
    sys.tubePoints = [
      { x: startX, y: -70 },
      { x: startX + 75, y: -115 },
      { x: startX + 160, y: -65 },
      { x: endX, y: -105 },
    ];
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

    // Tighter countdown timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.state = 'failed';
      this.failReason = 'TIME EXPIRED — Focus both lanes faster!';
      return null;
    }

    // Switch between Upper & Lower lanes with Tab or S / ArrowDown
    if (
      engine.wasKeyPressed('Tab') ||
      engine.wasKeyPressed('KeyS') ||
      engine.wasKeyPressed('ArrowDown')
    ) {
      this.activeLane = this.activeLane === 0 ? 1 : 0;
    }

    const targetY = this.lanes[this.activeLane].yOffset;
    this.laneOffsetY += (targetY - this.laneOffsetY) * Math.min(8 * dt, 1);

    // Update both lanes' ion systems independently; only active lane focuses into its tube
    for (let i = 0; i < this.lanes.length; i++) {
      this.lanes[i].ions.update(dt, vehicle, i === this.activeLane);
    }

    // Victory when both lanes reach their independent targets
    const upperDone = this.lanes[0].ions.deliveredCount >= this.targetPerLane;
    const lowerDone = this.lanes[1].ions.deliveredCount >= this.targetPerLane;
    if (upperDone && lowerDone) {
      this.state = 'victory';
      return null;
    }

    // Pressure management: immediate limit exceedance or sustained redline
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

    // Update moving & calving icebergs across both lanes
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
          // Patrol within avoidable range
          if (obs.x > obs.baseX + obs.range || obs.x < obs.baseX - obs.range) {
            obs.vx = -obs.vx;
            obs.x = Math.max(obs.baseX - obs.range, Math.min(obs.baseX + obs.range, obs.x));
          }

          // Calving timer: spawn a smaller drifting ice chunk
          obs.calveTimer -= dt;
          if (obs.calveTimer <= 0) {
            obs.calveTimer = 6.5 + Math.random() * 3.0;
            const dir = obs.vx >= 0 ? 1 : -1;
            lane.obstacles.push({
              x: obs.x + dir * 28,
              width: 28,
              height: 22,
              vx: dir * 55,
              life: 4.0,
              isChunk: true,
            });
          }
        }
      }
    }

    // Accurate 2D lane-obstacle collision using vehicle's current laneOffsetY
    for (const lane of this.lanes) {
      if (Math.abs(this.laneOffsetY - lane.yOffset) < 24) {
        for (const obs of lane.obstacles) {
          const hitDistX = obs.width * 0.42 + 44;
          if (Math.abs(vehicle.x - obs.x) < hitDistX) {
            this.state = 'failed';
            this.failReason = `${lane.name} OBSTACLE — Switch lanes (S / ↓ / Tab) to avoid!`;
            return null;
          }
        }
      }
    }

    return null;
  }

  render(ctx, width, height, baseY, cameraX, vehicle) {
    const offsetX = width * 0.5 - cameraX;

    // Narrow fjord lane divider (ice shelf between upper and lower lanes)
    ctx.save();
    ctx.strokeStyle = 'rgba(180, 230, 250, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(width, baseY);
    ctx.stroke();
    ctx.restore();

    // Render each lane's obstacles and winding tube + ions (without overlapping single counter)
    for (let i = 0; i < this.lanes.length; i++) {
      const lane = this.lanes[i];
      const laneY = baseY + lane.yOffset;
      this._renderObstacles(ctx, offsetX, laneY, lane.obstacles, vehicle, i === this.activeLane);
      lane.ions.render(ctx, width, laneY, cameraX, vehicle, false);
    }

    this._renderHUD(ctx, width);

    if (this.overpressureTimer > 0.05 && this.state === 'playing') {
      this._renderOverpressureWarning(ctx, width);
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

      // Proximity warning ring when approaching in the active lane
      const dist = Math.abs(vehicle.x - obs.x);
      if (isActiveLane && dist < 170) {
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 10));
        ctx.strokeStyle = `rgba(255, 107, 107, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, laneY - h * 0.3, hw + 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Calving warning crack animation (< 1.2s before calving)
      const isAboutToCalve = !obs.isChunk && obs.calveTimer < 1.2;

      ctx.fillStyle = obs.isChunk ? '#9ad7f5' : '#b4e1f5';
      ctx.beginPath();
      ctx.moveTo(sx - hw, laneY + 6);
      ctx.lineTo(sx - hw * 0.4, laneY - h * 0.7);
      ctx.lineTo(sx + hw * 0.1, laneY - h);
      ctx.lineTo(sx + hw, laneY + 6);
      ctx.closePath();
      ctx.fill();

      if (isAboutToCalve) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, laneY - h * 0.85);
        ctx.lineTo(sx - 5, laneY - h * 0.4);
        ctx.lineTo(sx + 4, laneY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _renderHUD(ctx, width) {
    const uCount = Math.min(this.lanes[0].ions.deliveredCount, this.targetPerLane);
    const lCount = Math.min(this.lanes[1].ions.deliveredCount, this.targetPerLane);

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
      `LEVEL 2 — TWO-LANE FJORD  |  TIME: ${Math.ceil(this.timeRemaining)}s  (S / ↓ / Tab)`,
      width / 2,
      28
    );

    // Separate progress indicators for Upper and Lower targets
    const barW = 140;
    const uX = width / 2 - barW - 20;
    const lX = width / 2 + 20;
    const barY = 50;

    this._renderTargetBar(ctx, uX, barY, barW, 'UPPER', uCount, this.targetPerLane, this.activeLane === 0);
    this._renderTargetBar(ctx, lX, barY, barW, 'LOWER', lCount, this.targetPerLane, this.activeLane === 1);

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
    ctx.fillText(isWin ? 'TWO-LANE FJORD COMPLETE!' : 'MISSION FAILED', width / 2, height / 2 - 22);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Both fjord lanes focused! LEVEL 3 UNLOCKED!' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(215, 243, 255, 0.8)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Press N or Enter for Level 3  •  Press R to Restart' : 'Press R or Enter for Instant Restart',
      width / 2,
      height / 2 + 44
    );
    ctx.restore();
  }
}
