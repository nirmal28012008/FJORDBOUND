/**
 * Glacier-Floe Quadrupole Vehicle
 * Features a sculpted glacier-floe chassis, four magnetic poles (N/S quadrupole),
 * animated flux arcs, rotor/thruster sprites, ice-spray particles, and a central pressure gauge.
 */
export class QuadrupoleVehicle {
  constructor(x = 0) {
    this.x = x;
    this.vx = 0;
    this.facing = 1; // 1 = right, -1 = left
    this.time = 0;

    // Pressure gauge state (0.0 to 1.0)
    this.pressure = 0.25;
    this.targetPressure = 0.25;

    // Magnetic flux intensity (0.5 to 1.5)
    this.fluxBoost = 1.0;

    // Ice spray / wake particles
    this.particles = [];
  }

  update(dt, engine) {
    this.time += dt;

    const accel = 480;
    const maxSpeed = 260;
    const drag = 3.0;

    let moveDir = 0;
    if (engine.isKeyDown('ArrowLeft') || engine.isKeyDown('KeyA')) moveDir -= 1;
    if (engine.isKeyDown('ArrowRight') || engine.isKeyDown('KeyD')) moveDir += 1;

    // Optional flux boost with W / ArrowUp
    const boosting = engine.isKeyDown('ArrowUp') || engine.isKeyDown('KeyW');
    this.fluxBoost += ((boosting ? 1.45 : 1.0) - this.fluxBoost) * Math.min(6 * dt, 1);

    if (moveDir !== 0) {
      this.vx += moveDir * accel * this.fluxBoost * dt;
      this.facing = moveDir;
    } else {
      this.vx -= this.vx * Math.min(drag * dt, 1);
    }

    const effectiveMax = maxSpeed * this.fluxBoost;
    this.vx = Math.max(-effectiveMax, Math.min(effectiveMax, this.vx));
    this.x += this.vx * dt;

    // Pressure gauge responds to speed + magnetic boost
    const speedRatio = Math.min(Math.abs(this.vx) / maxSpeed, 1);
    this.targetPressure = 0.2 + speedRatio * 0.55 + (boosting ? 0.22 : 0);
    this.pressure += (this.targetPressure - this.pressure) * Math.min(5 * dt, 1);

    // Emit ice-spray particles when moving
    if (Math.abs(this.vx) > 25 && Math.random() < 0.65) {
      this.particles.push({
        x: this.x - this.facing * 52 + (Math.random() - 0.5) * 14,
        y: 8 + Math.random() * 6,
        vx: -this.vx * 0.35 + (Math.random() - 0.5) * 30,
        vy: -18 - Math.random() * 28,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 1.5 + Math.random() * 2.5,
      });
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 65 * dt; // gravity
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(ctx, screenX, baseY) {
    const bob = Math.sin(this.time * 2.4) * 3.2;
    const tilt = Math.sin(this.time * 1.7) * 0.025 + (this.vx / 260) * 0.045;

    // Render ice-spray particles behind/around hull
    this._renderParticles(ctx, screenX, baseY + bob);

    ctx.save();
    ctx.translate(screenX, baseY + bob);
    ctx.rotate(tilt);

    // 1. Glacier-floe chassis (layered ice + reinforced frame)
    this._renderGlacierHull(ctx);

    // 2. Four magnetic poles (quadrupole array: 2 North, 2 South)
    this._renderQuadrupolePoles(ctx);

    // 3. Animated magnetic flux arcs between poles
    this._renderMagneticFlux(ctx);

    // 4. Vehicle rotor / turbine sprite
    this._renderRotorSprite(ctx);

    // 5. Central pressure gauge
    this._renderPressureGauge(ctx);

    ctx.restore();
  }

  _renderParticles(ctx, screenX, baseY) {
    ctx.save();
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife) * 0.85;
      const px = screenX + (p.x - this.x);
      const py = baseY + p.y;
      ctx.fillStyle = `rgba(210, 242, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderGlacierHull(ctx) {
    ctx.save();
    ctx.scale(this.facing, 1);

    // Submerged ice keel shadow
    ctx.fillStyle = 'rgba(72, 145, 185, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-66, 6);
    ctx.lineTo(-48, 22);
    ctx.lineTo(44, 22);
    ctx.lineTo(68, 6);
    ctx.closePath();
    ctx.fill();

    // Main sculpted glacier-floe body
    const iceGrad = ctx.createLinearGradient(0, -18, 0, 14);
    iceGrad.addColorStop(0, '#e5f7ff');
    iceGrad.addColorStop(0.55, '#a8dbf0');
    iceGrad.addColorStop(1, '#5fa3c7');

    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.moveTo(-72, 4);
    ctx.lineTo(-58, -14);
    ctx.lineTo(-24, -18);
    ctx.lineTo(30, -18);
    ctx.lineTo(64, -10);
    ctx.lineTo(74, 4);
    ctx.lineTo(54, 12);
    ctx.lineTo(-54, 12);
    ctx.closePath();
    ctx.fill();

    // Crystalline ice facets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-58, -14);
    ctx.lineTo(-24, -18);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-45, -2);
    ctx.closePath();
    ctx.fill();

    // Reinforced brass/steel deck rail
    ctx.strokeStyle = '#3b4d5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-52, -12);
    ctx.lineTo(52, -12);
    ctx.stroke();

    ctx.restore();
  }

  _renderQuadrupolePoles(ctx) {
    // Four poles arranged around the central gauge:
    // Front-Upper (N), Rear-Upper (S), Front-Lower (S), Rear-Lower (N)
    const poles = [
      { x: -42, y: -26, polarity: 'N', color: '#ff5a5f', glow: 'rgba(255, 90, 95, 0.55)' },
      { x: 42, y: -26, polarity: 'S', color: '#4ea8ff', glow: 'rgba(78, 168, 255, 0.55)' },
      { x: -46, y: 2, polarity: 'S', color: '#4ea8ff', glow: 'rgba(78, 168, 255, 0.45)' },
      { x: 46, y: 2, polarity: 'N', color: '#ff5a5f', glow: 'rgba(255, 90, 95, 0.45)' },
    ];

    const pulse = 0.75 + 0.25 * Math.sin(this.time * 5 * this.fluxBoost);

    for (const pole of poles) {
      ctx.save();
      ctx.translate(pole.x, pole.y);

      // Magnetic aura
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 18 * pulse * this.fluxBoost);
      aura.addColorStop(0, pole.glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * pulse * this.fluxBoost, 0, Math.PI * 2);
      ctx.fill();

      // Copper coil base
      ctx.fillStyle = '#b87333';
      ctx.fillRect(-6, -4, 12, 8);

      // Pole cap
      ctx.fillStyle = pole.color;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e6f2f8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Polarity label
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pole.polarity, 0, 0.5);

      ctx.restore();
    }
  }

  _renderMagneticFlux(ctx) {
    ctx.save();
    const alpha = 0.28 + 0.2 * Math.sin(this.time * 6 * this.fluxBoost);
    ctx.strokeStyle = `rgba(120, 235, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -this.time * 28 * this.fluxBoost;

    // Top arc between upper poles
    ctx.beginPath();
    ctx.moveTo(-42, -26);
    ctx.quadraticCurveTo(0, -44 - Math.sin(this.time * 4) * 4, 42, -26);
    ctx.stroke();

    // Side arcs
    ctx.beginPath();
    ctx.moveTo(-42, -26);
    ctx.quadraticCurveTo(-56, -12, -46, 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(42, -26);
    ctx.quadraticCurveTo(56, -12, 46, 2);
    ctx.stroke();

    ctx.restore();
  }

  _renderRotorSprite(ctx) {
    // Animated propulsion turbine at the rear
    const rx = -this.facing * 62;
    const ry = -6;
    const spin = this.time * (8 + Math.abs(this.vx) * 0.08);

    ctx.save();
    ctx.translate(rx, ry);

    // Housing
    ctx.fillStyle = '#243442';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

    // Rotating blades
    ctx.rotate(spin);
    ctx.strokeStyle = '#9fd8f0';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -8);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderPressureGauge(ctx) {
    const gx = 0;
    const gy = -20;
    const radius = 15;

    ctx.save();
    ctx.translate(gx, gy);

    // Outer brass bezel
    ctx.fillStyle = '#c89b3c';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Gauge face
    ctx.fillStyle = '#0c1a26';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Pressure arc zones (green -> amber -> red)
    const startAngle = Math.PI * 0.75;
    const endAngle = Math.PI * 2.25;
    const totalSpan = endAngle - startAngle;

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38d399';
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, startAngle, startAngle + totalSpan * 0.55);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, startAngle + totalSpan * 0.55, startAngle + totalSpan * 0.82);
    ctx.stroke();

    ctx.strokeStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, startAngle + totalSpan * 0.82, endAngle);
    ctx.stroke();

    // Needle
    const needleAngle = startAngle + this.pressure * totalSpan;
    ctx.save();
    ctx.rotate(needleAngle);
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(radius - 4, 0);
    ctx.stroke();
    ctx.restore();

    // Center cap
    ctx.fillStyle = '#e6f2f8';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
