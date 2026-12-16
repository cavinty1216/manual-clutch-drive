/* =====================================================================
   AI Coach — real-time telemetry analyst & radio coach
   Watches clutch bite-point feel, hill rolling, rev-match quality,
   grinding / stalls / overheat and corner exits, then talks to the
   driver through ONE serialized AI radio line (coach or rival).
   Also builds the driving report + before/after run comparison.
   ===================================================================== */
import { t } from './i18n.js?v=21';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const BITE_PEDAL = 50;      // recommended pedal position (%) in the bite zone

function freshStats() {
  return {
    distance: 0, maxTemp: 28, maxSlope: 0,
    stalls: 0, grinds: 0, kicks: 0,
    shifts: 0, shiftQSum: 0, perfectShifts: 0, goodShifts: 0, badShifts: 0,
    launches: 0, smoothLaunches: 0,
    rollbacks: 0, maxRollback: 0, hillStarts: 0,
    longBiteEvents: 0, overheatEvents: 0,
    cornerExits: 0, offTrackTime: 0, lugEvents: 0, upshiftHints: 0,
    cornerTooFast: 0
  };
}

export class Coach {
  constructor(opts = {}) {
    this.onSay = opts.onSay || (() => {});
    this.enabled = opts.enabled !== false;
    this.t = 0;
    this.course = null;
    this.queue = [];
    this._cd = {};
    this._nextAt = 0;
    this._busyUntil = -1;
    this.log = [];                                  // last radio messages (tests / debug)
    this.lastMsgs = { coach: null, rival: null };
    this.lastEvents = { smoothLaunch: -99, hillHold: -99, cornerExit: -99 };
    this.stats = freshStats();
    this.runResult = { lapTime: null, extra: null };
    this._s = {};
    this.reset(null);
  }

  reset(course) {
    this.course = course || null;
    this.t = 0;
    this.queue.length = 0;
    this._cd = {};
    this._nextAt = 0;
    this._busyUntil = -1;
    this.lastEvents = { smoothLaunch: -99, hillHold: -99, cornerExit: -99 };
    this.stats = freshStats();
    this.runResult = { lapTime: null, extra: null };
    this._distStart = null;
    this._s = {
      launch: null, rollingBack: false, hillEp: null,
      biteT: 0, biteWarned: false, overWarned: false, glazeWarned: false,
      prevSteer: 0, lastCornerExit: -9, offT: 0, tipShown: false
    };
  }

  setEnabled(on) { this.enabled = !!on; }
  setCourse(course) { this.course = course || null; }
  setLapTime(sec) { this.runResult.lapTime = sec; }

  /* ---------------- radio queue (one line at a time) ---------------- */
  _say(channel, key, vars, kind = '', opts = {}) {
    if (channel === 'coach' && !this.enabled) return;
    const cd = opts.cd !== undefined ? opts.cd : 5;
    const last = this._cd[channel + ':' + key];
    if (last !== undefined && this.t - last < cd) return;
    if (this.queue.some((q) => q.channel === channel && q.key === key)) return;
    this._cd[channel + ':' + key] = this.t;
    const item = {
      channel, key, vars: vars || {}, kind,
      prio: opts.prio || 1, dur: opts.dur || 3.4, at: this.t
    };
    if (this.queue.length >= 4) {
      // drop the newest lowest-priority line if this one does not beat it
      let worst = 0;
      for (let i = 1; i < this.queue.length; i++) if (this.queue[i].prio < this.queue[worst].prio) worst = i;
      if (this.queue[worst].prio >= item.prio) return;
      this.queue.splice(worst, 1);
    }
    let i = 0;
    while (i < this.queue.length && this.queue[i].prio >= item.prio) i++;
    this.queue.splice(i, 0, item);
  }

  /* coach line */
  say(key, vars, kind, opts) { this._say('coach', key, vars, kind, opts); }
  /* rival radio line (independent from the coach ON/OFF toggle) */
  radio(key, vars, kind = 'rival', opts) { this._say('rival', key, vars, kind, opts); }

