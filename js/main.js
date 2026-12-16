/* =====================================================================
   MANUAL CLUTCH DRIVE — main
   ===================================================================== */
import * as THREE from 'three';
import { World } from './world.js?v=21';
import { Vehicle, GEAR_NAMES } from './physics.js?v=21';
import { getCourse, COURSES } from './courses.js?v=21';
import { Input } from './input.js?v=21';
import { CarAudio } from './audio.js?v=21';
import { Hud } from './hud.js?v=21';
import { Coach } from './coach.js?v=21';
import { Rival } from './rival.js?v=21';
import { t, setLang, getLang, renderDom, toggleLang, onLangChange } from './i18n.js?v=21';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

const game = {
  mode: 'master',
  running: false,
  paused: false,
  report: false,
  inMenu: true,
  camera: 'chase',
  elapsed: 0,
  topSpeed: 0,
  director: null,
  best: { touge: load('mcd.best.touge', null), master: load('mcd.best.master', null), battle: load('mcd.best.battle', null) },
  lastLap: null,
  prevRun: null,
  reportPrev: null,
  lastReport: null,
  lastBattle: null
};

let world, vehicle, input, audio, hud, coach, rival = null;
let last = 0;
let rafId = 0;
const perf = { acc: 0, frames: 0, level: 0 };

/* =====================================================================
   run history (before / after comparison) & rival memory
   ===================================================================== */
const histKey = (mode) => 'mcd.history.' + mode;

function loadHistory(mode) {
  const h = load(histKey(mode), []);
  return Array.isArray(h) ? h : [];
}

function completeRun(mode, lapTime) {
  coach.setLapTime(lapTime === undefined ? null : lapTime);
  const rec = coach.record(lapTime === undefined ? null : lapTime);
  const hist = loadHistory(mode);
  hist.push(rec);
  while (hist.length > 6) hist.shift();
  save(histKey(mode), hist);
  return rec;
}

function loadRivalMemory() {
  let m = load('mcd.rival.memory', null);
  if (m && typeof m === 'object') return m;
  // first battle: remember the player's weak spots from their latest completed run
  for (const mode of ['master', 'touge', 'battle']) {
    const h = loadHistory(mode);
    if (h.length) {
      const r = h[h.length - 1];
      return {
        stalls: r.stalls || 0, grinds: r.grinds || 0, rollbacks: r.rollbacks || 0,
        lateShifts: r.lateShifts || 0, badShifts: r.badShifts || 0,
        lapTime: r.lapTime || null, derived: true, ts: r.ts
      };
    }
  }
  return null;
}

function saveRivalMemory(m) {
  m.ts = Date.now();
  save('mcd.rival.memory', m);
}

/* =====================================================================
   report overlay + pause report
   ===================================================================== */
const gradeClass = (g) => 'g-' + g;

function axisRowHTML(labelKey, score, grade) {
  return `<div class="rp-row"><span class="rp-lab">${t(labelKey)}</span>` +
    `<div class="rp-bar"><i class="${gradeClass(grade)}" style="width:${score}%"></i></div>` +
    `<b class="rp-score">${score}</b><em class="rp-grade ${gradeClass(grade)}">${grade}</em></div>`;
}

function fmtMetric(v, kind) {
  if (v === null || v === undefined) return '—';
  if (kind === 'stalls') return `${v}`;
  if (kind === 'shiftRate') return `${v}%`;
  return `${Number(v).toFixed(1)}s`;
}

