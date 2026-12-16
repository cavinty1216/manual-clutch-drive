/* =====================================================================
   World — Three.js scene: terrain, road, props, car, cameras
   ===================================================================== */
import * as THREE from 'three';
import { Terrain } from './terrain.js?v=4';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const THEMES = {
  master: {
    skyTop: 0x0e1b30, skyHorizon: 0x4c6480, fog: 0x33465c, fogDensity: 0.0034,
    sun: 0xffd9a8, sunPos: [-90, 70, 120], sunIntensity: 2.1,
    hemiSky: 0x94b2d8, hemiGround: 0x2b3326, hemiIntensity: 0.75,
    grass: [0x33452f, 0x3d4d33], rock: 0x4a4c4f, road: 0x22252a
  },
  touge: {
    skyTop: 0x1a1630, skyHorizon: 0xd97a4a, fog: 0x5c4a54, fogDensity: 0.0028,
    sun: 0xffb066, sunPos: [-120, 46, -60], sunIntensity: 2.4,
    hemiSky: 0xa88ba0, hemiGround: 0x3a2f28, hemiIntensity: 0.6,
    grass: [0x2f3a2a, 0x39412c], rock: 0x4b4640, road: 0x24242a
  },
  free: {
    skyTop: 0x2a6fa8, skyHorizon: 0xbcd7e8, fog: 0x9fb8c8, fogDensity: 0.0022,
    sun: 0xfff3d6, sunPos: [80, 120, -60], sunIntensity: 2.6,
    hemiSky: 0xcfe4f5, hemiGround: 0x46503a, hemiIntensity: 0.85,
    grass: [0x4a6535, 0x557038], rock: 0x6a6a5e, road: 0x2a2c31
  }
};

