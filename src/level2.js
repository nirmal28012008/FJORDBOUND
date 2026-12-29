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
    this.maxOverpressureTime = 2.5;

    // 0 = Upper Lane, 1 = Lower Lane
    this.activeLane = 0;
    this.laneOffsetY = -36; // smooth visual Y offset

    // Separate IonSystems for each lane
    this.lanes = [
      {
        name: 'UPPER LANE',
        yOffset: -42,
        ions: this._createLaneIons(-120, 140),
        obstacles: [
          { x: -200, width: 52, height: 38 },
          { x: 320, width: 56, height: 42 },
        ],
      },
      {
        name: 'LOWER LANE',
        yOffset: 42,
        ions: this._createLaneIons(-60, 220),
        obstacles: [
          { x: -120, width: 54, height: 40 },
          { x: 420, width: 58, height: 44 },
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
    if (this.state !== 'playing') {
      if (engine.wasKeyPressed('Enter') || engine.wasKeyPressed('KeyR')) {
        return 'restart';
      }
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
      this._renderObstacles(ctx, offsetX, laneY, lane.obstacles);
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

  _renderObstacles(ctx, offsetX, laneY, obstacles) {
    ctx.save();
    for (const obs of obstacles) {
      const sx = offsetX + obs.x;
      const hw = obs.width * 0.5;
      const h = obs.height;

      ctx.fillStyle = '#b4e1f5';
      ctx.beginPath();
      ctx.moveTo(sx - hw, laneY + 6);
      ctx.lineTo(sx - hw * 0.4, laneY - h * 0.7);
      ctx.lineTo(sx + hw * 0.1, laneY - h);
      ctx.lineTo(sx + hw, laneY + 6);
      ctx.closePath();
      ctx.fill();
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

    ctx.fillStyle = '#4ef5c8';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL 2 — TWO-LANE FJORD (S / ↓ / Tab to switch lanes)', width / 2, 28);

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
      isWin ? 'Both fjord lanes focused!' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(215, 243, 255, 0.8)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('Press R or Enter for Instant Restart', width / 2, height / 2 + 44);
    ctx.restore();
  }
}