function compareHTML(rep) {
  const prev = game.reportPrev;
  const st = rep.stats;
  const cur = { stalls: st.stalls, shiftRate: rep.shiftRate, lap: rep.lapTime };
  const pr = prev ? { stalls: prev.stalls, shiftRate: prev.shiftRate, lap: prev.lapTime } : null;

  const row = (labelKey, kind, lowerBetter) => {
    const cv = cur[kind];
    const pv = pr ? pr[kind] : null;
    let diffTxt = '';
    let cls = 'flat';
    if (pr && cv !== null && cv !== undefined && pv !== null && pv !== undefined) {
      const d = cv - pv;
      if (Math.abs(d) < (kind === 'lap' ? 0.05 : (kind === 'shiftRate' ? 0.5 : 0.01))) {
        diffTxt = '±0'; cls = 'flat';
      } else {
        const good = lowerBetter ? d < 0 : d > 0;
        cls = good ? 'good' : 'bad';
        const sign = d > 0 ? '+' : '−';
        const abs = Math.abs(d);
        diffTxt = sign + (kind === 'lap' ? abs.toFixed(1) + 's' : kind === 'shiftRate' ? Math.round(abs) + '%p' : abs);
      }
    } else {
      diffTxt = pr ? '—' : t('rpFirstTag');
      cls = 'first';
    }
    return `<span class="rp-cl">${t(labelKey)}</span>` +
      `<span class="rp-cv prev">${pr ? fmtMetric(pv, kind) : '—'}</span>` +
      `<span class="rp-cv now">${fmtMetric(cv, kind)}</span>` +
      `<span class="rp-cd ${cls}">${diffTxt}</span>`;
  };

  let h = `<div class="rp-cmp"><div class="rp-cmp-head">${t('rpCompare')}</div>` +
    `<div class="rp-cmp-grid">` +
    `<span class="rp-ch">${t('rpColItem')}</span><span class="rp-ch">${t('rpColPrev')}</span><span class="rp-ch">${t('rpColNow')}</span><span class="rp-ch">${t('rpColDiff')}</span>` +
    row('rpStalls', 'stalls', true) +
    row('rpShiftRate', 'shiftRate', false) +
    row('rpLap', 'lap', true) +
    `</div>`;
  if (!pr) h += `<div class="rp-cmp-note">${t('rpCompareFirst')}</div>`;
  h += `</div>`;
  return h;
}

function reportBodyHTML(rep, battle, compact) {
  let h = '';
  h += `<h2 class="rp-title">${battle ? t('rpBattleTitle') : t('rpTitle')}</h2>`;
  if (battle) {
    h += `<div class="rp-battle ${battle.win ? 'win' : 'lose'}">` +
      `<div class="rp-battle-res">${battle.win ? t('rpWin', { margin: battle.margin }) : t('rpLose', { margin: battle.margin })}</div>` +
      (battle.quoteKey ? `<div class="rp-quote"><span>${t('rpQuote')}</span>“${t(battle.quoteKey, battle.quoteVars || {})}”</div>` : '') +
      `</div>`;
  }
  h += `<div class="rp-main">` +
    `<div class="rp-overall"><div class="rp-grade-big ${gradeClass(rep.grade)}">${rep.grade}</div>` +
    `<div class="rp-overall-lab">${t('rpOverall')}</div><div class="rp-overall-num">${rep.overall}<span>/100</span></div></div>` +
    `<div class="rp-rows">${axisRowHTML('rpBite', rep.scores.bite, rep.grades.bite)}${axisRowHTML('rpShift', rep.scores.shift, rep.grades.shift)}${axisRowHTML('rpHill', rep.scores.hill, rep.grades.hill)}</div>` +
    `</div>`;
  h += `<div class="rp-rx"><span>${t('rpRx')}</span><p>${t(rep.rxKey)}</p></div>`;
  h += compareHTML(rep);
  if (compact) h += `<div class="rp-compact-hint">${t('rpPauseHint')}</div>`;
  return h;
}

function renderReportOverlay() {
  const body = $('rpBody');
  if (!body || !game.lastReport) return;
  body.innerHTML = reportBodyHTML(game.lastReport, game.lastBattle, false);
  renderDom(body);
  const kick = $('rpKicker');
  if (kick) kick.textContent = t('rpKicker');
  $('btnReportResume').textContent = t('rpResume');
  $('btnReportRestart').textContent = t('rpRestart');
  $('btnReportMenu').textContent = t('rpMenu');
}

function openReport(opts = {}) {
  game.report = true;
  game.lastBattle = opts.battle || null;
  game.lastReport = coach.report();
  game.reportPrev = game.prevRun || null;
  input.setVirtual(null);
  hud.clearAi();
  renderReportOverlay();
  $('report').classList.remove('is-hidden');
  // keep the report at the top even when a button inside it was clicked before
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const inner = $('report').querySelector('.report-inner');
  if (inner) inner.scrollTop = 0;
  $('report').scrollTop = 0;
}

function closeReport() {
  game.report = false;
  $('report').classList.add('is-hidden');
  last = performance.now();
}

