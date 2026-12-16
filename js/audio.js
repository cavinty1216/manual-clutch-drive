/* =====================================================================
   CarAudio — Web Audio API only (no external audio files)
   engine / clutch slip / gear grind / starter / stall / tyre skid / wind
   ===================================================================== */
export class CarAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
    this.lastEvent = 0;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0.0;
    this.master.connect(ctx.destination);

    // ---------- shared noise buffer ----------
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    // ---------- engine ----------
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineFilter.Q.value = 0.7;
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.osc = [];
    const specs = [
      { type: 'sawtooth', mul: 1.0, gain: 0.55 },
      { type: 'sawtooth', mul: 2.01, gain: 0.22 },
      { type: 'square', mul: 0.5, gain: 0.20 },
      { type: 'sine', mul: 3.0, gain: 0.10 }
    ];
    specs.forEach((s) => {
      const o = ctx.createOscillator();
      o.type = s.type;
      o.frequency.value = 40;
      const g = ctx.createGain();
      g.gain.value = s.gain;
      o.connect(g); g.connect(this.engineFilter);
      o.start();
      this.osc.push({ o, g, mul: s.mul });
    });

    // exhaust grit (noise into the engine filter)
    const grit = ctx.createBufferSource();
    grit.buffer = buf; grit.loop = true;
    const gritFilter = ctx.createBiquadFilter();
    gritFilter.type = 'bandpass'; gritFilter.frequency.value = 220; gritFilter.Q.value = 0.8;
    this.gritGain = ctx.createGain();
    this.gritGain.gain.value = 0.0;
    grit.connect(gritFilter); gritFilter.connect(this.gritGain); this.gritGain.connect(this.engineGain);
    grit.start();

    // ---------- clutch slip ----------
    this.slipSrc = ctx.createBufferSource();
    this.slipSrc.buffer = buf; this.slipSrc.loop = true;
    const slipFilter = ctx.createBiquadFilter();
    slipFilter.type = 'bandpass'; slipFilter.frequency.value = 1500; slipFilter.Q.value = 1.6;
    this.slipGain = ctx.createGain(); this.slipGain.gain.value = 0;
    this.slipSrc.connect(slipFilter); slipFilter.connect(this.slipGain); this.slipGain.connect(this.master);
    this.slipSrc.start();

    // ---------- tyre skid ----------
    this.skidSrc = ctx.createBufferSource();
    this.skidSrc.buffer = buf; this.skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass'; skidFilter.frequency.value = 900; skidFilter.Q.value = 2.4;
    this.skidGain = ctx.createGain(); this.skidGain.gain.value = 0;
    this.skidSrc.connect(skidFilter); skidFilter.connect(this.skidGain); this.skidGain.connect(this.master);
    this.skidSrc.start();

    // ---------- wind ----------
    this.windSrc = ctx.createBufferSource();
    this.windSrc.buffer = buf; this.windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 520;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windSrc.connect(windFilter); windFilter.connect(this.windGain); this.windGain.connect(this.master);
    this.windSrc.start();

    // ---------- starter motor ----------
    this.starterOsc = ctx.createOscillator();
    this.starterOsc.type = 'sawtooth';
    this.starterOsc.frequency.value = 90;
    const stFilter = ctx.createBiquadFilter();
    stFilter.type = 'lowpass'; stFilter.frequency.value = 900;
    this.starterGain = ctx.createGain(); this.starterGain.gain.value = 0;
    this.starterOsc.connect(stFilter); stFilter.connect(this.starterGain); this.starterGain.connect(this.master);
    this.starterOsc.start();

    this.ready = true;
    this.resume();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setEnabled(v) {
    this.enabled = !!v;
    if (this.master) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0.0, this.ctx.currentTime, 0.05);
    }
  }

  toggle() { this.setEnabled(!this.enabled); return this.enabled; }

  /* full engine + running state, called every frame */
  update(s, dt) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = 0.045;

    const rpm = Math.max(0, s.rpm || 0);
    const firing = Math.max(12, rpm / 60 * 2.0); // 4-cyl-ish firing frequency

    this.osc.forEach(({ o, mul }) => {
      const f = Math.max(8, firing * mul);
      o.frequency.setTargetAtTime(f, now, tc);
    });

    const running = !!s.running;
    const load = running ? 0.35 + 0.65 * (s.throttle || 0) : 0;
    const revAmt = Math.min(1, rpm / 6800);
    const base = running ? (0.10 + revAmt * 0.24 + (s.throttle || 0) * 0.12) : 0.0;

    this.engineGain.gain.setTargetAtTime(base, now, tc);
    this.engineFilter.frequency.setTargetAtTime(
      420 + rpm * 0.30 + (s.throttle || 0) * 1600 + revAmt * 900, now, tc
    );
    this.gritGain.gain.setTargetAtTime(running ? 0.05 + (s.throttle || 0) * 0.16 : 0, now, tc);

    // clutch slip
    const slipPower = s.slipPower || 0;           // watts
    const slipAmt = Math.min(1, slipPower / 22000);
    this.slipGain.gain.setTargetAtTime(slipAmt * 0.30, now, 0.03);

    // wheelspin / skid
    const skid = Math.min(1, (s.wheelSpin || 0) * 0.7 + Math.abs(s.lateral || 0) * 0.06);
    this.skidGain.gain.setTargetAtTime(skid * 0.22, now, 0.05);

    // wind
    const spd = Math.abs(s.speed || 0);
    this.windGain.gain.setTargetAtTime(Math.min(0.14, spd * 0.0045), now, 0.08);
  }

  /* one-shot sounds */
  play(type, intensity = 1) {
    if (!this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastEvent = now;

    if (type === 'starter') {
      this.starterGain.gain.cancelScheduledValues(now);
      this.starterGain.gain.setValueAtTime(0.0, now);
      this.starterGain.gain.linearRampToValueAtTime(0.16, now + 0.06);
      this.starterGain.gain.setValueAtTime(0.16, now + 0.45);
      this.starterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      this.starterOsc.frequency.cancelScheduledValues(now);
      this.starterOsc.frequency.setValueAtTime(80, now);
      this.starterOsc.frequency.linearRampToValueAtTime(150, now + 0.55);
      this.starterOsc.frequency.linearRampToValueAtTime(110, now + 0.8);
      return;
    }

    if (type === 'ignite') {
      // catch + rev blip
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      o.connect(f); f.connect(g); g.connect(this.master);
      o.frequency.setValueAtTime(45, now);
      o.frequency.linearRampToValueAtTime(120, now + 0.35);
      o.frequency.linearRampToValueAtTime(90, now + 0.7);
      g.gain.linearRampToValueAtTime(0.22, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      o.start(now); o.stop(now + 0.9);
      return;
    }

    if (type === 'stall') {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      o.frequency.setValueAtTime(90, now);
      o.frequency.exponentialRampToValueAtTime(28, now + 0.45);
      g.gain.linearRampToValueAtTime(0.4, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.65);
      this._noiseBurst(now, 0.14, 260, 0.18);
      return;
    }

    if (type === 'grind') {
      // rapid ratcheting noise = gear teeth
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 2.2;
      const g = ctx.createGain(); g.gain.value = 0;
      const dur = 0.34;
      src.connect(bp); bp.connect(g); g.connect(this.master);
      // amplitude gate
      const steps = 14;
      g.gain.setValueAtTime(0.001, now);
      for (let i = 0; i < steps; i++) {
        const tt = now + (i / steps) * dur;
        g.gain.linearRampToValueAtTime(i % 2 ? 0.02 : 0.30 * intensity, tt + 0.006);
      }
      g.gain.linearRampToValueAtTime(0.001, now + dur + 0.05);
      src.start(now); src.stop(now + dur + 0.08);
      return;
    }

    if (type === 'clunk') {
      const o = ctx.createOscillator(); o.type = 'triangle';
      const g = ctx.createGain(); g.gain.value = 0;
      o.frequency.setValueAtTime(70, now);
      o.frequency.exponentialRampToValueAtTime(38, now + 0.18);
      g.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.26);
      return;
    }

    if (type === 'beep') {
      const o = ctx.createOscillator(); o.type = 'square';
      const g = ctx.createGain(); g.gain.value = 0;
      o.frequency.value = 880;
      g.gain.linearRampToValueAtTime(0.06, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.18);
      return;
    }

    if (type === 'ding') {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      o.frequency.setValueAtTime(1320, now);
      g.gain.linearRampToValueAtTime(0.10, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.55);
      return;
    }
  }

  _noiseBurst(now, dur, freq, gain) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(now); src.stop(now + dur + 0.02);
  }
}
