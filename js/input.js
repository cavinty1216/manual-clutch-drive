/* =====================================================================
   Input — keyboard + multi-touch (analog clutch slider, pedals,
   H-pattern shifter, steering buttons, handbrake, ignition)
   ===================================================================== */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Input {
  constructor(handlers = {}) {
    this.h = handlers;
    this.state = { throttle: 0, brake: 0, pedal: 1, steer: 0, handbrake: 0 };
    this.pedalTarget = 1;
    this.pedalDirect = false;
    this.clutchKey = false;
    this.halfKey = false;
    this.steerTarget = 0;
    this.keys = new Set();
    this.virtual = null;      // test hook: { throttle, brake, pedal, steer, handbrake }
    this.ebrakeToggle = 0;
    this.enabled = true;
    this._bindKeyboard();
    this._bindTouch();
  }

  /* ------------------------- keyboard ------------------------- */
  _bindKeyboard() {
    const stop = (e) => { if (e.target && /input|textarea/i.test(e.target.tagName)) return; };

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      stop(e);
      const code = e.code;
      if (this.keys.has(code)) { if (code === 'Space') e.preventDefault(); return; }
      this.keys.add(code);

      // steering is polled from this.keys each frame
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC' || code === 'Space') {
        this.clutchKey = true;
        this._pedalFromKeys();
        if (code === 'Space') e.preventDefault();
      } else if (code === 'KeyZ') {
        this.halfKey = true;
        this._pedalFromKeys();
      } else if (/^Digit[1-6]$/.test(code)) {
        this.h.onGear && this.h.onGear(Number(code.slice(5)));
      } else if (code === 'KeyR') {
        this.h.onGear && this.h.onGear(-1);
      } else if (code === 'Digit0' || code === 'KeyN') {
        this.h.onGear && this.h.onGear(0);
      } else if (code === 'KeyB') {
        this.ebrakeToggle = this.ebrakeToggle > 0.5 ? 0 : 1;
        this.h.onEbrake && this.h.onEbrake(this.ebrakeToggle);
      } else if (code === 'KeyI' || code === 'Enter') {
        this.h.onIgnition && this.h.onIgnition();
      } else if (code === 'KeyV') {
        this.h.onCamera && this.h.onCamera();
      } else if (code === 'KeyM') {
        this.h.onMute && this.h.onMute();
      } else if (code === 'KeyL') {
        this.h.onLang && this.h.onLang();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.h.onPause && this.h.onPause();
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys.delete(code);
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC' || code === 'Space') {
        this.clutchKey = false;
        this._pedalFromKeys();
      } else if (code === 'KeyZ') {
        this.halfKey = false;
        this._pedalFromKeys();
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.clutchKey = false; this.halfKey = false;
      this._pedalFromKeys();
      this.state.throttle = 0; this.state.brake = 0;
      this.steerTarget = 0;
    });
  }

  _pedalFromKeys() {
    this.pedalDirect = false;
    if (this.clutchKey) this.pedalTarget = 1;
    else if (this.halfKey) this.pedalTarget = 0.47;
    else this.pedalTarget = 0;
  }

  /* --------------------------- touch --------------------------- */
  _bindTouch() {
    const $ = (id) => document.getElementById(id);

    // ---- analog clutch slider ----
    const slider = $('clutchSlider');
    if (slider) {
      let activeId = null;
      const apply = (e) => {
        const r = slider.getBoundingClientRect();
        const t = clamp((e.clientY - r.top) / r.height, 0, 1);
        this.pedalDirect = true;
        this.state.pedal = t;
        this.pedalTarget = t;
      };
      slider.addEventListener('pointerdown', (e) => {
        activeId = e.pointerId;
        slider.setPointerCapture(e.pointerId);
        apply(e);
        e.preventDefault();
      });
      slider.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        apply(e);
        e.preventDefault();
      });
      const end = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        try { slider.releasePointerCapture(e.pointerId); } catch (_) {}
      };
      slider.addEventListener('pointerup', end);
      slider.addEventListener('pointercancel', end);
    }

    // ---- steering buttons ----
    const bindHold = (el, onDown, onUp) => {
      if (!el) return;
      let id = null;
      el.addEventListener('pointerdown', (e) => {
        id = e.pointerId;
        el.setPointerCapture(e.pointerId);
        el.classList.add('active');
        onDown(e);
        e.preventDefault();
      });
      const up = (e) => {
        if (id !== null && e.pointerId !== id) return;
        id = null;
        el.classList.remove('active');
        onUp(e);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', (e) => { if (id === null) el.classList.remove('active'); });
    };
    bindHold($('steerLeft'), () => { this.steerTarget = -1; }, () => { this.steerTarget = 0; });
    bindHold($('steerRight'), () => { this.steerTarget = 1; }, () => { this.steerTarget = 0; });

    // ---- pedals ----
    const gas = $('pedalGas'), brake = $('pedalBrake');
    bindHold(gas, () => { this._touchGas = 1; gas.classList.add('active'); }, () => { this._touchGas = 0; gas.classList.remove('active'); });
    bindHold(brake, () => { this._touchBrake = 1; brake.classList.add('active'); }, () => { this._touchBrake = 0; brake.classList.remove('active'); });
    this._touchGas = 0; this._touchBrake = 0;

    // ---- E-brake toggle ----
    const eb = $('ebrakeBtn');
    if (eb) {
      eb.addEventListener('click', () => {
        this.ebrakeToggle = this.ebrakeToggle > 0.5 ? 0 : 1;
        eb.classList.toggle('active', this.ebrakeToggle > 0.5);
        this.h.onEbrake && this.h.onEbrake(this.ebrakeToggle);
      });
    }

    // ---- ignition ----
    const ig = $('ignBtn');
    if (ig) ig.addEventListener('click', () => { this.h.onIgnition && this.h.onIgnition(); });

    // ---- H-pattern shifter ----
    document.querySelectorAll('.sg').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = Number(btn.dataset.gear);
        this.h.onGear && this.h.onGear(g);
      });
    });
  }

  /* --------------------------- per frame --------------------------- */
  update(dt) {
    const k = this.keys;
    const kThrottle = (k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0;
    const kBrake = (k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0;
    const kLeft = (k.has('KeyA') || k.has('ArrowLeft')) ? 1 : 0;
    const kRight = (k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0;

    // virtual override (automated verification)
    if (this.virtual) {
      const v = this.virtual;
      this.state.throttle = v.throttle !== undefined ? v.throttle : this.state.throttle;
      this.state.brake = v.brake !== undefined ? v.brake : this.state.brake;
      this.state.pedal = v.pedal !== undefined ? v.pedal : this.state.pedal;
      this.state.handbrake = v.handbrake !== undefined ? v.handbrake : this.state.handbrake;
      if (v.steer !== undefined) { this.steerTarget = v.steer; this.state.steer = v.steer; }
      return this.state;
    }

    this.state.throttle = clamp(kThrottle || this._touchGas, 0, 1);
    this.state.brake = clamp(kBrake || this._touchBrake, 0, 1);

    // clutch pedal motion
    if (!this.pedalDirect) {
      const rate = this.pedalTarget > this.state.pedal ? 7.0 : 1.15;   // press fast, release slow
      this.state.pedal += clamp(this.pedalTarget - this.state.pedal, -rate * dt, rate * dt);
      this.state.pedal = clamp(this.state.pedal, 0, 1);
    }

    // steering ramp
    let target = this.steerTarget;
    if (kLeft || kRight) target = (kRight - kLeft);
    const cur = this.state.steer;
    const rate = Math.abs(target) > Math.abs(cur) && Math.sign(target) === Math.sign(cur) ? 3.6 : 4.6;
    if (Math.abs(target - cur) < rate * dt) this.state.steer = target;
    else this.state.steer = cur + Math.sign(target - cur) * rate * dt;
    this.state.steer = clamp(this.state.steer, -1, 1);

    this.state.handbrake = this.ebrakeToggle > 0.5 ? 1 : 0;
    return this.state;
  }

  setVirtual(v) { this.virtual = v; }

  markShift(gear) {
    document.querySelectorAll('.sg').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.gear) === Number(gear));
    });
  }
}