function refreshPauseReport() {
  const box = $('pauseReport');
  if (!box) return;
  const rep = coach.report();
  game.lastReport = rep;
  game.reportPrev = game.prevRun || null;
  box.innerHTML = reportBodyHTML(rep, null, true);
  renderDom(box);
}

/* =====================================================================
   boot
   ===================================================================== */
function boot() {
  const canvas = $('scene');
  world = new World(canvas);
  vehicle = new Vehicle();
  audio = new CarAudio();
  hud = new Hud();

  coach = new Coach({
    enabled: load('mcd.coachOn', true) !== false,
    onSay: (msg) => hud.aiSay(msg)
  });

  input = new Input({
    onGear: (g) => {
      if (!game.running || game.paused || game.report) return;
      const ok = vehicle.attemptShift(g);
      if (ok && vehicle.gear === g) {
        input.markShift(g);
        if (g === -1 && Math.abs(vehicle.vx) > 6) hud.toast(t('roughShift'), 'bad');
      }
    },
    onIgnition: () => {
      if (!game.running || game.paused || game.report) return;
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
    updateCoachButtons();
    if (world.course) hud.setMode(world.course);
    if (game.director && game.director.refresh) game.director.refresh();
    hud.aiRelang((key, vars) => coach.relang({ key, vars }));
    hud.refreshAiLabel();
    if (game.report) renderReportOverlay();
    if (game.paused) refreshPauseReport();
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
  $('btnMenuCoach').addEventListener('click', () => setCoachEnabled(!coach.enabled));

  // HUD buttons
  $('btnCoach').addEventListener('click', () => setCoachEnabled(!coach.enabled));
  $('btnCamera').addEventListener('click', () => { toggleCamera(); });
  $('btnSound').addEventListener('click', () => { toggleSound(); });
  $('btnLang').addEventListener('click', () => toggleLanguage());
  $('btnPause').addEventListener('click', () => togglePause());
  $('btnResume').addEventListener('click', () => togglePause(false));
  $('btnRestart').addEventListener('click', () => { togglePause(false); startGame(game.mode); });
  $('btnToMenu').addEventListener('click', () => toMenu());
  $('btnPauseLang').addEventListener('click', () => toggleLanguage());
  $('btnPauseSound').addEventListener('click', () => toggleSound());

  // report overlay buttons
  $('btnReportResume').addEventListener('click', () => closeReport());
  $('btnReportRestart').addEventListener('click', () => { closeReport(); startGame(game.mode); });
  $('btnReportMenu').addEventListener('click', () => { closeReport(); toMenu(); });
  updateCoachButtons();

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
    if (document.hidden && game.running && !game.paused && !game.report) togglePause(true);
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
    game, vehicle, input, world, audio, hud, coach,
    get rival() { return rival; },
    start: (m) => startGame(m || game.mode),
    ignite: () => vehicle.ignite(),
    gear: (g) => vehicle.attemptShift(g),
    camera: (m) => { game.camera = m; world.setCameraMode(m); },
    set: (o) => input.setVirtual(o),
    clear: () => input.setVirtual(null),
    coachToggle: (on) => setCoachEnabled(on),
    openReport: (o) => openReport(o || {}),
    closeReport: () => closeReport(),
    report: () => coach.report(),
    history: (m) => loadHistory(m || game.mode),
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
      mode: game.mode, running: game.running, paused: game.paused, report: game.report, inMenu: game.inMenu,
      x: +vehicle.x.toFixed(2), z: +vehicle.z.toFixed(2), y: +(vehicle.y || 0).toFixed(2),
      yaw: +vehicle.yaw.toFixed(3), speedKmh: +(vehicle.speedKmh).toFixed(1),
      vx: +vehicle.vx.toFixed(2), vy: +vehicle.vy.toFixed(2), rpm: Math.round(vehicle.rpm),
      running_engine: vehicle.running, gear: vehicle.gear, pedal: +vehicle.pedal.toFixed(3),
      engagement: +vehicle.engagement.toFixed(3), clutchTemp: +vehicle.clutchTemp.toFixed(1),
      stalls: vehicle.stalls, grinds: vehicle.grinds, slopeDeg: +(vehicle.slope * 180 / Math.PI).toFixed(1),
      surface: vehicle.surface, step: game.director ? game.director.step : null,
      gate: game.director ? game.director.gateIdx : null, lap: game.director ? game.director.lap : null,
      elapsed: +game.elapsed.toFixed(1),
      coach: coach.snapshot(),
      rival: rival ? {
        x: +rival.x.toFixed(2), z: +rival.z.toFixed(2), v: +rival.v.toFixed(2),
        travel: +rival.travel.toFixed(1), pace: game.director && game.director.pace !== undefined ? +game.director.pace.toFixed(3) : null
      } : null,
      battle: game.director && game.director.raceDistance ? {
        playerDist: +game.director.playerDist.toFixed(1), rivalTravel: +rival.travel.toFixed(1),
        raceDistance: +game.director.raceDistance.toFixed(1), finished: game.director.finished,
        win: game.director.win, margin: game.director.margin, raceTime: +(game.director.raceTime || 0).toFixed(1),
        quoteKey: game.director.quoteKey || null, pace: +(game.director.pace || 0).toFixed(3),
        boost: +(game.director.boost || 0).toFixed(2)
      } : null,
      prevRun: game.prevRun,
      errors: (window.__pageErrors || []).slice(0, 8)
    })
  };
}

