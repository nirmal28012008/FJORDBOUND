import { soundFX } from './audio.js';

/**
 * Drifting Ion Particles & Winding Transportation Tube
 * Implements magnetic attraction/repulsion from the vehicle's 4 poles
 * and focuses ions through a winding conduit when poles are aligned.
 */
export class IonSystem {
  constructor() {
    this.time = 0;
    this.deliveredCount = 0;
    this.instability = 0;
    this.requireAllFourPoles = false;
    this.maxAlignDiffOverride = null;
    this.interferenceZones = [];

    // Winding tube geometry in world coordinates relative to origin
    this.tubePoints = [
      { x: 180, y: -90 },
      { x: 260, y: -150 },
      { x: 350, y: -85 },
      { x: 440, y: -155 },
      { x: 540, y: -110 },
    ];

    this.ions = [];
    for (let i = 0; i < 28; i++) {
      this.ions.push(this._spawnIon());
    }
  }

  _spawnIon(nearX = 0) {
    const charge = Math.random() < 0.5 ? 1 : -1; // +1 (N-like) or -1 (S-like)
    return {
      x: nearX + (Math.random() - 0.5) * 700,
      y: -30 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 24,
      vy: (Math.random() - 0.5) * 14,
      charge,
      radius: 4.5,
      inTube: false,
      tubeProgress: 0, // 0..1 along tubePoints
      phase: Math.random() * Math.PI * 2,
    };
  }

  _getTubePoint(t) {
    const pts = this.tubePoints;
    const scaled = Math.max(0, Math.min(1, t)) * (pts.length - 1);
    const idx = Math.min(Math.floor(scaled), pts.length - 2);
    const localT = scaled - idx;
    const p0 = pts[idx];
    const p1 = pts[idx + 1];
    // Smoothstep interpolation for winding feel
    const s = localT * localT * (3 - 2 * localT);
    return {
      x: p0.x + (p1.x - p0.x) * localT,
      y: p0.y + (p1.y - p0.y) * s,
    };
  }

  update(dt, vehicle, canFocus = true) {
    this.time += dt;

    const intake = this.tubePoints[0];
    const activePoles = vehicle.poles.filter((p) => p.active);

    // Check if vehicle's field alignment is aimed toward the tube intake
    const dxToIntake = intake.x - vehicle.x;
    const dyToIntake = intake.y - (-20);
    const angleToIntake = Math.atan2(dxToIntake, -dyToIntake);
    const alignmentDiff = Math.abs(vehicle.fieldAngle - Math.max(-Math.PI / 4, Math.min(Math.PI / 4, angleToIntake * 0.5)));

    const inInterference = this.interferenceZones.some(
      (z) => Math.abs(vehicle.x - z.x) < z.radius
    );
    const minPoles = this.requireAllFourPoles || inInterference ? 4 : 2;
    const maxAlignDiff =
      this.maxAlignDiffOverride !== null
        ? this.maxAlignDiffOverride
        : this.requireAllFourPoles || inInterference
          ? 0.18
          : 0.35;

    this._inInterference = inInterference;
    this._needsPrecision = (activePoles.length < minPoles || alignmentDiff >= maxAlignDiff) && Math.abs(dxToIntake) < 380;

    const isAligned =
      canFocus &&
      activePoles.length >= minPoles &&
      alignmentDiff < maxAlignDiff &&
      Math.abs(dxToIntake) < 380;

    for (let i = 0; i < this.ions.length; i++) {
      const ion = this.ions[i];

      if (ion.inTube) {
        // Focus ions through the winding tube
        const speed = isAligned ? 0.42 : 0.22;
        ion.tubeProgress += speed * dt;
        const pos = this._getTubePoint(ion.tubeProgress);
        ion.x = pos.x;
        ion.y = pos.y;

        if (ion.tubeProgress >= 1) {
          this.deliveredCount += 1;
          soundFX.playIonFocus();
          this.ions[i] = this._spawnIon(vehicle.x);
        }
        continue;
      }

      // Ambient drift
      ion.vx += Math.sin(this.time * 1.3 + ion.phase) * 8 * dt;
      ion.vy += Math.cos(this.time * 1.1 + ion.phase) * 6 * dt;

      // Magnetic interference zone disturbance
      for (const z of this.interferenceZones) {
        const zdx = ion.x - z.x;
        const zdy = ion.y - (-80);
        const zDist = Math.hypot(zdx, zdy);
        if (zDist < z.radius) {
          const swirl = (1 - zDist / z.radius) * 260;
          ion.vx += Math.cos(this.time * 7 + ion.phase) * swirl * dt;
          ion.vy += Math.sin(this.time * 8 + ion.phase) * swirl * dt;
        }
      }

      // Magnetic attraction & repulsion from each active pole
      for (const pole of activePoles) {
        const px = vehicle.x + pole.x;
        const py = pole.y;
        const dx = px - ion.x;
        const dy = py - ion.y;
        const distSq = dx * dx + dy * dy;

        if (distSq > 100 && distSq < 260 * 260) {
          const dist = Math.sqrt(distSq);
          const poleSign = pole.polarity === 'N' ? 1 : -1;
          // Opposite charges attract (+1), same charges repel (-1)
          const forceDir = poleSign * ion.charge === -1 ? 1 : -1;
          const strength = (18000 * vehicle.fluxBoost) / distSq;

          ion.vx += (dx / dist) * forceDir * strength * dt;
          ion.vy += (dy / dist) * forceDir * strength * dt;
        }
      }

      // Focused beam guidance toward tube intake when aligned
      if (isAligned) {
        const tdx = intake.x - ion.x;
        const tdy = intake.y - ion.y;
        const tDist = Math.hypot(tdx, tdy);
        if (tDist < 260) {
          const pull = 220 * vehicle.fluxBoost;
          ion.vx += (tdx / (tDist + 1)) * pull * dt;
          ion.vy += (tdy / (tDist + 1)) * pull * dt;
        }
        if (tDist < 22) {
          ion.inTube = true;
          ion.tubeProgress = 0;
          continue;
        }
      }

      // Damping & max speed
      ion.vx *= Math.max(0, 1 - 1.2 * dt);
      ion.vy *= Math.max(0, 1 - 1.2 * dt);
      const spd = Math.hypot(ion.vx, ion.vy);
      if (spd > 190) {
        ion.vx = (ion.vx / spd) * 190;
        ion.vy = (ion.vy / spd) * 190;
      }

      ion.x += ion.vx * dt;
      ion.y += ion.vy * dt;

      // Respawn if drifted too far from vehicle
      if (Math.abs(ion.x - vehicle.x) > 650 || ion.y > 40 || ion.y < -260) {
        this.ions[i] = this._spawnIon(vehicle.x);
      }
    }

    this._isAligned = isAligned;

    // Compute ion instability (0..1) from high-velocity uncaptured ions near vehicle
    let agitated = 0;
    for (const ion of this.ions) {
      if (!ion.inTube && Math.abs(ion.x - vehicle.x) < 260) {
        const spd = Math.hypot(ion.vx, ion.vy);
        if (spd > 65) agitated += 1;
      }
    }
    const targetInstability = Math.min(1, agitated / 8);
    this.instability += (targetInstability - this.instability) * Math.min(4 * dt, 1);
  }