  _flush() {
    if (!this.queue.length) return;
    if (this.t < this._nextAt) return;
    let idx = -1;
    for (let i = 0; i < this.queue.length; i++) {
      const q = this.queue[i];
      if (q.channel === 'coach' && !this.enabled) continue;
      // drop stale lines so the radio always talks about what is happening now
      if (this.t - q.at > 5.5) continue;
      idx = i; break;
    }
    if (idx < 0) { this.queue.length = 0; return; }
    const msg = this.queue.splice(idx, 1)[0];
    // strictly one line at a time: next one only after this line finishes
    this._nextAt = this.t + msg.dur + 0.3;
    this._busyUntil = this._nextAt;
    msg.text = t(msg.key, msg.vars);
    this.lastMsgs[msg.channel] = msg;
    this.log.push({ t: +this.t.toFixed(2), channel: msg.channel, key: msg.key, text: msg.text });
    if (this.log.length > 60) this.log.shift();
    this.onSay(msg);
  }

  /* true while an AI line is on screen (for clean-HUD checks) */
  get busy() { return this.t < this._busyUntil; }

  /* text for a stored message after a language switch */
  relang(msg) {
    if (!msg) return null;
    return t(msg.key, msg.vars);
  }

  /* ---------------- vehicle events ---------------- */
  vehicleEvent(ev, v) {
    if (!ev) return;
    const st = this.stats;
    const s = this._s;
    switch (ev.type) {
      case 'stall':
        st.stalls++;
        s.launch = null;
        this._say('coach', 'c_stall', { pedal: BITE_PEDAL }, 'warn', { prio: 2, cd: 2.2, dur: 3.8 });
        break;
      case 'grind':
        st.grinds++;
        this._say('coach', 'c_grind', {}, 'warn', { prio: 2, cd: 2.0, dur: 3.4 });
        break;
      case 'shiftQuality': {
        const q = ev.q || 0;
        st.shifts++;
        st.shiftQSum += q;
        if (q >= 1) st.perfectShifts++;
        if (q >= 0.7) st.goodShifts++; else st.badShifts++;
        const gear = v ? (v.gear === -1 ? 'R' : String(v.gear)) : '';
        if (q >= 1) this._say('coach', 'c_shiftPerfect', { gear }, 'good', { prio: 1, cd: 1.4, dur: 3.0 });
        else if (q >= 0.7) this._say('coach', 'c_shiftGood', { diff: Math.round(ev.diff || 0) }, '', { cd: 1.6, dur: 3.0 });
        else this._say('coach', 'c_shiftRough', { diff: Math.round(ev.diff || 0) }, 'bad', { prio: 1, cd: 2.0, dur: 3.4 });
        break;
      }
      case 'kick':
        st.kicks++;
        this._say('coach', 'c_wheelspin', {}, '', { cd: 5, dur: 3.0 });
        break;
      default:
    }
  }

