/* =====================================================================
   Rival — kinematic AI driver that races along the course centreline
   with a curvature-based racing line, corner speed planning and an
   adaptive pace set by the battle director.
   ===================================================================== */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export class Rival {
  constructor(terrain, course) {
    this.terrain = terrain;
    this.course = course;
    this.samples = terrain.samples;
    const n = this.samples.length;
    this.n = n;
    this.closed = !!course.closed;

    // cumulative arc length
    this.cum = new Float64Array(n + 1);
    this.segLen = new Float64Array(this.closed ? n : n - 1);
    for (let i = 0; i < this.segLen.length; i++) {
      const a = this.samples[i], b = this.samples[(i + 1) % n];
      this.segLen[i] = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
      this.cum[i + 1] = this.cum[i] + this.segLen[i];
    }
    this.L = this.cum[this.segLen.length];

    // tangent yaw per sample + signed curvature
    this.yaw = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = this.samples[i], b = this.samples[(i + 1) % n];
      this.yaw[i] = Math.atan2(b.x - a.x, b.z - a.z);
    }
    this.k = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const prev = this.closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const dyaw = wrapAngle(this.yaw[i] - this.yaw[prev]);
      const ds = (this.segLen[prev] + this.segLen[i]) * 0.5;
      this.k[i] = dyaw / ds;
    }
    // light smoothing so the racing line does not twitch
    const ks = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = this.closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const b = this.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      ks[i] = (this.k[a] + this.k[i] * 2 + this.k[b]) * 0.25;
    }
    this.k = ks;

    this.reset(0, 2.4);
  }

  /* arc-length progress (0..L) of a world point near the course */
  progressAt(x, z) {
    this.terrain.nearest(x, z);
    const ni = this.terrain._ni;
    if (ni < 0) return 0;
    const n = this.n;
    const a = this.samples[ni];
    const bi = (ni + 1) % n;
    const b = this.samples[bi];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1e-6;
    const tt = clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1);
    const p = this.cum[ni] + tt * this.segLen[ni];
    return this.closed ? p % this.L : clamp(p, 0, this.L);
  }

  reset(p0, offset) {
    this.p0 = p0;
    this.travel = 0;
    this.v = 0;
    this.offset = offset === undefined ? 2.4 : offset;
    this.offsetVel = 0;
    this.steerVis = 0;
    this.wheelSpin = 0;
    this.braking = false;
    this.frozen = false;
    this.x = 0; this.y = 0; this.z = 0; this.yawNow = 0; this.pitch = 0; this.roll = 0;
    this.gap = 0;
    this._place();
  }

  /* position / yaw / pitch at arc distance d (world, wrapping if closed) */
  _sample(d) {
    const n = this.n;
    let dd = d;
    if (this.closed) {
      dd = ((d % this.L) + this.L) % this.L;
    } else {
      dd = clamp(d, 0, this.L - 1e-4);
    }
    // binary search segment
    let lo = 0, hi = this.segLen.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.cum[mid] <= dd) lo = mid; else hi = mid - 1;
    }
    const i = lo;
    const t = clamp((dd - this.cum[i]) / this.segLen[i], 0, 1);
    const a = this.samples[i], b = this.samples[(i + 1) % n];
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t;
    const tx = (b.x - a.x) / this.segLen[i], tz = (b.z - a.z) / this.segLen[i];
    return { x, y, z, tx, tz, i: (t > 0.5 ? (i + 1) % n : i) };
  }

  _place() {
    const s = this._sample(this.p0 + this.travel);
    const nx = s.tz, nz = -s.tx;             // left normal (+yaw turn side)
    this.x = s.x + nx * this.offset;
    this.z = s.z + nz * this.offset;
    this.y = this.terrain.heightAt(this.x, this.z);
    const a = this._sample(this.p0 + this.travel - 1.6);
    const b = this._sample(this.p0 + this.travel + 1.6);
    this.pitch = Math.atan2(b.y - a.y, 3.2);
    this.yawNow = Math.atan2(s.tx, s.tz) + clamp(this.offsetVel / Math.max(this.v, 3), -0.35, 0.35);
  }

  /* pace 0..1.1 — drives accel / lateral grip / top speed / racing line width */
  update(dt, pace, lateralBias) {
    if (this.frozen) return;
    pace = clamp(pace, 0, 1.15);
    if (pace <= 0.01) {
      // held on the grid
      this.v = 0; this.braking = false; this.offsetVel = 0;
      this._place();
      return;
    }
    const accelMax = 3.4 + pace * 3.0;
    const latAccel = 4.0 + pace * 4.2;
    const vMax = 18 + pace * 14;                // m/s (≈ 108 km/h at pace 0.86)
    const decelMax = 7.6;

    const arcNow = this.closed ? ((this.p0 + this.travel) % this.L + this.L) % this.L : clamp(this.p0 + this.travel, 0, this.L);
    const look = this.v * 2.1 + 14;             // metres ahead scanned for corners
    let targetV = vMax;

    // sample the road ahead and find the allowed speed now (brake for corners)
    const step = 2.5;
    for (let d = 0; d <= look; d += step) {
      const smp = this._sample(arcNow + d);
      const kAbs = Math.max(Math.abs(this.k[smp.i]), 1e-4);
      const vCorner = Math.min(vMax, Math.sqrt(latAccel / kAbs));
      const allowedNow = Math.sqrt(vCorner * vCorner + 2 * decelMax * Math.max(0, d - 2));
      if (allowedNow < targetV) targetV = allowedNow;
    }

    // longitudinal
    let a = (targetV - this.v) * 1.9;
    a = clamp(a, -decelMax, accelMax);
    this.braking = a < -0.8;
    const prevV = this.v;
    this.v = clamp(this.v + a * dt, 0, vMax + 2);
    if (this.v < 0.02 && pace <= 0.02) this.v = 0;
    this.travel += this.v * dt;

    // racing line: drift toward the inside of the upcoming corner
    const ahead = this._sample(arcNow + 7);
    let tgtOff = clamp(this.k[ahead.i] * 190, -2.4, 2.4);
    if (lateralBias !== undefined) tgtOff = clamp(tgtOff + lateralBias, -2.9, 2.9);
    const prevOff = this.offset;
    this.offset += (tgtOff - this.offset) * Math.min(1, dt * 1.4);
    this.offsetVel = (this.offset - prevOff) / Math.max(dt, 1e-3);

    // visuals
    this.steerVis += (clamp(this.k[this._sample(arcNow).i] * 2.6, -0.5, 0.5) - this.steerVis) * Math.min(1, dt * 8);
    this.wheelSpin += (this.v / 0.32) * dt;
    this._place();
    // simple body roll in corners
    const latG = this.v * this.v * this.k[this._sample(arcNow).i];
    this.roll += (clamp(latG * 0.006, -0.06, 0.06) - this.roll) * Math.min(1, dt * 5);
    this._accel = (this.v - prevV) / Math.max(dt, 1e-3);
  }

  coast(dt) {
    if (this.frozen) return;
    this.v = Math.max(0, this.v - 5.5 * dt);
    this.travel += this.v * dt;
    this.braking = this.v > 0.1;
    this.wheelSpin += (this.v / 0.32) * dt;
    this._place();
  }

  freeze() { this.frozen = true; this.v = 0; this.braking = false; }

  getState() {
    return {
      x: this.x, y: this.y, z: this.z, yaw: this.yawNow, pitch: this.pitch, roll: this.roll,
      steer: this.steerVis, wheelSpin: this.wheelSpin, brake: this.braking ? 1 : 0, v: this.v
    };
  }
}
