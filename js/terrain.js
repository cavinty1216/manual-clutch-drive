/* =====================================================================
   Terrain — road-following height field sampler (pure math, no THREE)
   Road ribbon height comes from the course path; the surroundings blend
   into a procedural base terrain, so the road always matches the physics.
   ===================================================================== */

const smoothstep = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

function resample(path, step) {
  const out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0, y0] = path[i];
    const [x1, z1, y1] = path[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, y: y0 + (y1 - y0) * t });
    }
  }
  const last = path[path.length - 1];
  out.push({ x: last[0], z: last[1], y: last[2] });
  // smooth the height profile a touch so crests are not knife edges
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < out.length - 1; i++) {
      out[i].y = out[i].y * 0.5 + (out[i - 1].y + out[i + 1].y) * 0.25;
    }
  }
  return out;
}

export function catmullRom(points, subdiv = 8, closed = false) {
  const pts = points.map((p) => ({ x: p[0], y: p[2], z: p[1] }));
  const out = [];
  const n = pts.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = pts[i % n];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    for (let j = 0; j < subdiv; j++) {
      const t = j / subdiv, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
      });
    }
  }
  if (!closed) {
    const l = pts[n - 1];
    out.push({ x: l.x, y: l.y, z: l.z });
  }
  return out;
}

export class Terrain {
  constructor(course) {
    this.course = course;
    this.closed = !!course.closed;
    const curved = catmullRom(course.path, course.smooth === undefined ? 10 : course.smooth, this.closed);
    this.samples = resample(curved.map((p) => [p.x, p.z, p.y]), course.sampleStep || 2.5);
    this.half = (course.width || 8) / 2;
    this.pads = course.pads || [];
    this.cell = 12;
    this.grid = new Map();
    this.samples.forEach((s, i) => {
      const key = this._key(Math.floor(s.x / this.cell), Math.floor(s.z / this.cell));
      let arr = this.grid.get(key);
      if (!arr) { arr = []; this.grid.set(key, arr); }
      arr.push(i);
    });
    this.baseHeight = makeBase(course);
    // scratch
    this._nx = 0; this._nz = 0; this._nd = 0; this._ny = 0; this._ni = -1;
  }

  _key(ix, iz) { return (ix + 4096) * 8192 + (iz + 4096); }

  /* nearest point on the road centreline — interpolated along the segment */
  nearest(x, z) {
    const c = this.cell;
    const ix = Math.floor(x / c), iz = Math.floor(z / c);
    let best = Infinity, bi = -1;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const arr = this.grid.get(this._key(ix + ox, iz + oz));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const s = this.samples[arr[k]];
          const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
          if (d < best) { best = d; bi = arr[k]; }
        }
      }
    }
    if (bi < 0) {
      // fallback: coarse scan then refine (rare, only far off the map)
      for (let i = 0; i < this.samples.length; i += 6) {
        const s = this.samples[i];
        const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
        if (d < best) { best = d; bi = i; }
      }
      if (bi >= 0) {
        for (let i = Math.max(0, bi - 6); i < Math.min(this.samples.length, bi + 7); i++) {
          const s = this.samples[i];
          const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
          if (d < best) { best = d; bi = i; }
        }
      }
    }
    if (bi < 0) { this._nd = 999; this._ny = 0; this._ni = -1; return; }

    // project onto the two segments touching the nearest sample for a smooth height
    const n = this.samples.length;
    let bd2 = Infinity, by = this.samples[bi].y, bseg = bi;
    for (let k = 0; k < 2; k++) {
      let i = bi - 1 + k;
      let j = i + 1;
      if (this.closed) {
        i = (i + n) % n; j = (j + n) % n;
      } else if (i < 0 || j >= n) continue;
      const a = this.samples[i], b = this.samples[j];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1e-6;
      let t = ((x - a.x) * dx + (z - a.z) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = a.x + dx * t, pz = a.z + dz * t;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < bd2) { bd2 = d2; by = a.y + (b.y - a.y) * t; bseg = i; }
    }
    this._nx = this.samples[bi].x; this._nz = this.samples[bi].z;
    this._ny = by;
    this._nd = Math.sqrt(bd2);
    this._ni = bseg;
  }

  heightAt(x, z) {
    this.nearest(x, z);
    let y = this._ny;
    const d = this._nd;
    if (d > this.half) {
      const base = this.baseHeight(x, z);
      const t = smoothstep((d - this.half - 1.5) / 13);
      y = y * (1 - t) + base * t;
    }
    // flat pads (parking lots, drift apron)
    for (let i = 0; i < this.pads.length; i++) {
      const p = this.pads[i];
      const dx = Math.abs(x - p.x) - p.w / 2;
      const dz = Math.abs(z - p.z) - p.h / 2;
      const inside = Math.max(dx, dz);
      if (inside < 6) {
        const t = 1 - smoothstep(inside / 6);
        y = y * (1 - t) + p.y * t;
      }
    }
    return y;
  }

  surfaceAt(x, z) {
    for (let i = 0; i < this.pads.length; i++) {
      const p = this.pads[i];
      if (Math.abs(x - p.x) < p.w / 2 - 0.6 && Math.abs(z - p.z) < p.h / 2 - 0.6) return 'road';
    }
    this.nearest(x, z);
    if (this._nd < this.half) return 'road';
    if (this._nd < this.half + 1.6) return 'kerb';
    return 'grass';
  }

  /* distance from the road centreline (m) */
  distToRoad(x, z) { this.nearest(x, z); return this._nd; }

  /* world bounds of the course (for terrain mesh + prop scattering) */
  bounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of this.samples) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
    }
    return { minX, maxX, minZ, maxZ };
  }
}

function makeBase(course) {
  const kind = course.terrain || 'hills';
  if (kind === 'flat') return () => 0;
  if (kind === 'touge') {
    return (x, z) =>
      3.4 * Math.sin(x * 0.018) * Math.cos(z * 0.016) +
      2.2 * Math.sin((x + z) * 0.037) +
      1.2 * Math.cos(x * 0.06 + z * 0.03);
  }
  if (kind === 'arena') {
    return (x, z) => {
      const r = Math.hypot(x, z);
      const flat = 1 - smoothstep((r - 55) / 25);           // flat apron in the middle
      const h = 3.0 * Math.sin(x * 0.021) * Math.cos(z * 0.019) + 1.8 * Math.sin((x - z) * 0.043);
      return h * (1 - flat) + 0.0 * flat + 1.5 * Math.sin(x * 0.11) * Math.cos(z * 0.1) * flat;
    };
  }
  return (x, z) => 1.8 * Math.sin(x * 0.033) * Math.cos(z * 0.028) + 1.1 * Math.sin((x + z) * 0.05);
}
