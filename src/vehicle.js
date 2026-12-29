import { soundFX } from './audio.js';

/**
 * Glacier-Floe Quadrupole Vehicle
 * Features a sculpted glacier-floe chassis, four controllable magnetic poles (N/S quadrupole),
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

    // Vehicle stability & impact feedback
    this.stability = 1.0;
    this.shakeTimer = 0;
    this.hitFlashTimer = 0;

    // Field alignment angle in radians (-45 deg to +45 deg)
    this.fieldAngle = 0;
    this.targetFieldAngle = 0;

    // Four magnetic poles (quadrupole array)
    this.poles = [
      { id: 1, x: -42, y: -26, polarity: 'N', color: '#ff5a5f', glow: 'rgba(255, 90, 95, 0.55)', active: true, pulse: 0 },
      { id: 2, x: 42, y: -26, polarity: 'S', color: '#4ea8ff', glow: 'rgba(78, 168, 255, 0.55)', active: true, pulse: 0 },
      { id: 3, x: -46, y: 2, polarity: 'S', color: '#4ea8ff', glow: 'rgba(78, 168, 255, 0.45)', active: true, pulse: 0 },
      { id: 4, x: 46, y: 2, polarity: 'N', color: '#ff5a5f', glow: 'rgba(255, 90, 95, 0.45)', active: true, pulse: 0 },
    ];

    this.patternIndex = 0;
    this.hoveredPoleId = null;
    this.magneticInstability = 0;

    // Last screen transform for mouse hit-testing
    this._lastScreenX = 0;
    this._lastBaseY = 0;

    // Floating feedback banner
    this.feedbackText = '';
    this.feedbackTimer = 0;

    // Ice spray / wake particles
    this.particles = [];
  }

  _showFeedback(text) {
    this.feedbackText = text;
    this.feedbackTimer = 1.4;
  }

  _togglePole(index) {
    const pole = this.poles[index];
    if (!pole) return;
    pole.active = !pole.active;
    pole.pulse = 1.0;
    soundFX.playPoleToggle(pole.active);
    this._showFeedback(`Pole ${pole.id} (${pole.polarity}): ${pole.active ? 'ON' : 'OFF'}`);
  }

  applyImpact(knockbackVx, damage = 0.34) {
    this.vx = knockbackVx;
    this.stability = Math.max(0, this.stability - damage);
    this.shakeTimer = 0.35;
    this.hitFlashTimer = 0.25;
    soundFX.playCollision();
    this._showFeedback(`IMPACT! Stability: ${Math.round(this.stability * 100)}%`);
  }

  _cyclePolePattern() {
    const patterns = [
      { name: 'Quadrupole Full (All 4)', mask: [true, true, true, true] },
      { name: 'Diagonal Alpha (1 & 4)', mask: [true, false, false, true] },
      { name: 'Diagonal Beta (2 & 3)', mask: [false, true, true, false] },
      { name: 'Upper Dipole (1 & 2)', mask: [true, true, false, false] },
      { name: 'Lower Dipole (3 & 4)', mask: [false, false, true, true] },
    ];
    this.patternIndex = (this.patternIndex + 1) % patterns.length;
    const p = patterns[this.patternIndex];
    this.poles.forEach((pole, idx) => {
      if (pole.active !== p.mask[idx]) {
        pole.pulse = 1.0;
      }
      pole.active = p.mask[idx];
    });
    this.magneticInstability = Math.min(1, this.magneticInstability + 0.18);
    soundFX.playPoleToggle(true);
    this._showFeedback(`Pattern: ${p.name}`);
  }

  _invertPolarities() {
    for (const pole of this.poles) {
      pole.polarity = pole.polarity === 'N' ? 'S' : 'N';
      pole.color = pole.polarity === 'N' ? '#ff5a5f' : '#4ea8ff';
      pole.glow = pole.polarity === 'N' ? 'rgba(255, 90, 95, 0.55)' : 'rgba(78, 168, 255, 0.55)';
      pole.pulse = 1.0;
    }
    this.magneticInstability = Math.min(1, this.magneticInstability + 0.25);
    soundFX.playPoleToggle(true);
    this._showFeedback('Polarities Inverted (N ↔ S)');
  }

  update(dt, engine, ionInstability = 0, timePressure = 0) {
    this.time += dt;

    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
    // Slowly recover stability when not taking hits
    if (this.shakeTimer <= 0 && this.stability < 1.0) {
      this.stability = Math.min(1.0, this.stability + 0.04 * dt);
    }

    // Pole pulse decay
    for (const pole of this.poles) {
      if (pole.pulse > 0) {
        pole.pulse = Math.max(0, pole.pulse - dt * 2.5);
      }
    }

    // Keyboard: 1-4 toggle individual poles
    if (engine.wasKeyPressed('Digit1')) this._togglePole(0);
    if (engine.wasKeyPressed('Digit2')) this._togglePole(1);
    if (engine.wasKeyPressed('Digit3')) this._togglePole(2);
    if (engine.wasKeyPressed('Digit4')) this._togglePole(3);

    // Keyboard: Q cycles pole activation pattern, X inverts N/S polarities
    if (engine.wasKeyPressed('KeyQ')) {
      this._cyclePolePattern();
    }
    if (engine.wasKeyPressed('KeyX')) {
      this._invertPolarities();
    }

    // Field alignment: E / R keys or mouse wheel
    const maxAngle = Math.PI / 4; // 45 deg
    if (engine.isKeyDown('KeyE')) {
      this.targetFieldAngle = Math.max(-maxAngle, this.targetFieldAngle - 1.4 * dt);
    }
    if (engine.isKeyDown('KeyR')) {
      this.targetFieldAngle = Math.min(maxAngle, this.targetFieldAngle + 1.4 * dt);
    }
    if (engine.wasKeyPressed('KeyF')) {
      this.targetFieldAngle = 0;
      this._showFeedback('Field Alignment: 0°');
    }

    const wheel = engine.consumeWheel();
    if (wheel !== 0) {
      this.targetFieldAngle = Math.max(
        -maxAngle,
        Math.min(maxAngle, this.targetFieldAngle + wheel * 0.08)
      );
      const deg = Math.round((this.targetFieldAngle * 180) / Math.PI);
      this._showFeedback(`Field Alignment: ${deg}°`);
    }

    this.fieldAngle += (this.targetFieldAngle - this.fieldAngle) * Math.min(10 * dt, 1);

    // Mouse hover & click hit-testing against the 4 poles
    const bob = Math.sin(this.time * 2.4) * 3.2;
    const vx = this._lastScreenX;
    const vy = this._lastBaseY + bob;
    this.hoveredPoleId = null;

    for (let i = 0; i < this.poles.length; i++) {
      const pole = this.poles[i];
      const px = vx + pole.x;
      const py = vy + pole.y;
      const dx = engine.mouseX - px;
      const dy = engine.mouseY - py;
      if (dx * dx + dy * dy <= 16 * 16) {
        this.hoveredPoleId = pole.id;
        break;
      }
    }

    const click = engine.consumeClick();
    if (click) {
      for (let i = 0; i < this.poles.length; i++) {
        const pole = this.poles[i];
        const px = vx + pole.x;
        const py = vy + pole.y;
        const dx = click.x - px;
        const dy = click.y - py;
        if (dx * dx + dy * dy <= 18 * 18) {
          this._togglePole(i);
          break;
        }
      }
    }

    // Propulsion
    const activeCount = this.poles.filter((p) => p.active).length;
    const poleFactor = activeCount / 4; // 0 to 1

    const accel = 480 * (0.35 + 0.65 * poleFactor);
    const maxSpeed = 260 * (0.4 + 0.6 * poleFactor);
    const drag = 3.0;

    let moveDir = 0;
    if (engine.isKeyDown('ArrowLeft') || engine.isKeyDown('KeyA')) moveDir -= 1;
    if (engine.isKeyDown('ArrowRight') || engine.isKeyDown('KeyD')) moveDir += 1;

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

    // Decay magnetic instability over time
    this.magneticInstability = Math.max(0, this.magneticInstability - 0.35 * dt);

    // Dynamic pressure based on speed, magnetic alignment, pole imbalance, ion instability, and boost
    const speedRatio = Math.min(Math.abs(this.vx) / 260, 1);
    const alignmentStress = (Math.abs(this.fieldAngle) / (Math.PI / 4)) * 0.22;
    const imbalanceStress = activeCount % 2 !== 0 ? 0.12 : 0;
    const instabilityStress = Math.max(ionInstability, this.magneticInstability) * 0.28;

    this.targetPressure = Math.min(
      1.05,
      0.1 +
        poleFactor * 0.12 +
        speedRatio * 0.34 +
        alignmentStress +
        imbalanceStress +
        instabilityStress +
        timePressure +
        (boosting ? 0.22 : 0)
    );
    this.pressure += (this.targetPressure - this.pressure) * Math.min(5 * dt, 1);
    this.isRedline = this.pressure > 0.85;
    this.isCritical = this.pressure >= 1.0;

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
      p.vy += 65 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(ctx, screenX, baseY) {
    this._lastScreenX = screenX;
    this._lastBaseY = baseY;

    const bob = Math.sin(this.time * 2.4) * 3.2;
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
    const tilt =
      Math.sin(this.time * 1.7) * 0.025 +
      (this.vx / 260) * 0.045 +
      (1 - this.stability) * Math.sin(this.time * 14) * 0.06;

    this._renderParticles(ctx, screenX, baseY + bob);

    ctx.save();
    ctx.translate(screenX + shakeX, baseY + bob + shakeY);
    ctx.rotate(tilt);

    this._renderGlacierHull(ctx);
    this._renderFieldAlignmentIndicator(ctx);
    this._renderQuadrupolePoles(ctx);
    this._renderMagneticFlux(ctx);
    this._renderRotorSprite(ctx);
    this._renderPressureGauge(ctx);
    this._renderFeedbackBanner(ctx);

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

  _renderFieldAlignmentIndicator(ctx) {
    ctx.save();
    ctx.translate(0, -20);
    ctx.rotate(this.fieldAngle);

    // Subtle alignment arc & vector arrow
    ctx.strokeStyle = 'rgba(130, 235, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(0, -34);
    ctx.stroke();

    ctx.fillStyle = 'rgba(130, 235, 255, 0.8)';
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.lineTo(-4, -31);
    ctx.lineTo(4, -31);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Clear alignment degree readout
    const deg = Math.round((this.fieldAngle * 180) / Math.PI);
    ctx.save();
    ctx.fillStyle = Math.abs(deg) <= 10 ? '#4ef5c8' : '#fbbf24';
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ALIGN: ${deg >= 0 ? '+' : ''}${deg}°`, 0, -48);
    ctx.restore();
  }

  _renderQuadrupolePoles(ctx) {
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 5 * this.fluxBoost);

    for (const pole of this.poles) {
      ctx.save();
      ctx.translate(pole.x, pole.y);

      // Expanding toggle pulse ring
      if (pole.pulse > 0) {
        const ringR = 10 + (1 - pole.pulse) * 18;
        ctx.strokeStyle = `rgba(215, 245, 255, ${pole.pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Hover selection ring
      if (this.hoveredPoleId === pole.id) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Magnetic aura (only when active)
      if (pole.active) {
        const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 18 * pulse * this.fluxBoost);
        aura.addColorStop(0, pole.glow);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 18 * pulse * this.fluxBoost, 0, Math.PI * 2);
        ctx.fill();
      }

      // Copper coil base
      ctx.fillStyle = pole.active ? '#b87333' : '#524235';
      ctx.fillRect(-6, -4, 12, 8);

      // Pole cap
      ctx.fillStyle = pole.active ? pole.color : '#2c3a47';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pole.active ? '#e6f2f8' : '#657786';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Polarity label
      ctx.fillStyle = pole.active ? '#ffffff' : '#8fa3b0';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pole.polarity, 0, 0.5);

      ctx.restore();
    }
  }

  _renderMagneticFlux(ctx) {
    const [p1, p2, p3, p4] = this.poles;
    const alignOffset = Math.sin(this.fieldAngle) * 18;

    ctx.save();
    const alpha = 0.3 + 0.22 * Math.sin(this.time * 6 * this.fluxBoost);
    ctx.strokeStyle = `rgba(120, 235, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -this.time * 28 * this.fluxBoost;

    // Top arc (1 <-> 2)
    if (p1.active && p2.active) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(alignOffset, -46 - Math.sin(this.time * 4) * 4, p2.x, p2.y);
      ctx.stroke();
    }

    // Left arc (1 <-> 3)
    if (p1.active && p3.active) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(-58 + alignOffset * 0.4, -12, p3.x, p3.y);
      ctx.stroke();
    }

    // Right arc (2 <-> 4)
    if (p2.active && p4.active) {
      ctx.beginPath();
      ctx.moveTo(p2.x, p2.y);
      ctx.quadraticCurveTo(58 + alignOffset * 0.4, -12, p4.x, p4.y);
      ctx.stroke();
    }

    // Diagonal cross-flux when diagonal pairs are active
    if (p1.active && p4.active && (!p2.active || !p3.active)) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(alignOffset, -12, p4.x, p4.y);
      ctx.stroke();
    }

    if (p2.active && p3.active && (!p1.active || !p4.active)) {
      ctx.beginPath();
      ctx.moveTo(p2.x, p2.y);
      ctx.quadraticCurveTo(alignOffset, -12, p3.x, p3.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderRotorSprite(ctx) {
    const rx = -this.facing * 62;
    const ry = -6;
    const spin = this.time * (8 + Math.abs(this.vx) * 0.08);

    ctx.save();
    ctx.translate(rx, ry);

    ctx.fillStyle = '#243442';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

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

    // Critical redline pulsing glow around bezel
    if (this.pressure > 0.85) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 14);
      ctx.fillStyle = `rgba(248, 113, 113, ${(0.35 + pulse * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = this.pressure > 0.85 ? '#ef4444' : '#c89b3c';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c1a26';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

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

    const clampedPressure = Math.min(1, Math.max(0, this.pressure));
    const jitter = this.pressure > 0.78 ? Math.sin(this.time * 38) * 0.06 : 0;
    const needleAngle = startAngle + clampedPressure * totalSpan + jitter;
    ctx.save();
    ctx.rotate(needleAngle);
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(radius - 4, 0);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#e6f2f8';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderFeedbackBanner(ctx) {
    if (this.feedbackTimer <= 0 || !this.feedbackText) return;
    const alpha = Math.min(1, this.feedbackTimer * 1.5);

    ctx.save();
    ctx.fillStyle = `rgba(215, 243, 255, ${alpha.toFixed(2)})`;
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(this.feedbackText, 0, -64);
    ctx.restore();
  }
}
