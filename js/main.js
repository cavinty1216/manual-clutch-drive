/* =====================================================================
   MANUAL CLUTCH DRIVE — main
   ===================================================================== */
import * as THREE from 'three';
import { World } from './world.js?v=20';
import { Vehicle, GEAR_NAMES } from './physics.js?v=20';
import { getCourse, COURSES } from './courses.js?v=20';
import { Input } from './input.js?v=20';
import { CarAudio } from './audio.js?v=20';
import { Hud } from './hud.js?v=20';
import { t, setLang, getLang, renderDom, toggleLang, onLangChange } from './i18n.js?v=20';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

const game = {
  mode: 'master',
  running: false,
  paused: false,
  inMenu: true,
  camera: 'chase',
  elapsed: 0,
  topSpeed: 0,
  director: null,
  best: { touge: load('mcd.best.touge', null), master: load('mcd.best.master', null) },
  lastLap: null
};

let world, vehicle, input, audio, hud;
let last = 0;
let rafId = 0;
const perf = { acc: 0, frames: 0, level: 0 };

/* =====================================================================
   boot
   ===================================================================== */
function boot() {
  const canvas = $('scene');
  world = new World(canvas);
  vehicle = new Vehicle();
  audio = new CarAudio();
  hud = new Hud();

  input = new Input({
    onGear: (g) => {
      if (!game.running || game.paused) return;
      const ok = vehicle.attemptShift(g);
      if (ok && vehicle.gear === g) {
        input.markShift(g);
        const names = GEAR_NAMES[g];
        if (g === -1 && Math.abs(vehicle.vx) > 6) hud.toast(t('roughShift'), 'bad');
      }
    },
    onIgnition: () => {
      if (!game.running || game.paused) return;
      audio.init();
      vehicle.ignite();
    },
    onCamera: () => toggleCamera(),
    onMute: () => toggleSound(),
    onLang: () => toggleLanguage(),
    onPause: () => togglePause(),
    onEbrake: (on) => { /* state lives in input */ }
  });

  // language wiring
  onLangChange(() => {
    renderDom();
    $('btnLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
    $('btnMenuLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
    $('btnPauseLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
    if (world.course) hud.setMode(world.course);
    if (game.director && game.director.refresh) game.director.refresh();
  });
  renderDom();
  $('btnLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';

  // menu wiring
  document.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('is-active'));
      card.classList.add('is-active');
      game.mode = card.dataset.mode;
      audio.play('beep');
    });
  });
  $('btnStart').addEventListener('click', () => { audio.init(); startGame(game.mode); });
  $('btnMenuLang').addEventListener('click', () => toggleLanguage());
  $('btnMenuCam').addEventListener('click', () => {
    toggleCamera();
    $('btnMenuCam').textContent = t(game.camera === 'chase' ? 'camChase' : 'camera');
  });

  // HUD buttons
  $('btnCamera').addEventListener('click', () => { toggleCamera(); });
  $('btnSound').addEventListener('click', () => { toggleSound(); });
  $('btnLang').addEventListener('click', () => toggleLanguage());
  $('btnPause').addEventListener('click', () => togglePause());
  $('btnResume').addEventListener('click', () => togglePause(false));
  $('btnRestart').addEventListener('click', () => { togglePause(false); startGame(game.mode); });
  $('btnToMenu').addEventListener('click', () => toMenu());
  $('btnPauseLang').addEventListener('click', () => toggleLanguage());
  $('btnPauseSound').addEventListener('click', () => toggleSound());

  // touch / desktop classes
  const params = new URLSearchParams(location.search);
  const forceTouch = params.get('touch');
  const coarse = ('ontouchstart' in window) || navigator.maxTouchPoints > 1 || window.matchMedia('(pointer: coarse)').matches;
  const isTouch = forceTouch === '1' ? true : forceTouch === '0' ? false : coarse;
  document.body.classList.toggle('touch', isTouch);
  document.body.classList.toggle('desktop', !isTouch);

  const qMode = params.get('mode');
  if (qMode && COURSES[qMode]) {
    game.mode = qMode;
    document.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('is-active', c.dataset.mode === qMode));
  }
  if (params.get('cam') === 'cockpit') game.camera = 'cockpit';

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
  window.addEventListener('visibilitychange', () => {
    if (document.hidden && game.running && !game.paused) togglePause(true);
  });

  onResize();

  // first course so the world is visible behind the menu
  prepareCourse(game.mode, true).then(() => {
    $('loader').classList.add('is-hidden');
    game.inMenu = true;
    if (!rafId) { last = performance.now(); rafId = requestAnimationFrame(loop); }
    if (params.get('autostart') === '1') startGame(game.mode);
  });

  window.__mcd = {
    game, vehicle, input, world, audio, hud,
    start: (m) => startGame(m || game.mode),
    ignite: () => vehicle.ignite(),
    gear: (g) => vehicle.attemptShift(g),
    camera: (m) => { game.camera = m; world.setCameraMode(m); },
    set: (o) => input.setVirtual(o),
    clear: () => input.setVirtual(null),
    sim: (secs, inp) => {
      const st = Object.assign({ throttle: 0, brake: 0, pedal: 1, steer: 0, handbrake: 0 }, inp || {});
      const n = Math.max(1, Math.round(secs * 60));
      for (let i = 0; i < n; i++) vehicle.step(1 / 60, st, world.terrain);
      return vehicle.events.length;
    },
    put: (x, z, yaw) => {
      vehicle.x = x; vehicle.z = z; vehicle.yaw = yaw;
      vehicle.vx = 0; vehicle.vy = 0; vehicle.r = 0; vehicle.wheelOmega = 0;
      vehicle.rpm = vehicle.running ? 900 : 0;
    },
    state: () => ({
      mode: game.mode, running: game.running, paused: game.paused, inMenu: game.inMenu,
      x: +vehicle.x.toFixed(2), z: +vehicle.z.toFixed(2), y: +(vehicle.y || 0).toFixed(2),
      yaw: +vehicle.yaw.toFixed(3), speedKmh: +(vehicle.speedKmh).toFixed(1),
      vx: +vehicle.vx.toFixed(2), vy: +vehicle.vy.toFixed(2), rpm: Math.round(vehicle.rpm),
      running_engine: vehicle.running, gear: vehicle.gear, pedal: +vehicle.pedal.toFixed(3),
      engagement: +vehicle.engagement.toFixed(3), clutchTemp: +vehicle.clutchTemp.toFixed(1),
      stalls: vehicle.stalls, grinds: vehicle.grinds, slopeDeg: +(vehicle.slope * 180 / Math.PI).toFixed(1),
      surface: vehicle.surface, step: game.director ? game.director.step : null,
      gate: game.director ? game.director.gateIdx : null, lap: game.director ? game.director.lap : null,
      elapsed: +game.elapsed.toFixed(1), errors: (window.__pageErrors || []).slice(0, 8)
    })
  };
}

