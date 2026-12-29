/**
 * Level 1 Tutorial: Basic Ion Focusing, Controlled Iceberg Hazards & Pressure Management
 * Manages objectives, instructions, victory/failure conditions, and instant restart.
 */
export class Level1Tutorial {
  constructor() {
    this.targetIons = 5;
    this.reset();
  }

  reset() {
    this.state = 'playing'; // 'playing' | 'victory' | 'failed'
    this.failReason = '';
    this.overpressureTimer = 0;
    this.maxOverpressureTime = 2.5; // seconds in red zone before overload

    // Controlled iceberg hazards in the fjord
    this.icebergs = [
      { x: -240, width: 58, height: 48 },
      { x: 380, width: 64, height: 54 },
    ];
  }

  update(dt, engine, vehicle, ions) {
    // Instant restart on victory or failure
    if (this.state !== 'playing') {
      if (engine.wasKeyPressed('Enter') || engine.wasKeyPressed('KeyR')) {
        return 'restart';
      }
      return null;
    }

    // 1. Victory condition: focus target number of ions
    if (ions.deliveredCount >= this.targetIons) {
      this.state = 'victory';
      return null;
    }

    // 2. Pressure management: immediate limit exceedance or sustained red-zone (> 0.85)
    if (vehicle.isCritical) {
      this.state = 'failed';
      this.failReason = 'PRESSURE LIMIT EXCEEDED — Stabilize alignment and release boost!';
      return null;
    }
    if (vehicle.isRedline) {
      this.overpressureTimer += dt;
      if (this.overpressureTimer >= this.maxOverpressureTime) {
        this.state = 'failed';
        this.failReason = 'PRESSURE OVERLOAD — Release W / ↑ boost before the gauge redlines!';
        return null;
      }
    } else {
      this.overpressureTimer = Math.max(0, this.overpressureTimer - dt * 1.5);
    }

    // 3. Controlled iceberg hazard collision
    for (const berg of this.icebergs) {
      const hitDist = berg.width * 0.45 + 48;
      if (Math.abs(vehicle.x - berg.x) < hitDist) {
        this.state = 'failed';
        this.failReason = 'ICEBERG COLLISION — Steer clear of glacial hazards!';
        return null;
      }
    }

    return null;
  }

  render(ctx, width, height, vehicleBaseY, cameraX, vehicle, ions) {
    const offsetX = width * 0.5 - cameraX;

    // Render iceberg hazards in the fjord water
    this._renderIcebergs(ctx, offsetX, vehicleBaseY);

    // Render tutorial objective & instruction banner
    this._renderObjectiveHUD(ctx, width, vehicle, ions);

    // Render overpressure warning bar if pressure is high
    if (this.overpressureTimer > 0.05 && this.state === 'playing') {
      this._renderOverpressureWarning(ctx, width);
    }

    // Render Victory / Failure overlay
    if (this.state !== 'playing') {
      this._renderEndOverlay(ctx, width, height);
    }
  }

  _renderIcebergs(ctx, offsetX, baseY) {
    ctx.save();
    for (const berg of this.icebergs) {
      const sx = offsetX + berg.x;
      const hw = berg.width * 0.5;
      const h = berg.height;

      // Submerged keel
      ctx.fillStyle = 'rgba(65, 135, 175, 0.5)';
      ctx.beginPath();
      ctx.moveTo(sx - hw * 0.9, baseY + 6);
      ctx.lineTo(sx - hw * 0.5, baseY + 26);
      ctx.lineTo(sx + hw * 0.5, baseY + 26);
      ctx.lineTo(sx + hw * 0.9, baseY + 6);
      ctx.closePath();
      ctx.fill();

      // Above-water jagged iceberg
      const grad = ctx.createLinearGradient(sx, baseY - h, sx, baseY + 8);
      grad.addColorStop(0, '#f0faff');
      grad.addColorStop(0.6, '#b4e1f5');
      grad.addColorStop(1, '#5d9ec2');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx - hw, baseY + 8);
      ctx.lineTo(sx - hw * 0.55, baseY - h * 0.65);
      ctx.lineTo(sx - hw * 0.1, baseY - h);
      ctx.lineTo(sx + hw * 0.45, baseY - h * 0.72);
      ctx.lineTo(sx + hw, baseY + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderObjectiveHUD(ctx, width, vehicle, ions) {
    let instruction = '';
    if (Math.abs(vehicle.x - 180) > 260) {
      instruction = 'STEP 1: Sail near the winding tube intake (use A / D or ← / →)';
    } else if (!ions._isAligned) {
      instruction = 'STEP 2: Align magnetic field toward the intake (use E / R or Scroll)';
    } else {
      instruction = `STEP 3: Focus ${this.targetIons} ions through the tube (${ions.deliveredCount}/${this.targetIons}) — Watch pressure!`;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(7, 19, 31, 0.72)';
    const boxW = Math.min(540, width - 40);
    const boxX = (width - boxW) / 2;
    ctx.fillRect(boxX, 14, boxW, 44);
    ctx.strokeStyle = 'rgba(130, 220, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, 14, boxW, 44);

    ctx.fillStyle = '#4ef5c8';
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL 1 TUTORIAL — ION FOCUSING', width / 2, 28);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(instruction, width / 2, 46);
    ctx.restore();
  }

  _renderOverpressureWarning(ctx, width) {
    const ratio = Math.min(1, this.overpressureTimer / this.maxOverpressureTime);
    ctx.save();
    ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARNING: HIGH PRESSURE!', width / 2, 76);

    const barW = 180;
    const barX = (width - barW) / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, 82, barW, 6);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(barX, 82, barW * ratio, 6);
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
    ctx.fillText(isWin ? 'LEVEL 1 COMPLETE!' : 'MISSION FAILED', width / 2, height / 2 - 22);

    ctx.fillStyle = '#e6f2f8';
    ctx.font = '500 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'All 5 ions focused through the winding tube.' : this.failReason,
      width / 2,
      height / 2 + 10
    );

    ctx.fillStyle = 'rgba(215, 243, 255, 0.8)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('Press R or Enter for Instant Restart', width / 2, height / 2 + 44);
    ctx.restore();
  }
}