  /* ---------------- per-frame analysis ---------------- */
  update(dt, v) {
    this.t += dt;
    const st = this.stats;
    const s = this._s;

    if (this._distStart === null) this._distStart = v.distance || 0;
    st.distance = Math.max(0, (v.distance || 0) - this._distStart);

    const spd = Math.abs(v.vx || 0);
    const kmh = v.speedKmh || 0;
    const slopeDeg = Math.abs(v.slope || 0) * 180 / Math.PI;
    const temp = v.clutchTemp || 28;
    st.maxTemp = Math.max(st.maxTemp, temp);
    st.maxSlope = Math.max(st.maxSlope, slopeDeg);

    // ---- first-start tip ----
    if (!s.tipShown && this.t > 1.2 && v.running && spd < 1 && v.gear === 0) {
      s.tipShown = true;
      this._say('coach', 'c_startTip', { pedal: BITE_PEDAL }, '', { cd: 999, dur: 4.4 });
    }

    // ---- launch phase (stall / half-clutch feel) ----
    if (s.launch) {
      if (!v.running || v.gear === 0) {
        s.launch = null;
      } else {
        if (v.pedal > 0.27 && v.pedal < 0.65 && (v.slipPower || 0) > 1200 && kmh < 6) s.launch.bite += dt;
        if (v.vx < -0.25) s.launch.rollback = Math.max(s.launch.rollback, -v.vx);
        if (kmh >= 20) {
          const L = s.launch;
          s.launch = null;
          st.launches++;
          if (L.rollback < 0.4 && L.bite > 0.2 && L.bite < 5.0) {
            st.smoothLaunches++;
            this.lastEvents.smoothLaunch = this.t;
            this._say('coach', 'c_launchSmooth', {}, 'good', { cd: 3.0, dur: 3.0 });
          }
        }
      }
    } else if (v.running && v.gear >= 1 && kmh < 1.0 && Math.abs(v.vx) < 0.3) {
      s.launch = { bite: 0, rollback: 0, t0: this.t };
    }

    // ---- hill rolling back ----
    const hill = slopeDeg > 5;
    if (hill && v.vx < -0.35 && v.running) {
      if (!s.rollingBack) {
        s.rollingBack = true;
        st.rollbacks++;
        this._say('coach', 'c_hillRollback', { deg: Math.round(slopeDeg), pedal: BITE_PEDAL }, 'warn', { prio: 2, cd: 2.8, dur: 3.8 });
      }
      st.maxRollback = Math.max(st.maxRollback, -v.vx);
    } else if (v.vx > 0.4) {
      s.rollingBack = false;
    }

    // ---- clean hill start ----
    if (hill && spd < 0.45 && v.running) {
      if (!s.hillEp) s.hillEp = { rolled: false };
    }
    if (s.hillEp) {
      if (v.vx < -0.35) s.hillEp.rolled = true;
      if (v.vx > 1.6) {
        if (!s.hillEp.rolled) {
          st.hillStarts++;
          this.lastEvents.hillHold = this.t;
          this._say('coach', 'c_hillHold', {}, 'good', { cd: 5, dur: 3.0 });
        }
        s.hillEp = null;
      } else if (!hill) {
        s.hillEp = null;
      }
    }

    // ---- holding the bite point too long (slip heat) ----
    const inBite = v.pedal > 0.26 && v.pedal < 0.66 && v.running && v.gear >= 1;
    if (inBite && spd < 6 && (v.slipPower || 0) > 3000) {
      s.biteT += dt;
      if (s.biteT > 1.7 && !s.biteWarned) {
        s.biteWarned = true;
        st.longBiteEvents++;
        this._say('coach', 'c_biteTooLong', { pedal: Math.round(v.pedal * 100) }, 'warn', { prio: 2, cd: 7, dur: 3.6 });
      }
    } else {
      s.biteT = Math.max(0, s.biteT - dt * 2);
      if (s.biteT < 0.2) s.biteWarned = false;
    }

    // ---- clutch overheat ----
    if (temp > 165 && !s.overWarned) {
      s.overWarned = true;
      st.overheatEvents++;
      this._say('coach', 'c_overheat', { temp: Math.round(temp) }, 'warn', { prio: 2, cd: 5, dur: 3.8 });
    }
    if (temp < 150) s.overWarned = false;
    if (temp > 250 && v.glaze < 0.9 && !s.glazeWarned) {
      s.glazeWarned = true;
      this._say('coach', 'c_glazed', {}, 'warn', { prio: 2, cd: 15, dur: 3.6 });
    }
    if (temp < 220) s.glazeWarned = false;

    // ---- rev limiter approaching (late upshift) ----
    if (v.running && v.rpm > 6600 && v.gear >= 1 && v.gear < 6 && v.throttle > 0.45 && v.pedal < 0.5) {
      const before = this._cd['coach:c_upshift'];
      if (before === undefined || this.t - before >= 5.5) {
        st.upshiftHints++;
        this._say('coach', 'c_upshift', { rpm: Math.round(v.rpm / 100) * 100, gear: v.gear + 1 }, 'warn', { prio: 1, cd: 5.5, dur: 2.8 });
      }
    }

    // ---- lugging the engine ----
    if (v.running && v.gear >= 2 && v.rpm < 1050 && v.throttle > 0.12 && kmh > 6 && v.pedal < 0.5) {
      const before = this._cd['coach:c_lugging'];
      if (before === undefined || this.t - before >= 6) {
        st.lugEvents++;
        this._say('coach', 'c_lugging', { gear: v.gear - 1 }, 'warn', { prio: 1, cd: 6, dur: 3.0 });
      }
    }

    // ---- corner entry / exit ----
    const steerAbs = Math.abs(v.steer || 0);
    if (steerAbs > 0.5 && spd > 15 && v.brake < 0.12 && v.throttle > 0.4) {
      const before = this._cd['coach:c_cornerTooFast'];
      if (before === undefined || this.t - before >= 8) {
        st.cornerTooFast++;
        this._say('coach', 'c_cornerTooFast', {}, 'warn', { cd: 8, dur: 3.0 });
      }
    }
    if (s.prevSteer > 0.35 && steerAbs < 0.16 && v.throttle > 0.6 && spd > 8 && v.running && this.t - s.lastCornerExit > 3) {
      s.lastCornerExit = this.t;
      st.cornerExits++;
      this.lastEvents.cornerExit = this.t;
      this._say('coach', 'c_cornerExit', {}, 'good', { cd: 9, dur: 2.8 });
    }
    s.prevSteer = steerAbs;

    // ---- off track ----
    if (v.surface === 'grass' && spd > 3) {
      s.offT += dt;
      if (s.offT > 0.8) {
        st.offTrackTime += dt;
        this._say('coach', 'c_offtrack', {}, 'warn', { cd: 8, dur: 2.8 });
      }
    } else {
      s.offT = 0;
    }

    this._flush();
  }