/* =====================================================================
   course / game control
   ===================================================================== */
async function prepareCourse(modeId, silent) {
  const course = getCourse(modeId);
  if (!silent) $('loader').classList.remove('is-hidden');
  await new Promise((r) => setTimeout(r, 30));
  world.load(course);
  world.setCameraMode(game.camera);
  vehicle.reset(course.spawn.x, course.spawn.z, course.spawn.yaw);
  vehicle.brake = 1; vehicle.handbrake = 1; vehicle.pedal = 1;
  hud.setMode(course);
  game.director = makeDirector(course);
  game.elapsed = 0;
  game.topSpeed = 0;
  game.lastLap = null;
  if (game.director.refresh) game.director.refresh();
  onResize();
  if (!silent) $('loader').classList.add('is-hidden');
  return course;
}

async function startGame(modeId) {
  game.mode = modeId || game.mode;
  $('menu').classList.add('is-hidden');
  $('pause').classList.add('is-hidden');
  game.paused = false;
  game.inMenu = false;
  hud.show();
  audio.init();
  await prepareCourse(game.mode, false);
  hud.clearMessage();
  game.running = true;
  last = performance.now();
  if (!rafId) { last = performance.now(); rafId = requestAnimationFrame(loop); }
  hud.toast(t('pressStart'));
}

function toMenu() {
  game.running = false;
  game.paused = false;
  game.inMenu = true;
  $('pause').classList.add('is-hidden');
  $('menu').classList.remove('is-hidden');
  hud.hide();
  input.setVirtual(null);
  prepareCourse(game.mode, true);
}