function makeSkyTexture(top, horizon) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  const t = '#' + top.toString(16).padStart(6, '0');
  const h = '#' + horizon.toString(16).padStart(6, '0');
  g.addColorStop(0, t);
  g.addColorStop(0.62, h);
  g.addColorStop(0.78, h);
  g.addColorStop(1, '#0a0f16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoadTexture() {
  const w = 128, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#24262b';
  ctx.fillRect(0, 0, w, h);
  // asphalt speckle
  for (let i = 0; i < 2600; i++) {
    const v = 26 + Math.random() * 26;
    ctx.fillStyle = `rgba(${v + 10},${v + 10},${v + 14},${0.35 + Math.random() * 0.4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
  }
  // edge lines
  ctx.fillStyle = 'rgba(232,236,240,0.72)';
  ctx.fillRect(w * 0.05, 0, 3, h);
  ctx.fillRect(w * 0.95 - 3, 0, 3, h);
  // centre dash
  ctx.fillStyle = 'rgba(240,214,140,0.85)';
  ctx.fillRect(w / 2 - 2.4, h * 0.12, 4.8, h * 0.36);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function textSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(0, 0, 256, 128);
  ctx.font = 'bold 76px -apple-system, system-ui, sans-serif';
  ctx.fillStyle = color || '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1400);
    this.cameraMode = 'chase';
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.shake = 0;

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this._scratch = {
      v1: new THREE.Vector3(), v2: new THREE.Vector3(), q: new THREE.Quaternion(),
      e: new THREE.Euler()
    };
    this.time = 0;
  }

  /* ----------------------------------------------------------------- */
  load(course) {
    this.course = course;
    this.theme = THEMES[course.id] || THEMES.master;
    const th = this.theme;

    // clear previous world
    this.worldGroup.clear();
    if (this.carGroup) { this.scene.remove(this.carGroup); this.carGroup = null; }

    this.scene.background = makeSkyTexture(th.skyTop, th.skyHorizon);
    this.scene.fog = new THREE.FogExp2(th.fog, th.fogDensity);

    // lights
    if (!this.sun) {
      this.sun = new THREE.DirectionalLight(0xffffff, 2);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.width = window.innerWidth < 900 ? 1024 : 2048;
      this.sun.shadow.mapSize.height = this.sun.shadow.mapSize.width;
      this.sun.shadow.camera.near = 1;
      this.sun.shadow.camera.far = 260;
      const s = 42;
      this.sun.shadow.camera.left = -s;
      this.sun.shadow.camera.right = s;
      this.sun.shadow.camera.top = s;
      this.sun.shadow.camera.bottom = -s;
      this.sun.shadow.bias = -0.0009;
      this.scene.add(this.sun, this.sun.target);
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
      this.scene.add(this.hemi);
    }
    this.sun.color.setHex(th.sun);
    this.sun.intensity = th.sunIntensity;
    this.sun.position.set(th.sunPos[0], th.sunPos[1], th.sunPos[2]);
    this.hemi.color.setHex(th.hemiSky);
    this.hemi.groundColor.setHex(th.hemiGround);
    this.hemi.intensity = th.hemiIntensity;

    // terrain sampling + mesh
    this.terrain = new Terrain(course);
    this._buildTerrain(course);
    this._buildRoad(course);
    this._buildProps(course);
    this._buildMarkers(course);
    this._buildGates(course);
    this._buildCar();

    this.sunDirection = new THREE.Vector3(...th.sunPos).normalize();
    return this;
  }

  /* ----------------------------------------------------------------- */
  _buildTerrain(course) {
    const b = this.terrain.bounds();
    const margin = 110;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + margin * 2;
    const segs = Math.round(clamp(size / 2.6, 96, 210));

    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrassA = new THREE.Color(this.theme.grass[0]);
    const cGrassB = new THREE.Color(this.theme.grass[1]);
    const cRock = new THREE.Color(this.theme.rock);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx;
      const z = pos.getZ(i) + cz;
      const y = this.terrain.heightAt(x, z);
      pos.setY(i, y);
      pos.setX(i, x);
      pos.setZ(i, z);
      // simple slope-based colouring
      const h1 = this.terrain.heightAt(x + 2, z);
      const h2 = this.terrain.heightAt(x, z + 2);
      const slope = Math.hypot(h1 - y, h2 - y) / 2;
      const dToRoad = this.terrain.distToRoad(x, z);
      let t = clamp(slope * 1.6, 0, 1);
      tmp.copy(cGrassA).lerp(cGrassB, 0.5 + 0.5 * Math.sin(x * 0.13 + z * 0.11));
      if (t > 0.35) tmp.lerp(cRock, clamp((t - 0.35) * 1.4, 0, 1));
      if (dToRoad < 9) tmp.lerp(new THREE.Color(0x3a3529), clamp(1 - dToRoad / 9, 0, 0.55));
      // snow-ish caps on the highest touge ridge
      if (course.id === 'touge' && y > 22) tmp.lerp(new THREE.Color(0xdfe6ec), clamp((y - 22) / 8, 0, 0.7));
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    this.worldGroup.add(mesh);
    this.terrainMesh = mesh;
    this.bounds = b;
  }

  /* ----------------------------------------------------------------- */
  _buildRoad(course) {
    const s = this.terrain.samples;
    const half = this.terrain.half;
    const closed = !!course.closed;
    const n = s.length;
    const positions = [];
    const uvs = [];
    const indices = [];
    let dist = 0;

    for (let i = 0; i < n; i++) {
      const p = s[i];
      const pPrev = s[Math.max(0, i - 1)];
      const pNext = s[Math.min(n - 1, i + 1)];
      let tx = pNext.x - pPrev.x, tz = pNext.z - pPrev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len; tz /= len;
      const nx = -tz, nz = tx;                    // left normal
      if (i > 0) dist += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
      const y = p.y + 0.09;
      positions.push(p.x + nx * half, y, p.z + nz * half);
      positions.push(p.x - nx * half, y, p.z - nz * half);
      uvs.push(0, dist / 9);
      uvs.push(1, dist / 9);
      if (i < n - 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    if (closed) {
      const a = (n - 1) * 2;
      indices.push(a, 0, a + 1, a + 1, 0, 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: makeRoadTexture(), roughness: 0.88, metalness: 0.02, color: 0xffffff
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'road';
    this.worldGroup.add(mesh);

    // flat pads (asphalt aprons)
    (course.pads || []).forEach((p) => {
      const g = new THREE.PlaneGeometry(p.w, p.h);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.9 }));
      m.position.set(p.x, p.y + 0.07, p.z);
      m.receiveShadow = true;
      this.worldGroup.add(m);
    });
  }

  /* ----------------------------------------------------------------- */
  _buildProps(course) {
    const sc = course.sceneries || {};
    const b = this.bounds;
    const rand = seededRandom(course.id.length * 1337 + 7);

    // ---- trees ----
    if (sc.trees) {
      const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.5, 5);
      trunkGeo.translate(0, 0.75, 0);
      const leafGeo = new THREE.ConeGeometry(1.25, 3.4, 7);
      leafGeo.translate(0, 3.0, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 1 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e4a2b, roughness: 1 });
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, sc.trees);
      const leaves = new THREE.InstancedMesh(leafGeo, leafMat, sc.trees);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const sc3 = new THREE.Vector3();
      let placed = 0, guard = 0;
      while (placed < sc.trees && guard < sc.trees * 30) {
        guard++;
        const x = b.minX - 60 + rand() * (b.maxX - b.minX + 120);
        const z = b.minZ - 60 + rand() * (b.maxZ - b.minZ + 120);
        if (this.terrain.distToRoad(x, z) < 13) continue;
        const y = this.terrain.heightAt(x, z);
        const h1 = this.terrain.heightAt(x + 2, z), h2 = this.terrain.heightAt(x, z + 2);
        if (Math.hypot(h1 - y, h2 - y) > 1.4) continue;
        const s = 0.75 + rand() * 0.9;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2);
        sc3.set(s, s * (0.85 + rand() * 0.4), s);
        m.compose(new THREE.Vector3(x, y, z), q, sc3);
        trunks.setMatrixAt(placed, m);
        leaves.setMatrixAt(placed, m);
        placed++;
      }
      trunks.count = placed; leaves.count = placed;
      trunks.castShadow = true; leaves.castShadow = true;
      leaves.receiveShadow = false;
      this.worldGroup.add(trunks, leaves);
    }

    // ---- roadside reflector posts ----
    if (sc.poles) {
      const s = this.terrain.samples;
      const geo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
      const mat = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.8 });
      const inst = new THREE.InstancedMesh(geo, mat, sc.poles);
      const m = new THREE.Matrix4();
      const step = Math.max(1, Math.floor(s.length / sc.poles));
      let k = 0;
      for (let i = 4; i < s.length - 2 && k < sc.poles; i += step) {
        const p = s[i], pn = s[Math.min(s.length - 1, i + 1)];
        let tx = pn.x - p.x, tz = pn.z - p.z;
        const len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
        const side = k % 2 === 0 ? 1 : -1;
        const nx = -tz * side, nz = tx * side;
        const off = this.terrain.half + 1.1;
        const x = p.x + nx * off, z = p.z + nz * off;
        m.makeTranslation(x, p.y + 0.55, z);
        inst.setMatrixAt(k++, m);
      }
      inst.count = k;
      inst.castShadow = true;
      this.worldGroup.add(inst);
    }

    // ---- distant ridges for depth ----
    const ridgeGeo = new THREE.ConeGeometry(120, 90, 6);
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x2b3a48, roughness: 1, flatShading: true });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.3;
      const r = 420 + rand() * 120;
      const mesh = new THREE.Mesh(ridgeGeo, ridgeMat);
      mesh.position.set(Math.cos(ang) * r, -10 + rand() * 12, Math.sin(ang) * r);
      mesh.scale.set(1.4 + rand(), 0.8 + rand() * 0.9, 1.4 + rand());
      this.worldGroup.add(mesh);
    }
  }

  /* ----------------------------------------------------------------- */
  _buildMarkers(course) {
    const half = this.terrain.half;

    // stop-zone paint (master)
    if (course.stopZone) {
      const z = course.stopZone;
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(z.w, 0.7),
        new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.set(z.x, this.terrain.heightAt(z.x, z.z + z.h / 2) + 0.12, z.z + z.h / 2);
      this.worldGroup.add(line);

      const signMat = new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.7 });
      const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), signMat);
      const sx = z.x + half + 2.2;
      signPost.position.set(sx, this.terrain.heightAt(sx, z.z) + 1.1, z.z);
      this.worldGroup.add(signPost);
      const spr = new THREE.Sprite(textSprite('P', '#ffd166'));
      spr.scale.set(1.6, 0.8, 1);
      spr.position.set(sx, this.terrain.heightAt(sx, z.z) + 2.2, z.z);
      this.worldGroup.add(spr);
    }

    // parking bay (master)
    if (course.parkBox) {
      const p = course.parkBox;
      const y = this.terrain.heightAt(p.x, p.z);
      const mat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 });
      const w = p.w, h = p.h;
      const mk = (sx, sz, rot, len, thick) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, thick), mat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = rot;
        m.position.set(p.x + sx, y + 0.11, p.z + sz);
        this.worldGroup.add(m);
      };
      mk(-w / 2, 0, 0, h, 0.12);
      mk(w / 2, 0, 0, h, 0.12);
      mk(0, -h / 2, Math.PI / 2, w, 0.12);
      const spr = new THREE.Sprite(textSprite('P', '#7fe3a1'));
      spr.scale.set(2.0, 1.0, 1);
      spr.position.set(p.x, y + 2.4, p.z - h / 2 - 2);
      this.worldGroup.add(spr);
    }

    // start/finish line (touge)
    if (course.startLine) {
      const s = course.startLine;
      const y = this.terrain.heightAt(s.x, s.z);
      const geo = new THREE.PlaneGeometry(course.width, 2);
      const c = document.createElement('canvas');
      c.width = 128; c.height = 32;
      const ctx = c.getContext('2d');
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#ffffff' : '#1a1a1a';
        ctx.fillRect(i * 8, j * 8, 8, 8);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -s.yaw;
      m.position.set(s.x, y + 0.12, s.z);
      this.worldGroup.add(m);
    }

    // cone ring (free roam drift pad)
    const coneGeo = new THREE.ConeGeometry(0.24, 0.7, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff7a2f, roughness: 0.6 });
    (course.markers || []).forEach((mk) => {
      if (mk.type === 'coneRing') {
        for (let i = 0; i < mk.n; i++) {
          const a = (i / mk.n) * Math.PI * 2;
          const x = mk.x + Math.cos(a) * mk.r;
          const z = mk.z + Math.sin(a) * mk.r;
          const cone = new THREE.Mesh(coneGeo, coneMat);
          cone.position.set(x, this.terrain.heightAt(x, z) + 0.35, z);
          cone.castShadow = true;
          this.worldGroup.add(cone);
        }
      }
    });
  }

  /* ----------------------------------------------------------------- */
  _buildGates(course) {
    this.gateMeshes = [];
    (course.gates || []).forEach((g, idx) => {
      const grp = new THREE.Group();
      const y = this.terrain.heightAt(g.x, g.z);
      const w = course.width;
      const postMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.8 });
      const glowMat = new THREE.MeshStandardMaterial({ color: 0x49e0ff, emissive: 0x1d6f8c, emissiveIntensity: 1.1, roughness: 0.4 });
      [-1, 1].forEach((side) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.0, 0.22), postMat);
        post.position.set(side * (w / 2 + 0.5), 1.5, 0);
        post.castShadow = true;
        grp.add(post);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), glowMat);
        glow.position.set(side * (w / 2 + 0.5), 3.05, 0);
        grp.add(glow);
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.12, 0.12), postMat);
      bar.position.set(0, 3.0, 0);
      grp.add(bar);
      const spr = new THREE.Sprite(textSprite(String(idx + 1), '#8ef0ff'));
      spr.scale.set(1.6, 0.8, 1);
      spr.position.set(0, 3.7, 0);
      grp.add(spr);
      grp.position.set(g.x, y, g.z);
      grp.rotation.y = g.yaw || 0;
      grp.userData.baseColor = 0x1d6f8c;
      grp.userData.glowMat = glowMat;
      this.worldGroup.add(grp);
      this.gateMeshes.push(grp);
    });
  }

  setGateState(idx, passed) {
    const g = this.gateMeshes && this.gateMeshes[idx];
    if (!g) return;
    const m = g.userData.glowMat;
    m.emissive.setHex(passed ? 0x1f8f55 : 0x1d6f8c);
    m.color.setHex(passed ? 0x4ce39b : 0x49e0ff);
  }

  /* ----------------------------------------------------------------- */
  _buildCar() {
    const car = new THREE.Group();
    car.rotation.order = 'YXZ';

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd93a4a, roughness: 0.32, metalness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.6, metalness: 0.3 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8fb6d6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32,
      side: THREE.DoubleSide, transmission: 0.2
    });
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0c0, emissiveIntensity: 1.5 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xa01020, emissive: 0xff2233, emissiveIntensity: 0.9 });

    // --- main body from an extruded side profile ---
    const shape = new THREE.Shape();
    shape.moveTo(-2.15, 0.30);
    shape.lineTo(-2.16, 0.72);
    shape.lineTo(-1.55, 0.80);
    shape.lineTo(-0.70, 1.24);
    shape.lineTo(0.42, 1.27);
    shape.lineTo(1.30, 0.86);
    shape.lineTo(2.02, 0.78);
    shape.lineTo(2.14, 0.34);
    shape.lineTo(2.14, 0.22);
    shape.lineTo(-2.15, 0.22);
    shape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.78, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, steps: 1 });
    bodyGeo.translate(0, 0, -0.89);
    bodyGeo.rotateY(Math.PI / 2);   // profile x becomes world z
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    body.position.y = 0.02;
    car.add(body);

    // hood top (visible from the cockpit)
    const hood = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xc33344, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }));
    hood.rotation.x = -Math.PI / 2 + 0.06;
    hood.position.set(0, 1.06, 1.25);
    car.add(hood);

    // windows (side glass)
    const sideGeo = new THREE.PlaneGeometry(1.85, 0.46);
    [-1, 1].forEach((s) => {
      const g = new THREE.Mesh(sideGeo, glassMat);
      g.rotation.y = s * Math.PI / 2;
      g.position.set(s * 0.9, 1.09, -0.12);
      car.add(g);
    });
    // windshield
    const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.72), glassMat);
    wind.rotation.x = -0.62;
    wind.position.set(0, 1.12, 0.72);
    car.add(wind);
    // rear glass
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.6), glassMat);
    rear.rotation.x = 0.72;
    rear.rotation.y = Math.PI;
    rear.position.set(0, 1.1, -0.95);
    car.add(rear);

    // --- interior (for cockpit view) ---
    const interior = new THREE.Group();
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x191c24, roughness: 0.9 }));
    dash.position.set(0, 0.98, 0.62);
    dash.rotation.x = -0.16;
    interior.add(dash);

    const dashTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.07, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x24282f, roughness: 1, side: THREE.DoubleSide }));
    dashTop.position.set(0, 1.16, 0.56);
    dashTop.rotation.x = -0.16;
    interior.add(dashTop);

    // gauge binnacle
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.8 }));
    bin.position.set(-0.38, 1.2, 0.66);
    interior.add(bin);
    const binFace = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0a1a24, emissive: 0x0e5f78, emissiveIntensity: 0.7 }));
    binFace.position.set(-0.38, 1.2, 0.745);
    binFace.rotation.y = Math.PI;
    interior.add(binFace);

    // steering wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.36, 1.06, 0.36);
    wheelGroup.rotation.x = -0.42;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.028, 8, 26),
      new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.85 }));
    wheelGroup.add(rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.026, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.9 }));
      spoke.rotation.z = (i / 3) * Math.PI * 2 + Math.PI / 2;
      spoke.position.set(Math.cos(spoke.rotation.z + Math.PI / 2) * 0.08, Math.sin(spoke.rotation.z + Math.PI / 2) * 0.08, 0);
      wheelGroup.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.8 }));
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);
    interior.add(wheelGroup);
    this.steeringWheel = wheelGroup;

    // A-pillars + roof + rear-view mirror
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.9 });
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), pillarMat);
      p.position.set(s * 0.78, 1.2, 0.5);
      p.rotation.z = s * 0.18;
      p.rotation.x = -0.36;
      interior.add(p);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.7), pillarMat);
      door.position.set(s * 0.9, 0.92, -0.25);
      interior.add(door);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 1.5), pillarMat);
    roof.position.set(0, 1.42, -0.15);
    roof.rotation.x = 0.02;
    interior.add(roof);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 0.5, metalness: 0.4 }));
    mirror.position.set(0, 1.34, 0.5);
    interior.add(mirror);

    // shifter knob
    const knobArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2e36 }));
    knobArm.position.set(0.06, 1.0, 0.28);
    interior.add(knobArm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xc9ccd4, roughness: 0.35, metalness: 0.6 }));
    knob.position.set(0.06, 1.12, 0.28);
    interior.add(knob);

    // floor + seat
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 2.4), pillarMat);
    floor.position.set(0, 0.72, -0.2);
    interior.add(floor);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 1 }));
    seat.position.set(-0.36, 0.86, -0.35);
    interior.add(seat);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 1 }));
    seatBack.position.set(-0.36, 1.16, -0.62);
    seatBack.rotation.x = 0.14;
    interior.add(seatBack);

    car.add(interior);
    this.interior = interior;

    // lights
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), lightMat);
    headL.position.set(-0.6, 0.82, 2.12);
    car.add(headL);
    const headR = headL.clone(); headR.position.x = 0.6; car.add(headR);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.06), tailMat);
    tailL.position.set(-0.58, 0.86, -2.14);
    car.add(tailL);
    const tailR = tailL.clone(); tailR.position.x = 0.58; car.add(tailR);
    this.brakeLightMat = tailMat;

    // number plate / sticker panel
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.7 }));
    plate.position.set(0, 0.62, -2.15);
    plate.rotation.y = Math.PI;
    car.add(plate);

    // --- wheels ---
    this.wheels = [];
    const tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.95 });
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.25, 12);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9bec8, roughness: 0.35, metalness: 0.85 });
    const positionsW = [
      [-0.82, 0.33, 1.28, true], [0.82, 0.33, 1.28, true],
      [-0.82, 0.33, -1.3, false], [0.82, 0.33, -1.3, false]
    ];
    positionsW.forEach(([x, y, z, front]) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.order = 'YXZ';
      const t = new THREE.Mesh(tireGeo, tireMat);
      t.rotation.z = Math.PI / 2;
      t.castShadow = true;
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.rotation.z = Math.PI / 2;
      g.add(t, r);
      g.userData.front = front;
      car.add(g);
      this.wheels.push(g);
    });

    // brake calipers (static, for looks)
    this.carGroup = car;
    this.scene.add(car);
  }

  /* ----------------------------------------------------------------- */
  update(dt, v, opts = {}) {
    this.time += dt;
    const car = this.carGroup;
    if (!car) return;

    car.position.set(v.x, (v.y || 0) + 0.02, v.z);
    car.rotation.y = v.yaw;
    car.rotation.x = -(v.slope || 0);
    car.rotation.z = v.rollAngle || 0;

    // wheels
    this.wheelSpin = (this.wheelSpin || 0) + (v.wheelOmega || 0) * dt;
    for (const w of this.wheels) {
      w.rotation.x = this.wheelSpin;
      if (w.userData.front) w.rotation.y = (v.steerAngle || 0);
    }
    if (this.steeringWheel) this.steeringWheel.rotation.z = -(v.steerAngle || 0) * 2.6;
    if (this.brakeLightMat) {
      const on = (v.brake || 0) > 0.15 || (v.handbrake || 0) > 0.2;
      this.brakeLightMat.emissiveIntensity = on ? 2.6 : 0.55;
    }

    // sun shadow follows the car
    this.sun.position.set(v.x + this.sunDirection.x * 90, this.sunDirection.y * 90, v.z + this.sunDirection.z * 90);
    this.sun.target.position.set(v.x, v.y || 0, v.z);
    this.sun.target.updateMatrixWorld();

    this._updateCamera(dt, v, opts);
  }

  _updateCamera(dt, v, opts) {
    const cam = this.camera;
    const speed = Math.abs(v.vx || 0);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);

    if (this.cameraMode === 'cockpit') {
      const localX = -0.36, localY = 1.14, localZ = 0.18;
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      const px = v.x + fx * localZ + rx * localX;
      const pz = v.z + fz * localZ + rz * localX;
      const py = (v.y || 0) + 0.04 + localY;
      this.camPos.set(px, py, pz);
      cam.position.copy(this.camPos);
      // look ahead, with steering lean
      const look = this._scratch.v1.set(
        v.x + fx * 26 + rx * (v.steerAngle || 0) * 4,
        (v.y || 0) + 1.2 - (v.slope || 0) * 12,
        v.z + fz * 26 + rz * (v.steerAngle || 0) * 4
      );
      cam.lookAt(look);
      cam.rotation.z = -(v.rollAngle || 0) * 0.5 - (v.steer || 0) * 0.01;
      cam.fov = lerp(cam.fov, 68 + Math.min(16, speed * 0.42), 1 - Math.exp(-dt * 4));
    } else {
      const dist = 6.4 + Math.min(4.4, speed * 0.075);
      const height = 2.55 + Math.min(1.2, speed * 0.02);
      const tx = v.x - fx * dist;
      const tz = v.z - fz * dist;
      const ty = (v.y || 0) + height;
      const k = 1 - Math.exp(-dt * 6.5);
      if (this._camInit !== true) { this.camPos.set(tx, ty, tz); this._camInit = true; }
      this.camPos.x = lerp(this.camPos.x, tx, k);
      this.camPos.y = lerp(this.camPos.y, ty, k * 0.8);
      this.camPos.z = lerp(this.camPos.z, tz, k);
      cam.position.copy(this.camPos);
      const look = this._scratch.v1.set(v.x + fx * 7, (v.y || 0) + 1.15, v.z + fz * 7);
      cam.lookAt(look);
      cam.fov = lerp(cam.fov, 60 + Math.min(16, speed * 0.5), 1 - Math.exp(-dt * 4));
    }
    cam.updateProjectionMatrix();

    // camera shake from engine / bumps
    if (this.shake > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shake;
      cam.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-dt * 8);
    }
  }

  setCameraMode(mode) {
    this.cameraMode = mode === 'cockpit' ? 'cockpit' : 'chase';
    this._camInit = false;
    if (this.interior) this.interior.visible = true;
  }

  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render() { this.renderer.render(this.scene, this.camera); }
}

function lerp(a, b, t) { return a + (b - a) * t; }

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