  render(ctx, width, baseY, cameraX, vehicle, showCounter = true) {
    const offsetX = width * 0.5 - cameraX;

    this._renderInterferenceZones(ctx, offsetX, baseY);
    this._renderWindingTube(ctx, offsetX, baseY);
    if (this._isAligned) {
      this._renderFocusBeam(ctx, offsetX, baseY, vehicle);
    }
    this._renderIons(ctx, offsetX, baseY);
    if (showCounter) {
      this._renderCounter(ctx, width);
    }
  }

  _renderInterferenceZones(ctx, offsetX, baseY) {
    if (!this.interferenceZones.length) return;
    ctx.save();
    for (const z of this.interferenceZones) {
      const sx = offsetX + z.x;
      const sy = baseY - 80;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);

      const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, z.radius);
      grad.addColorStop(0, `rgba(192, 108, 255, ${(0.22 + pulse * 0.12).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(192, 108, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, z.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(216, 150, 255, ${(0.35 + pulse * 0.25).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = this.time * 30;
      ctx.beginPath();
      ctx.arc(sx, sy, z.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderWindingTube(ctx, offsetX, baseY) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPath = () => {
      ctx.beginPath();
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const pt = this._getTubePoint(i / steps);
        const sx = offsetX + pt.x;
        const sy = baseY + pt.y;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    };

    // Outer glass casing
    drawPath();
    ctx.strokeStyle = 'rgba(130, 215, 255, 0.28)';
    ctx.lineWidth = 22;
    ctx.stroke();

    // Inner energy core
    drawPath();
    ctx.strokeStyle = this._isAligned
      ? 'rgba(80, 245, 200, 0.45)'
      : 'rgba(100, 180, 225, 0.22)';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Intake & exit rings
    const intake = this.tubePoints[0];
    const exit = this.tubePoints[this.tubePoints.length - 1];

    ctx.strokeStyle = this._isAligned ? '#4ef5c8' : '#7ec8e3';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(offsetX + intake.x, baseY + intake.y, 13, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(offsetX + exit.x, baseY + exit.y, 13, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _renderFocusBeam(ctx, offsetX, baseY, vehicle) {
    const intake = this.tubePoints[0];
    ctx.save();
    ctx.strokeStyle = 'rgba(78, 245, 200, 0.28)';
    ctx.lineWidth = 10;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = -this.time * 60;
    ctx.beginPath();
    ctx.moveTo(offsetX + vehicle.x, baseY - 20);
    ctx.lineTo(offsetX + intake.x, baseY + intake.y);
    ctx.stroke();
    ctx.restore();
  }

  _renderIons(ctx, offsetX, baseY) {
    ctx.save();
    for (const ion of this.ions) {
      const sx = offsetX + ion.x;
      const sy = baseY + ion.y;
      const isPos = ion.charge > 0;
      const color = isPos ? '#ff7b9c' : '#5ef2ff';
      const glow = isPos ? 'rgba(255, 123, 156, 0.45)' : 'rgba(94, 242, 255, 0.45)';

      const grad = ctx.createRadialGradient(sx, sy, 1, sx, sy, 11);
      grad.addColorStop(0, glow);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, ion.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderCounter(ctx, width) {
    ctx.save();
    ctx.fillStyle = 'rgba(215, 243, 255, 0.9)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`IONS FOCUSED: ${this.deliveredCount}`, width - 20, 18);
    ctx.restore();
  }
}