function toggleCamera() {
  game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
  world.setCameraMode(game.camera);
  $('btnCamera').textContent = game.camera === 'chase' ? '📷' : '🚗';
  hud.toast(game.camera === 'chase' ? 'CHASE CAM' : 'COCKPIT CAM');
}

function toggleSound() {
  const on = audio.toggle();
  $('btnSound').textContent = on ? '🔊' : '🔇';
  $('btnPauseSound').textContent = on ? '🔊' : '🔇';
}

function toggleLanguage() {
  toggleLang();
  renderDom();
  $('btnLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
  $('btnMenuLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
  $('btnPauseLang').textContent = getLang() === 'ko' ? 'EN' : 'KO';
  hud.setMode(world.course);
  if (game.director && game.director.refresh) game.director.refresh();
}

function togglePause(force) {
  if (!game.running) return;
  game.paused = force === undefined ? !game.paused : force;
  $('pause').classList.toggle('is-hidden', !game.paused);
  if (game.paused) hud.clearMessage();
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  world.resize(w, h);
}

/* =====================================================================
   directors (mode logic)
   ===================================================================== */
function dist2(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

function makeDirector(course) {
  if (course.id === 'master') return makeMasterDirector(course);
  if (course.id === 'touge') return makeTougeDirector(course);
  return makeFreeDirector(course);
}

function makeFreeDirector(course) {
  return {
    step: 0, gateIdx: 0, lap: 0,
    setup() { hud.clearObjective(); },
    refresh() { hud.clearObjective(); },
    update() {}
  };
}

function makeMasterDirector(course) {
  const steps = [
    { title: 'objLaunch', desc: 'objLaunchDesc' },
    { title: 'objHillStop', desc: 'objHillStopDesc' },
    { title: 'objHillStart', desc: 'objHillStartDesc' },
    { title: 'objGates', desc: 'objGatesDesc' },
    { title: 'objPark', desc: 'objParkDesc' }
  ];
  const d = {
    step: 0, gateIdx: 0, lap: 0,
    hold: 0,
    zStart: 0,
    rollback: 0,
    done: false,
    stepTime: 0,
    setup() { this.showStep(); },
    refresh() { if (!this.done) this.showStep(); else hud.clearObjective(); },
    showStep() {
      const s = steps[this.step];
      hud.setObjective(this.step + 1, steps.length, s.title, s.desc, 0);
      hud.objectivePanel.classList.remove('done');
    },
    update(dt, v) {
      if (this.done) return;
      this.stepTime += dt;
      const s = this.step;
      if (s === 0) {
        const p = clamp(v.speedKmh / 20, 0, 1);
        hud.objProgress.style.width = `${Math.round(p * 100)}%`;
        if (v.speedKmh >= 20) this.advance(t('perfectShift'));
      } else if (s === 1) {
        const z = course.stopZone;
        const inZone = Math.abs(v.x - z.x) < z.w / 2 && Math.abs(v.z - z.z) < z.h / 2;
        if (inZone && Math.abs(v.vx) < 0.4) {
          this.hold += dt;
          hud.objProgress.style.width = `${Math.round(clamp(this.hold / 1.2, 0, 1) * 100)}%`;
          if (this.hold >= 1.2) this.advance(t('stageClear'));
        } else {
          this.hold = 0;
          hud.objProgress.style.width = '0%';
        }
      } else if (s === 2) {
        if (this.zStart === 0) this.zStart = v.z;
        const crest = 60;
        const progress = clamp((v.z - this.zStart) / (crest - this.zStart), 0, 1);
        hud.objProgress.style.width = `${Math.round(progress * 100)}%`;
        if (v.z < this.zStart - 2.5) {
          hud.message(t('rollback'), 'warn', 1.0);
        }
        if (v.z > crest) this.advance(t('stageClear'));
      } else if (s === 3) {
        const g = course.gates[this.gateIdx];
        if (g && dist2(v.x, v.z, g.x, g.z) < 8.5) {
          world.setGateState(this.gateIdx, true);
          this.gateIdx++;
          hud.objProgress.style.width = `${Math.round(this.gateIdx / course.gates.length * 100)}%`;
          hud.toast(t('checkpoint') + ' ' + this.gateIdx, 'good');
          if (this.gateIdx >= course.gates.length) this.advance(t('stageClear'));
        }
      } else if (s === 4) {
        const p = course.parkBox;
        const inside = Math.abs(v.x - p.x) < p.w / 2 + 0.9 && Math.abs(v.z - p.z) < p.h / 2 + 1.2;
        if (inside && Math.abs(v.vx) < 0.35) {
          this.hold += dt;
          hud.objProgress.style.width = `${Math.round(clamp(this.hold / 1.2, 0, 1) * 100)}%`;
          if (this.hold >= 1.2) {
            this.done = true;
            hud.completeObjective();
            hud.message(t('allClear') + `  ${game.elapsed.toFixed(1)}s`, 'good', 5);
            audio.play('ding');
            const rec = { time: +game.elapsed.toFixed(1), stalls: vehicle.stalls, grinds: vehicle.grinds };
            if (!game.best.master || rec.time < game.best.master.time) { game.best.master = rec; save('mcd.best.master', rec); }
          }
        } else {
          this.hold = 0;
          hud.objProgress.style.width = '0%';
        }
      }
    },
    advance(msg) {
      this.step++;
      this.hold = 0;
      this.zStart = 0;
      audio.play('ding');
      if (this.step >= steps.length) {
        this.done = true;
        hud.clearObjective();
        return;
      }
      if (msg) hud.toast(msg, 'good');
      this.showStep();
    }
  };
  d.setup();
  return d;
}

function makeTougeDirector(course) {
  const gates = course.gates;
  const start = course.startLine;
  const d = {
    step: 0, gateIdx: 0, lap: 0,
    lapStart: 0, lapTime: 0, started: false,
    best: game.best.touge,
    lastLap: null,
    setup() { this.refresh(); },
    refresh() {
      hud.setObjective(1, 1, 'objLap', 'objLapDesc', 0);
      hud.setStats({
        time: '0.0s',
        best: this.best ? `${this.best.toFixed(1)}s` : '--',
        top: '0',
        shift: '--'
      });
    },
    update(dt, v) {
      const now = game.elapsed;
      if (!this.started) {
        if (dist2(v.x, v.z, start.x, start.z) < 16 && Math.abs(v.vx) > 1) {
          this.started = true;
          this.lapStart = now;
        }
      }
      if (this.started) {
        this.lapTime = now - this.lapStart;
        const g = gates[this.gateIdx];
        if (g && dist2(v.x, v.z, g.x, g.z) < 10) {
          world.setGateState(this.gateIdx, true);
          this.gateIdx++;
          hud.toast(`${t('checkpoint')} ${this.gateIdx}/${gates.length}`, 'good');
          hud.objProgress.style.width = `${Math.round(this.gateIdx / (gates.length + 1) * 100)}%`;
        }
        // finish line
        if (this.gateIdx >= gates.length && dist2(v.x, v.z, start.x, start.z) < 12) {
          const lap = this.lapTime;
          this.lastLap = lap;
          game.lastLap = lap;
          this.lap++;
          let msg = `${t('lapDone')} #${this.lap} — ${lap.toFixed(2)}s`;
          if (!this.best || lap < this.best) {
            this.best = lap;
            game.best.touge = lap;
            save('mcd.best.touge', lap);
            msg = `${t('newBest')} ${lap.toFixed(2)}s`;
          } else {
            msg += `  (${t('stBest')} ${this.best.toFixed(2)}s)`;
          }
          hud.message(msg, 'good', 4);
          audio.play('ding');
          this.lapStart = now;
          this.gateIdx = 0;
          gates.forEach((_, i) => world.setGateState(i, false));
          hud.objProgress.style.width = '0%';
        }
      }
      hud.setStats({
        time: `${(this.started ? this.lapTime : 0).toFixed(1)}s`,
        best: this.best ? `${this.best.toFixed(1)}s` : '--',
        top: `${Math.round(game.topSpeed)}`,
        shift: v.shiftAccuracy !== null && v.shiftAccuracy !== undefined ? `${Math.round(v.shiftAccuracy * 100)}%` : '--'
      });
    }
  };
  return d;
}

/* =====================================================================
   loop
   ===================================================================== */
function handleEvents() {
  if (!vehicle.events.length) return;
  for (const ev of vehicle.events) {
    switch (ev.type) {
      case 'starter':
        audio.play('starter');
        hud.message(t('engineOn') + ' …', '', 0.8);
        break;
      case 'ignite':
        audio.play('ignite');
        hud.toast(t('engineOn'), 'good');
        break;
      case 'stall':
        audio.play('stall');
        hud.message(t('stalled'), 'warn', 2.6);
        world.shake = 0.09;
        if (game.director && game.director.step === 0 && game.mode === 'master') {
          // retry the launch objective from scratch
          game.director.hold = 0;
        }
        break;
      case 'grind':
        audio.play('grind', 1);
        hud.toast(t('grinding'), 'bad');
        world.shake = 0.05;
        break;
      case 'shift':
        audio.play('clunk', 0.5);
        break;
      case 'shiftQuality':
        if (ev.q >= 1) hud.toast(t('perfectShift'), 'good');
        else if (ev.q >= 0.7) hud.toast(t('goodShift'));
        else hud.toast(t('roughShift'), 'bad');
        break;
      case 'kick':
        audio.play('clunk', 0.8);
        hud.toast(t('wheelspin'));
        world.shake = 0.04;
        break;
    }
  }
  vehicle.events.length = 0;
}

function checkOverheat() {
  const temp = vehicle.clutchTemp;
  if (temp > 165 && !vehicle._overheatWarned) {
    vehicle._overheatWarned = true;
    hud.message(t('overheatWarn'), 'warn', 2.4);
  }
  if (temp < 150) vehicle._overheatWarned = false;
  if (temp > 250 && vehicle.glaze > 0.6) {
    vehicle.glaze = 0.55;
    hud.message(t('clutchGlazed'), 'warn', 3);
    audio.play('grind', 0.6);
  }
}

function loop(now) {
  rafId = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
  last = now;

  // adaptive quality: drop resolution / shadows if the frame rate is low
  perf.acc += dt; perf.frames++;
  if (perf.acc > 2.2) {
    const fps = perf.frames / perf.acc;
    if (fps < 42 && perf.level < 2) { perf.level++; world.setQuality(perf.level); }
    perf.acc = 0; perf.frames = 0;
  }

  const st = game.running && !game.paused ? input.update(dt) : { throttle: 0, brake: 1, pedal: 1, steer: 0, handbrake: 1 };

  if (!game.paused) {
    vehicle.step(dt, st, world.terrain);
    handleEvents();
    checkOverheat();
    if (game.running) {
      game.elapsed += dt;
      game.topSpeed = Math.max(game.topSpeed, vehicle.speedKmh);
      if (game.director) game.director.update(dt, vehicle);
    }
    world.update(dt, vehicle);
    hud.update(dt, vehicle);
  }

  audio.update({
    rpm: vehicle.rpm, running: vehicle.running || vehicle.cranking > 0,
    throttle: vehicle.throttle, speed: vehicle.vx,
    slipPower: vehicle.slipPower, wheelSpin: vehicle.wheelSpin,
    lateral: vehicle.vy
  }, dt);

  engineShake(dt);
  if (game.inMenu) menuCamera(now);
  world.render();
}

function engineShake(dt) {
  const rpm = vehicle.rpm;
  let amp = 0;
  if (vehicle.running) {
    amp = 0.0035 + Math.max(0, (rpm - 5500) / 2000) * 0.004;
    if (vehicle.wheelSpin > 0.4) amp += 0.004;
    if (vehicle.surface === 'grass') amp += 0.003;
  }
  world.shake = Math.max(world.shake, amp);
}

function menuCamera(now) {
  const v = vehicle;
  const tt = now / 1000;
  const r = 12 + Math.sin(tt * 0.25) * 2.5;
  const a = tt * 0.16;
  world.camera.position.set(v.x + Math.cos(a) * r, (v.y || 0) + 3.6, v.z + Math.sin(a) * r);
  world.camera.lookAt(v.x, (v.y || 0) + 0.9, v.z);
}

/* ===================================================================== */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