  /* ---------------- report ---------------- */
  report() {
    const st = this.stats;
    const driven = st.distance || 0;
    const warmup = driven < 15;

    let bite = 74
      + Math.min(18, st.smoothLaunches * 8)
      - st.stalls * 16
      - st.longBiteEvents * 6
      - st.kicks * 3
      - st.overheatEvents * 4;

    let shift;
    if (st.shifts > 0) {
      shift = (st.shiftQSum / st.shifts) * 100 + Math.min(5, st.perfectShifts * 1.5);
    } else {
      shift = 72;
    }
    shift = shift - st.grinds * 12 - st.lugEvents * 3 - st.upshiftHints * 2;

    let hill = 78 + st.hillStarts * 8 - st.rollbacks * 14 - Math.max(0, st.maxRollback - 1) * 4;

    if (warmup) { bite = 60; shift = 60; hill = 60; }
    bite = Math.round(clamp(bite, 20, 100));
    shift = Math.round(clamp(shift, 20, 100));
    hill = Math.round(clamp(hill, 20, 100));

    const overall = Math.round(bite * 0.42 + shift * 0.38 + hill * 0.20);
    const gradeOf = (n) => (n >= 90 ? 'S' : n >= 78 ? 'A' : n >= 65 ? 'B' : 'C');

    const shiftRate = st.shifts > 0 ? Math.round((st.goodShifts / st.shifts) * 100) : null;

    let rxKey = 'rx_allgood';
    if (warmup) rxKey = 'rx_warmup';
    else if (overall < 90) {
      const worst = Math.min(bite, shift, hill);
      if (bite === worst) rxKey = 'rx_bite';
      else if (shift === worst) rxKey = 'rx_shift';
      else rxKey = 'rx_hill';
    }

    return {
      warmup,
      driven: Math.round(driven),
      scores: { bite, shift, hill },
      grades: { bite: gradeOf(bite), shift: gradeOf(shift), hill: gradeOf(hill) },
      overall,
      grade: gradeOf(overall),
      rxKey,
      shiftRate,
      lapTime: this.runResult.lapTime,
      stats: Object.assign({}, st)
    };
  }

  /* compact record saved to run history (for the next run's before/after) */
  record(lapTime) {
    const r = this.report();
    const st = r.stats;
    return {
      ts: Date.now(),
      mode: this.course ? this.course.id : 'free',
      stalls: st.stalls,
      grinds: st.grinds,
      rollbacks: st.rollbacks,
      lateShifts: st.upshiftHints,
      badShifts: st.badShifts,
      goodShifts: st.goodShifts,
      shifts: st.shifts,
      shiftRate: r.shiftRate,
      lapTime: lapTime === undefined ? r.lapTime : lapTime,
      time: Math.round((this.t || 0) * 10) / 10,
      overall: r.overall,
      grade: r.grade,
      scores: r.scores
    };
  }

  /* live readout for HUD / tests */
  snapshot() {
    const r = this.report();
    return {
      enabled: this.enabled, busy: this.busy, t: +this.t.toFixed(2),
      overall: r.overall, grade: r.grade, scores: r.scores, grades: r.grades, warmup: r.warmup,
      shiftRate: r.shiftRate, lapTime: r.lapTime,
      last: this.lastMsgs.coach ? this.lastMsgs.coach.text : null,
      log: this.log.slice(-10)
    };
  }
}