function updateCoachButtons() {
  const on = coach && coach.enabled;
  const label = t(on ? 'coachOn' : 'coachOff');
  const mc = $('btnMenuCoach');
  if (mc) mc.textContent = label;
  const bc = $('btnCoach');
  if (bc) {
    bc.textContent = on ? '🤖' : '💤';
    bc.classList.toggle('off', !on);
    bc.title = t('coachTitle');
    bc.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

function setCoachEnabled(on) {
  coach.setEnabled(!!on);
  save('mcd.coachOn', !!on);
  updateCoachButtons();
  if (!on) hud.clearAi();
  hud.toast(t(on ? 'coachOn' : 'coachOff'), on ? 'good' : '');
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

  // previous completed run of this mode (baseline for before/after comparison)
  const hist = loadHistory(course.id);
  game.prevRun = hist.length ? hist[hist.length - 1] : null;
  game.reportPrev = game.prevRun;

  coach.reset(course);
  hud.clearAi();
  hud.setBattleVisible(false);

  // AI rival exists only on the battle circuit
  if (course.id === 'battle') {
    rival = new Rival(world.terrain, course);
    world.setRivalVisible(true);
    world.updateRival(rival.getState(), 0);
  } else {
    rival = null;
    world.setRivalVisible(false);
  }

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
  $('report').classList.add('is-hidden');
  game.report = false;
  game.lastBattle = null;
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
  game.report = false;
  game.inMenu = true;
  $('pause').classList.add('is-hidden');
  $('report').classList.add('is-hidden');
  $('menu').classList.remove('is-hidden');
  hud.hide();
  hud.setBattleVisible(false);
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
  updateCoachButtons();
  hud.setMode(world.course);
  if (world.course && world.course.id === 'battle') hud.setBattleVisible(true);
  if (game.director && game.director.refresh) game.director.refresh();
  hud.aiRelang((key, vars) => coach.relang({ key, vars }));
  hud.refreshAiLabel();
  if (game.report) renderReportOverlay();
  if (game.paused) refreshPauseReport();
}

function togglePause(force) {
  if (!game.running || game.report) return;
  game.paused = force === undefined ? !game.paused : force;
  $('pause').classList.toggle('is-hidden', !game.paused);
  if (game.paused) {
    hud.clearMessage();
    refreshPauseReport();
  } else {
    last = performance.now();
  }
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
  if (course.id === 'battle') return makeBattleDirector(course);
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
    reportTimer: 0,
    setup() { this.showStep(); },
    refresh() { if (!this.done) this.showStep(); else hud.clearObjective(); },
    showStep() {
      const s = steps[this.step];
      hud.setObjective(this.step + 1, steps.length, s.title, s.desc, 0);
      hud.objectivePanel.classList.remove('done');
    },
    tickReport(dt) {
      if (this.reportTimer > 0) {
        this.reportTimer -= dt;
        if (this.reportTimer <= 0) {
          const total = Math.round(game.elapsed * 10) / 10;
          completeRun('master', total);
          openReport({});
        }
      }
    },
    update(dt, v) {
      if (this.done) { this.tickReport(dt); return; }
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
            this.reportTimer = 1.6;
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
    reportTimer: 0,
    pendingLap: 0,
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
      if (this.reportTimer > 0) {
        this.reportTimer -= dt;
        if (this.reportTimer <= 0) {
          const lap = this.pendingLap;
          completeRun('touge', lap);
          openReport({});
          // next lap's report compares against the lap just finished
          game.prevRun = loadHistory('touge').slice(-1)[0];
        }
      }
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
          this.pendingLap = lap;
          this.reportTimer = 1.6;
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
   AI Rival Battle director — adaptive rival + memory of your weak spots
   ===================================================================== */
function makeBattleDirector(course) {
  const L = rival.L;
  const p0 = rival.progressAt(course.spawn.x, course.spawn.z);
  const startP = rival.progressAt(course.startLine.x, course.startLine.z);
  let toLine = startP - p0;
  if (toLine < 0) toLine += L;
  const raceDistance = toLine + L;       // grid → start line → one full lap
  rival.reset(p0, 2.4);

  const mem = loadRivalMemory();
  const memAggro = mem
    ? Math.min(0.06, (mem.stalls || 0) * 0.02 + (mem.grinds || 0) * 0.015 + (mem.rollbacks || 0) * 0.02 + (mem.lateShifts || 0) * 0.01)
    : 0;
  const basePace = 0.86 + memAggro;

  const d = {
    step: 0, gateIdx: 0, lap: 0,
    L, p0, raceDistance, toLine,
    playerDist: 0, lastP: null,
    t: 0, raceTime: 0,
    pace: 0, boost: 0,
    playerAhead: false, lastOvertakeAt: -9,
    nextGapRadioAt: 9, openingDone: false,
    finished: false, win: null, margin: 0, quoteKey: null, resultOpened: false, finishTimer: 0,
    memory: mem, basePace, memAggro,
    seen: { hints: 0, rollbacks: 0, bites: 0, exits: 0, smooth: 0, over: 0 },
    setup() { this.refresh(); },
    refresh() {
      hud.setObjective(1, 1, 'objBattle', 'objBattleDesc', clamp(this.playerDist / raceDistance, 0, 1));
      hud.setStats({ time: '0.0s', best: game.best.battle ? `${game.best.battle.toFixed(1)}s` : '--', top: '0', shift: '--' });
      hud.setBattleVisible(true);
    },
    onVehicleEvent(ev) {
      if (this.finished || !ev) return;
      if (ev.type === 'stall') {
        this.boost = Math.min(1, this.boost + 0.30);
        coach.radio('rvStall', {}, 'rival', { prio: 2, cd: 7, dur: 3.0 });
      } else if (ev.type === 'grind') {
        this.boost = Math.min(1, this.boost + 0.20);
        coach.radio('rvGrind', {}, 'rival', { prio: 2, cd: 7, dur: 3.0 });
      } else if (ev.type === 'shiftQuality') {
        if (ev.q >= 1) {
          this.boost = Math.min(1, this.boost + 0.03);
          coach.radio('rvShiftGood', {}, 'rival', { prio: 1, cd: 12, dur: 2.8 });
        } else if (ev.q < 0.7) {
          this.boost = Math.min(1, this.boost + 0.10);
          coach.radio('rvBadShift', {}, 'rival', { prio: 2, cd: 7, dur: 2.8 });
        }
      }
    },
    update(dt, v) {
      this.t += dt;

      // ---- player progress along the loop (wrap aware) ----
      const p = rival.progressAt(v.x, v.z);
      if (this.lastP === null) this.lastP = p;
      let delta = p - this.lastP;
      if (delta < -L / 2) delta += L;
      else if (delta > L / 2) delta -= L;
      this.lastP = p;
      if (Math.abs(delta) < 30) this.playerDist += delta;
      if (this.playerDist < -2) this.playerDist = -2;

      const gap = this.playerDist - rival.travel;   // + = player ahead
      if (!this.finished) this.raceTime += dt;

      // ---- adaptive pace: chase when behind, ease when far ahead, push on mistakes ----
      if (!this.finished) {
        const launch = clamp((this.t - 0.7) / 0.8, 0, 1);   // small grid delay = fair vs manual launch
        let paceT = basePace;
        if (gap > 0) paceT = basePace + clamp(gap / 25, 0, 1) * 0.14;
        else if (gap < -6) paceT = basePace - clamp((-gap - 6) / 26, 0, 1) * 0.62;
        paceT = clamp(paceT + this.boost * 0.14, 0.22, 1.02);
        this.pace += (paceT - this.pace) * Math.min(1, dt * 1.1);
        this.boost = Math.max(0, this.boost - dt * 0.045);

        // pressure: closing right behind the player → move off the line to pull alongside
        const near = gap < 0 && gap > -12;
        rival.update(dt, this.pace * launch, near ? -rival.offset * 0.5 : 0);
        world.updateRival(rival.getState(), dt);

        // ---- live weak-spot detection → memory + pressure + radio ----
        const cs = coach.stats;
        if (cs.upshiftHints > this.seen.hints) {
          this.seen.hints = cs.upshiftHints;
          this.boost = Math.min(1, this.boost + 0.10);
          coach.radio('rvLateShift', { gear: v.gear }, 'rival', { prio: 1, cd: 9, dur: 3.0 });
        }
        if (cs.rollbacks > this.seen.rollbacks) {
          this.seen.rollbacks = cs.rollbacks;
          this.boost = Math.min(1, this.boost + 0.12);
          coach.radio('rvHillLive', {}, 'rival', { prio: 1, cd: 8, dur: 3.0 });
        }
        if (cs.longBiteEvents > this.seen.bites) {
          this.seen.bites = cs.longBiteEvents;
          this.boost = Math.min(1, this.boost + 0.06);
        }
        if (cs.overheatEvents > this.seen.over) {
          this.seen.over = cs.overheatEvents;
          coach.radio('rvOverheat', {}, 'rival', { prio: 1, cd: 12, dur: 2.8 });
        }
        if (cs.cornerExits > this.seen.exits) {
          this.seen.exits = cs.cornerExits;
          this.boost = Math.min(1, this.boost + 0.03);
          coach.radio('rvCornerExit', {}, 'rival', { prio: 1, cd: 14, dur: 2.6 });
        }
        if (cs.smoothLaunches > this.seen.smooth) {
          this.seen.smooth = cs.smoothLaunches;
          coach.radio('rvHalfPraise', {}, 'rival', { prio: 1, cd: 16, dur: 2.8 });
        }

        // ---- overtakes (with hysteresis) ----
        if (!this.playerAhead && gap > 2.5 && this.t > 2) {
          this.playerAhead = true;
          this.boost = Math.min(1, this.boost + 0.08);
          coach.radio('rvOvertakePlayer', {}, 'rival', { prio: 1, cd: 6, dur: 2.8 });
        } else if (this.playerAhead && gap < -2.0) {
          this.playerAhead = false;
          coach.radio('rvOvertakeRival', {}, 'rival', { prio: 1, cd: 6, dur: 2.8 });
        }

        // ---- opening line uses the memory of your previous run ----
        if (!this.openingDone && this.t > 1.7) {
          this.openingDone = true;
          const m = this.memory;
          if (m && (m.rollbacks || 0) > 0) coach.radio('rvMemHill', {}, 'rival', { prio: 2, cd: 99, dur: 3.2 });
          else if (m && ((m.lateShifts || 0) > 0 || (m.badShifts || 0) > 0)) coach.radio('rvMemLateShift', {}, 'rival', { prio: 2, cd: 99, dur: 3.2 });
          else if (m && (m.stalls || 0) > 0) coach.radio('rvMemStall', {}, 'rival', { prio: 2, cd: 99, dur: 3.2 });
          else if (m && (m.grinds || 0) > 0) coach.radio('rvMemGrind', {}, 'rival', { prio: 2, cd: 99, dur: 3.2 });
          else if (m && m.lapTime) coach.radio('rvMemTime', { time: Number(m.lapTime).toFixed(1) }, 'rival', { prio: 2, cd: 99, dur: 3.2 });
          else coach.radio('rvStart', {}, 'rival', { prio: 2, cd: 99, dur: 3.0 });
        }
        if (this.t > this.nextGapRadioAt) {
          this.nextGapRadioAt = this.t + 12;
          if (gap > 24) coach.radio('rvChase', {}, 'rival', { prio: 1, cd: 11, dur: 2.8 });
          else if (gap < -24) coach.radio('rvFarAhead', {}, 'rival', { prio: 1, cd: 11, dur: 2.8 });
        }
      }

      // ---- finish line ----
      const pFin = this.playerDist >= raceDistance;
      const rFin = rival.travel >= raceDistance;
      if (!this.finished && (pFin || rFin)) {
        this.finished = true;
        this.win = pFin && !rFin ? true : pFin && rFin ? (this.playerDist - raceDistance) >= (rival.travel - raceDistance) : false;
        if (this.win) {
          this.margin = Math.max(0.1, (raceDistance - rival.travel) / Math.max(rival.v, 8));
        } else {
          this.margin = Math.max(0.1, (raceDistance - this.playerDist) / Math.max(Math.abs(v.vx), 8));
        }
        this.margin = Math.round(this.margin * 10) / 10;
        const st = coach.stats;
        let weakness = 'Clean';
        if (st.stalls > 0) weakness = 'Stall';
        else if (st.rollbacks > 0) weakness = 'Hill';
        else if (st.upshiftHints > 0 || st.badShifts > 0) weakness = 'Shift';
        this.quoteKey = (this.win ? 'rvWin' : 'rvLose') + weakness;
        this.finishTimer = 1.5;
        coach.radio(this.win ? 'rvFinishPlayer' : 'rvFinishRival', {}, 'rival', { prio: 2, cd: 99, dur: 2.4 });
        if (this.win && (!game.best.battle || this.raceTime < game.best.battle)) {
          game.best.battle = this.raceTime;
          save('mcd.best.battle', this.raceTime);
        }
      }

      if (this.finished) {
        rival.coast(dt);
        world.updateRival(rival.getState(), dt);
        if (!this.resultOpened) {
          this.finishTimer -= dt;
          if (this.finishTimer <= 0) {
            this.resultOpened = true;
            const raceT = Math.round(this.raceTime * 10) / 10;
            coach.setLapTime(raceT);
            completeRun('battle', raceT);
            // remember this run's weak spots for the next battle
            saveRivalMemory({
              stalls: coach.stats.stalls, grinds: coach.stats.grinds,
              rollbacks: coach.stats.rollbacks, lateShifts: coach.stats.upshiftHints,
              badShifts: coach.stats.badShifts, lapTime: raceT, win: this.win
            });
            openReport({ battle: { win: this.win, margin: this.margin.toFixed(1), quoteKey: this.quoteKey, quoteVars: {} } });
          }
        }
      }

      // ---- HUD ----
      hud.objProgress.style.width = `${Math.round(clamp(this.playerDist / raceDistance, 0, 1) * 100)}%`;
      hud.updateBattle({ gap, pFrac: this.playerDist / raceDistance, rFrac: rival.travel / raceDistance });
      hud.setStats({
        time: `${this.raceTime.toFixed(1)}s`,
        best: game.best.battle ? `${game.best.battle.toFixed(1)}s` : '--',
        top: `${Math.round(game.topSpeed)}`,
        shift: v.shiftAccuracy !== null && v.shiftAccuracy !== undefined ? `${Math.round(v.shiftAccuracy * 100)}%` : '--'
      });
    }
  };
  d.setup();
  return d;
}

/* =====================================================================
   loop
   ===================================================================== */
function handleEvents() {
  if (!vehicle.events.length) return;
  for (const ev of vehicle.events) {
    coach.vehicleEvent(ev, vehicle);
    if (game.director && game.director.onVehicleEvent) game.director.onVehicleEvent(ev);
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
    if (fps < 42 && perf.level < 2 && !game.report) { perf.level++; world.setQuality(perf.level); }
    perf.acc = 0; perf.frames = 0;
  }

  const halted = game.paused || game.report;
  const st = game.running && !halted ? input.update(dt) : { throttle: 0, brake: 1, pedal: 1, steer: 0, handbrake: 1 };

  if (!halted) {
    vehicle.step(dt, st, world.terrain);
    handleEvents();
    checkOverheat();
    if (game.running) {
      game.elapsed += dt;
      game.topSpeed = Math.max(game.topSpeed, vehicle.speedKmh);
      coach.update(dt, vehicle);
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
