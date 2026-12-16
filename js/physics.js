/* =====================================================================
   Vehicle physics — manual gearbox + half-clutch (bite point) model
   Everything runs at a fixed 2 kHz internal step for clutch stability.
   ===================================================================== */

export const GEAR_NAMES = { '-1': 'R', '0': 'N', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6' };
export const GEAR_RATIOS = { '-1': -3.42, '0': 0, '1': 3.62, '2': 2.12, '3': 1.47, '4': 1.12, '5': 0.91, '6': 0.76 };

export const P = {
  mass: 1265,
  Iz: 1880,
  a: 1.20,           // CG -> front axle
  b: 1.34,           // CG -> rear axle
  wheelR: 0.32,
  finalDrive: 3.90,
  eff: 0.93,
  Cf: 92000,
  Cr: 104000,
  mu: 1.03,
  engineInertia: 0.24,
  wheelInertia: 11.0,
  tireStiffRear: 17000,
  idleRpm: 860,
  maxRpm: 7600,
  redline: 6550,
  stallRpm: 420,
  clutchCap: 252,
  biteStart: 0.62,   // pedal position where the clutch starts to bite
  biteEnd: 0.30,     // pedal position of full clamp
  brakeForce: 12500,
  dragC: 0.42,
  rollRes: 0.014
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
const TAU = Math.PI * 2;

/* torque curve (Nm) by rpm, linearly interpolated */
const TQ = [
  [400, 70], [700, 105], [1000, 132], [1500, 152], [2000, 163],
  [2600, 172], [3200, 177], [4000, 180], [4700, 178], [5400, 170],
  [6200, 152], [6800, 133], [7200, 118], [7600, 96], [8200, 40]
];
function torqueCurve(rpm) {
  if (rpm <= TQ[0][0]) return TQ[0][1];
  for (let i = 1; i < TQ.length; i++) {
    if (rpm <= TQ[i][0]) {
      const [r0, t0] = TQ[i - 1], [r1, t1] = TQ[i];
      return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
    }
  }
  return 40;
}

export class Vehicle {
  constructor() {
    this.events = [];
    this.reset(0, 0, 0);
  }

  reset(x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw;
    this.vx = 0; this.vy = 0; this.r = 0;
    this.wheelOmega = 0;
    this.rpm = 0;
    this.running = false;
    this.cranking = 0;
    this.gear = 0;
    this.prevGear = 0;
    this.pedal = 1;          // clutch pedal 0 = released(engaged) ... 1 = fully pressed
    this.throttle = 0;
    this.brake = 1;
    this.handbrake = 1;
    this.steer = 0;
    this.steerAngle = 0;
    this.engagement = 0;
    this.slipOmega = 0;
    this.slipPower = 0;
    this.clutchTemp = 28;
    this.glaze = 1;
    this.stalls = 0;
    this.grinds = 0;
    this.kickTimer = 0;
    this.shiftTimer = 0;
    this.pendingShift = null;
    this.shiftScoreSum = 0;
    this.shiftCount = 0;
    this.perfectShifts = 0;
    this.accelLong = 0;
    this.lateral = 0;
    this.bodySlip = 0;
    this.wheelSpin = 0;
    this.slope = 0;
    this.rollAngle = 0;
    this.surface = 'road';
    this.time = 0;
    this.stallCooldown = 0;
    this.distance = 0;
    this.acc = 0;
    this._accum = 0;
  }

  get speed() { return this.vx; }
  get speedKmh() { return Math.abs(this.vx) * 3.6; }

  /* ---------- ignition ---------- */
  ignite() {
    if (this.running || this.cranking > 0) return false;
    this.cranking = 0.62;
    this.events.push({ type: 'starter' });
    return true;
  }

  /* ---------- gearbox ---------- */
  attemptShift(g) {
    g = Number(g);
    if (!(g in GEAR_RATIOS)) return false;
    if (g === this.gear) return true;

    // direction protection while rolling
    if (g === -1 && this.vx > 4) { this._grind(); return false; }
    if (g > 0 && this.vx < -4) { this._grind(); return false; }

    // clutch must be pressed to change gear
    if (g !== 0 && this.pedal < 0.55 && this.running) {
      this._grind();
      return false;
    }
    if (g === 0 && this.pedal < 0.4) { this._grind(); return false; }

    this.pendingShift = {
      from: this.gear,
      drivelineRpm: this.drivelineRpm(),
      time: this.time
    };
    this.prevGear = this.gear;
    this.gear = g;
    this.events.push({ type: 'shift', gear: g });
    return true;
  }

  _grind() {
    this.grinds++;
    this.events.push({ type: 'grind' });
    this.shiftTimer = 0.35;
  }

  drivelineRpm() {
    const ratio = GEAR_RATIOS[this.gear] * P.finalDrive;
    if (!ratio) return 0;
    return Math.abs(this.wheelOmega * ratio) * 60 / TAU;
  }

  /* ---------- main step ---------- */
  step(dt, input, terrain) {
    // terrain is sampled once per frame (subtle slope changes are stable enough)
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let height = 0, pitch = 0, roll = 0, surface = 'road';
    if (terrain) {
      height = terrain.heightAt(this.x, this.z);
      const d = 1.5;
      const hF = terrain.heightAt(this.x + fx * d, this.z + fz * d);
      const hB = terrain.heightAt(this.x - fx * d, this.z - fz * d);
      pitch = Math.atan2(hF - hB, d * 2);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const hR = terrain.heightAt(this.x + rx * 1.1, this.z + rz * 1.1);
      const hL = terrain.heightAt(this.x - rx * 1.1, this.z - rz * 1.1);
      roll = Math.atan2(hR - hL, 2.2);
      surface = terrain.surfaceAt ? terrain.surfaceAt(this.x, this.z) : 'road';
    }
    this.y = height;
    this._tinfo = { height, pitch, roll, surface };

    this._accum += Math.min(dt, 0.06);
    const FIXED = 1 / 2000;
    let steps = 0;
    while (this._accum >= FIXED && steps < 60) {
      this._substep(FIXED, input, terrain);
      this._accum -= FIXED;
      steps++;
    }
    if (steps >= 60) this._accum = 0;
    this._updateDerived(dt);
  }

  _substep(dt, input, terrain) {
    this.time += dt;

    // ---------- inputs ----------
    const thrIn = clamp(input.throttle || 0, 0, 1);
    const brkIn = clamp(input.brake || 0, 0, 1);
    const hbIn = clamp(input.handbrake || 0, 0, 1);
    const pedIn = clamp(input.pedal !== undefined ? input.pedal : 1, 0, 1);

    // pedals have a little inertia so keyboard/analog feel natural
    this.throttle += (thrIn - this.throttle) * Math.min(1, dt * 22);
    this.brake += (brkIn - this.brake) * Math.min(1, dt * 26);
    this.handbrake += (hbIn - this.handbrake) * Math.min(1, dt * 30);
    this.pedal += (pedIn - this.pedal) * Math.min(1, dt * 30);

    // steering with speed-sensitive limit
    const spd = Math.abs(this.vx);
    const maxSteer = 0.62 / (1 + spd * spd * 0.0022);
    const targetAngle = clamp(input.steer || 0, -1, 1) * maxSteer;
    const steerRate = 3.4;
    this.steerAngle += clamp(targetAngle - this.steerAngle, -steerRate * dt, steerRate * dt);

    // ---------- terrain (sampled once per frame) ----------
    const info = this._tinfo || { height: 0, pitch: 0, roll: 0, surface: 'road' };
    const pitch = info.pitch, surface = info.surface;
    this.slope = pitch;
    this.rollAngle = info.roll;
    this.surface = surface;
    const gripMul = surface === 'grass' ? 0.60 : surface === 'kerb' ? 0.92 : 1.0;
    const rollMul = surface === 'grass' ? 4.5 : 1.0;

    // ---------- clutch engagement & capacity ----------
    const e = clamp((P.biteStart - this.pedal) / (P.biteStart - P.biteEnd), 0, 1);
    this.engagement = e * e * (3 - 2 * e);              // smoothstep feel
    const capacity = P.clutchCap * Math.pow(this.engagement, 1.15) * this.glaze;

    // ---------- engine ----------
    let Te = 0;
    const rpm = this.rpm;
    if (this.cranking > 0) {
      this.cranking -= dt;
      Te = clamp(44 - this.rpm * 0.13, 0, 44);        // starter motor torque
      if (this.cranking <= 0) {
        this.running = true;
        this.rpm = Math.max(this.rpm, P.idleRpm + 120);
        this.events.push({ type: 'ignite' });
      }
    } else if (this.running) {
      let thr = this.throttle;
      if (rpm > P.redline + 250) thr *= 0.0;             // rev limiter fuel cut
      Te = thr * torqueCurve(rpm);
      // idle governor (holds ~850 rpm with the throttle shut)
      if (thr < 0.06) {
        Te += 15 + clamp((880 - rpm) * 0.09, -6, 30);
      }
      // engine friction / pumping
      Te -= 6 + rpm * 0.0055;
      if (thr < 0.04) Te -= 4 + rpm * 0.002;
    } else {
      Te = -(3 + rpm * 0.006);
    }

    // ---------- driveline ----------
    const ratio = GEAR_RATIOS[this.gear] * P.finalDrive;
    const engineOmega = this.rpm * TAU / 60;
    let Tclutch = 0;
    let drivelineOmega = 0;

    if (ratio !== 0) {
      drivelineOmega = this.wheelOmega * ratio;
      const slip = engineOmega - drivelineOmega;
      this.slipOmega = slip;
      // smooth-saturating clutch: small slip transmits a little torque, big slip saturates at capacity
      Tclutch = capacity * (slip / (Math.abs(slip) + 0.85));
    } else {
      this.slipOmega = 0;
    }

    // engine speed integration
    const newEngineOmega = engineOmega + dt * (Te - Tclutch - (this.running ? 0 : 0)) / P.engineInertia;
    this.rpm = clamp(newEngineOmega * 60 / TAU, 0, P.maxRpm + 150);

    // ---------- tyre force (rear driven axle) ----------
    const g = 9.81;
    const NrStatic = P.mass * g * P.a / (P.a + P.b);
    const NfStatic = P.mass * g * P.b / (P.a + P.b);
    // longitudinal weight transfer
    const axPrev = this.accelLong;
    const transfer = clamp(P.mass * axPrev * 0.55 / (P.a + P.b), -2600, 2600);
    const Nr = Math.max(1500, NrStatic - transfer);
    const NfLoad = Math.max(1500, NfStatic + transfer);

    const muRear = P.mu * gripMul;
    const muFront = P.mu * gripMul;
    const FxMax = muRear * Nr * 0.98;

    const vAbs = Math.max(Math.abs(this.vx), 1.4);
    const slipRatio = clamp((this.wheelOmega * P.wheelR - this.vx) / vAbs, -2.4, 2.4);
    let Fx = FxMax * Math.tanh((P.tireStiffRear * slipRatio) / FxMax);

    // wheel spin amount for sound/HUD
    const spin = Math.max(0, Math.abs(Fx) / Math.max(1, FxMax) - 0.92) / 0.08;
    this.wheelSpin = clamp(spin, 0, 1);

    // ---------- brakes ----------
    let brakeF = 0;
    if (this.brake > 0.01 && Math.abs(this.vx) > 0.05) {
      brakeF = this.brake * P.brakeForce * gripMul;
      const maxStop = Math.abs(this.vx) * P.mass / dt;
      brakeF = Math.min(brakeF, maxStop) * sign(this.vx);
    }
    let hbF = 0;
    if (this.handbrake > 0.01) {
      this.wheelOmega *= Math.max(0, 1 - this.handbrake * dt * 9);
      if (Math.abs(this.vx) > 0.05) {
        let hbMag = this.handbrake * 6200 * gripMul;
        const maxStop = Math.abs(this.vx) * P.mass / dt;
        hbMag = Math.min(hbMag, maxStop);
        hbF = hbMag * sign(this.vx);
      }
    }

    // ---------- resistance ----------
    const Faero = P.dragC * this.vx * Math.abs(this.vx);
    const Froll = P.rollRes * rollMul * P.mass * g * Math.tanh(this.vx / 0.7);
    const Fslope = -P.mass * g * Math.sin(pitch);

    // ---------- longitudinal ----------
    const ax = (Fx - brakeF - hbF - Faero - Froll + Fslope) / P.mass;
    this.accelLong = ax;
    this.vx += ax * dt;

    // ---------- lateral / yaw (bicycle model) ----------
    const vxAbs = Math.max(Math.abs(this.vx), 1.1);
    const alphaF = Math.atan2(this.vy + P.a * this.r, vxAbs) - this.steerAngle;
    const alphaR = Math.atan2(this.vy - P.b * this.r, vxAbs);

    const hbGrip = 1 - 0.86 * this.handbrake;
    const kickGrip = 1 - 0.55 * clamp(this.kickTimer / 0.45, 0, 1);
    let latCapRear = muRear * Nr * hbGrip * kickGrip;
    // friction circle: longitudinal force eats lateral grip
    latCapRear = Math.min(latCapRear, Math.sqrt(Math.max(400, (muRear * Nr) * (muRear * Nr) - Fx * Fx)) * hbGrip * kickGrip);
    const latCapFront = muFront * NfLoad;

    let Fyf = clamp(-P.Cf * alphaF, -latCapFront, latCapFront);
    let Fyr = clamp(-P.Cr * alphaR, -latCapRear, latCapRear);

    const m = P.mass;
    const vyDot = (Fyf + Fyr) / m - this.vx * this.r;
    const rDot = (P.a * Fyf - P.b * Fyr) / P.Iz;
    this.vy += vyDot * dt;
    this.r += rDot * dt;

    // low-speed stabilisation (no jitter, no phantom yaw at standstill)
    const spdNow = Math.hypot(this.vx, this.vy);
    if (spdNow < 2.2) {
      const k = Math.exp(-dt * (5.5 - spdNow));
      this.vy *= k;
      this.r *= k;
    }
    this.r = clamp(this.r, -3.0, 3.0);
    this.vy = clamp(this.vy, -30, 30);

    // ---------- wheel omega ----------
    const Iw = P.wheelInertia;
    let wheelTorque = Tclutch * ratio * P.eff;
    // tyre reaction + brake drag on the wheel
    let wheelBrake = brakeF * P.wheelR + hbF * P.wheelR * 0.6;
    const wheelDot = (wheelTorque - Fx * P.wheelR - wheelBrake) / Iw;
    this.wheelOmega += wheelDot * dt;
    if (Math.abs(this.vx) < 0.05 && Math.abs(this.gear) > 0 && capacity < 5) this.wheelOmega *= Math.exp(-dt * 8);

    // ---------- clutch heat ----------
    const slip = Math.abs(this.slipOmega);
    this.slipPower = capacity > 0.5 ? slip * Math.abs(Tclutch) : 0;
    this.clutchTemp += this.slipPower * dt * 0.00028;
    this.clutchTemp -= (this.clutchTemp - 26) * dt * 0.020;
    this.clutchTemp = clamp(this.clutchTemp, 20, 520);

    if (this.kickTimer > 0) this.kickTimer -= dt;

    // ---------- stall ----------
    this.stallCooldown = Math.max(0, this.stallCooldown - dt);
    if (this.running && this.rpm < P.stallRpm && Math.abs(this.vx) < 2.5 && this.stallCooldown <= 0) {
      this.running = false;
      this.stalls++;
      this.stallCooldown = 0.5;
      this.events.push({ type: 'stall' });
    }
    if (!this.running && this.cranking <= 0 && this.engagement < 0.06) {
      this.rpm = Math.max(0, this.rpm - 2600 * dt);
    }

    // ---------- position ----------
    const fx2 = Math.sin(this.yaw), fz2 = Math.cos(this.yaw);
    const rx2 = Math.cos(this.yaw), rz2 = -Math.sin(this.yaw);
    const dx = (this.vx * fx2 + this.vy * rx2) * dt;
    const dz = (this.vx * fz2 + this.vy * rz2) * dt;
    this.x += dx;
    this.z += dz;
    this.yaw += this.r * dt;
    this.distance += Math.hypot(dx, dz);

    // clutch kick detection — dumping the clutch at high rpm while moving
    if (this.gear !== 0 && this.rpm > 3600 && capacity > P.clutchCap * 0.35 && Math.abs(this.vx) > 4 &&
      Math.abs(this.slipOmega) > 16 && this.kickTimer <= 0 && this.time - (this._lastKick || -9) > 2.5) {
      this.kickTimer = 0.45;
      this._lastKick = this.time;
      this.events.push({ type: 'kick' });
    }

    // shift quality at clutch re-engagement
    if (this.pendingShift && this.engagement > 0.25) {
      const target = this.drivelineRpm();
      const diff = Math.abs(this.rpm - target);
      let q = diff < 260 ? 1 : diff < 700 ? 0.7 : 0.35;
      this.pendingShift = null;
      if (Math.abs(this.vx) > 0.6) {
        this.shiftCount++;
        this.shiftScoreSum += q;
        if (q >= 1) this.perfectShifts++;
        this.events.push({ type: 'shiftQuality', q, diff });
      }
    }
  }

  _updateDerived(dt) {
    const spd = Math.hypot(this.vx, this.vy);
    this.bodySlip = Math.abs(this.vx) > 1 ? Math.atan2(this.vy, Math.abs(this.vx)) : 0;
    this.lateral = this.vy;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    // average shift score
    this.shiftAccuracy = this.shiftCount ? this.shiftScoreSum / this.shiftCount : null;
  }

  /* RAF/interp helpers for rendering */
  get speedAbs() { return Math.hypot(this.vx, this.vy); }
}

export { clamp, sign };
