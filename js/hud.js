/* =====================================================================
   HUD — gauges, clutch bar, objectives, toasts
   ===================================================================== */
import { t, onLangChange } from './i18n.js?v=21';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const el = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.root = el('hud');
    this.needle = el('tachNeedle');
    this.rpmVal = el('rpmVal');
    this.speedVal = el('speedVal');
    this.gearVal = el('gearVal');
    this.clutchFill = el('clutchFill');
    this.biteMark = el('biteMark');
    this.clutchVal = el('clutchVal');
    this.engageVal = el('engageVal');
    this.tempFill = el('tempFill');
    this.tempVal = el('tempVal');
    this.lightIgn = el('lightIgn');
    this.lightOil = el('lightOil');
    this.lightOver = el('lightOver');
    this.lightSlip = el('lightSlip');
    this.revLimit = el('revLimit');
    this.slipGlow = el('slipGlow');
    this.objStep = el('objStep');
    this.objTitle = el('objTitle');
    this.objDesc = el('objDesc');
    this.objProgress = el('objProgress');
    this.objectivePanel = el('objectivePanel');
    this.modeBadge = el('modeBadge');
    this.centerMsg = el('centerMsg');
    this.toastEl = el('toast');
    this.speedNote = el('speedNote');
    this.stTime = el('stTime');
    this.stBest = el('stBest');
    this.stTop = el('stTop');
    this.stShift = el('stShift');
    this.tmSlope = el('tmSlope');
    this.tmTemp = el('tmTemp');
    this.tmStalls = el('tmStalls');
    this.tmGrind = el('tmGrind');
    this.csFill = el('csFill');
    this.csKnob = el('csKnob');
    this.csTag = el('csTag');
    this.clutchSlider = el('clutchSlider');
    this.aiBanner = el('aiBanner');
    this.aiAvatar = el('aiAvatar');
    this.aiLabel = el('aiLabel');
    this.aiMsg = el('aiMsg');
    this.battleBar = el('battleBar');
    this.bbGap = el('bbGap');
    this.bbRivalFill = el('bbRivalFill');
    this.bbPlayerFill = el('bbPlayerFill');
    this._ai = null;
    this.lastAi = null;
    this._msgTimer = 0;
    this._toastTimer = 0;
    this._lastGear = null;
    this._buildTach();
    onLangChange(() => { this._relangObjective(); });
  }

  _buildTach() {
    const g = el('tachTicks');
    if (!g) return;
    const cx = 110, cy = 112, r = 92;
    const polar = (v, rr) => {
      const a = Math.PI * (1 - v);
      return [cx + Math.cos(a) * rr, cy - Math.sin(a) * rr];
    };
    let html = '';
    for (let i = 0; i <= 8; i++) {
      const v = i / 8;
      const major = i % 1 === 0;
      const [x1, y1] = polar(v, r - 9);
      const [x2, y2] = polar(v, r - (i % 2 === 0 ? 18 : 14));
      html += `<line class="${i % 2 === 0 ? 'major' : ''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
      if (i % 2 === 0) {
        const [tx, ty] = polar(v, r - 30);
        html += `<text x="${tx.toFixed(1)}" y="${(ty + 3).toFixed(1)}">${i}</text>`;
      }
    }
    g.innerHTML = html;

    // red zone arc 6.55k -> 7.6k of 8000
    const red = el('tachRed');
    if (red) {
      const v0 = 6550 / 8000, v1 = 7600 / 8000;
      const p0 = polar(v0, r), p1 = polar(v1, r);
      red.setAttribute('d', `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A${r} ${r} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`);
    }
  }

  show() { this.root.classList.remove('is-hidden'); }
  hide() { this.root.classList.add('is-hidden'); }

  /* ---------- AI radio: ONE clean line at a time (coach or rival) ---------- */
  aiSay(msg) {
    if (!this.aiBanner) return;
    clearTimeout(this._aiHide);
    const ch = msg.channel === 'rival' ? 'rival' : 'coach';
    const txt = msg.text || t(msg.key, msg.vars);
    this._ai = { ch, text: txt, key: msg.key, vars: msg.vars || {}, kind: msg.kind || '', dur: msg.dur || 3.4, timer: msg.dur || 3.4, shown: -1 };
    this.aiBanner.className = `ai-banner show ${ch} ${msg.kind || ''}`;
    this.aiBanner.dataset.channel = ch;
    this.aiBanner.dataset.full = txt;
    if (this.aiAvatar) this.aiAvatar.textContent = ch === 'rival' ? '🏎️' : '🤖';
    if (this.aiLabel) this.aiLabel.textContent = t(ch === 'rival' ? 'aiRivalLabel' : 'aiCoachLabel');
    if (this.aiMsg) this.aiMsg.textContent = '';
    this.lastAi = { channel: ch, key: msg.key, text: txt, at: Date.now() };
  }

  clearAi() {
    this._ai = null;
    clearTimeout(this._aiHide);
    if (this.aiBanner) this.aiBanner.className = 'ai-banner';
    if (this.aiMsg) this.aiMsg.textContent = '';
  }

  /* re-translate the line that is currently on screen after a language switch */
  aiRelang(fn) {
    if (!this._ai) return;
    const txt = fn(this._ai.key, this._ai.vars);
    if (!txt) return;
    this._ai.text = txt;
    this._ai.shown = -1;
    if (this.aiBanner) this.aiBanner.dataset.full = txt;
  }

  refreshAiLabel() {
    if (this._ai && this.aiLabel) this.aiLabel.textContent = t(this._ai.ch === 'rival' ? 'aiRivalLabel' : 'aiCoachLabel');
  }

  setBattleVisible(on) {
    if (this.battleBar) this.battleBar.classList.toggle('is-hidden', !on);
  }

  updateBattle({ gap, pFrac, rFrac }) {
    if (!this.battleBar) return;
    if (this.bbGap) {
      const g = Math.abs(gap);
      this.bbGap.textContent = (gap >= 0 ? '▲ ' : '▼ ') + g.toFixed(1) + 'm';
      this.bbGap.className = gap >= 0 ? 'ahead' : 'behind';
    }
    if (this.bbRivalFill) this.bbRivalFill.style.width = `${clamp(rFrac, 0, 1) * 100}%`;
    if (this.bbPlayerFill) this.bbPlayerFill.style.width = `${clamp(pFrac, 0, 1) * 100}%`;
  }

  setMode(course) {
    this.modeBadge.textContent = t(course.nameKey);
    this.currentCourse = course;
  }

  setObjective(step, total, titleKey, descKey, progress, titleVars) {
    this._objKeys = { step, total, titleKey, descKey, titleVars };
    this.objStep.textContent = `${step} / ${total}`;
    this.objTitle.textContent = t(titleKey, titleVars);
    this.objDesc.textContent = descKey ? t(descKey) : '';
    this.objProgress.style.width = `${Math.round(clamp(progress, 0, 1) * 100)}%`;
    this.objectivePanel.classList.remove('done');
  }

  completeObjective() {
    this.objectivePanel.classList.add('done');
    this.objProgress.style.width = '100%';
  }

  clearObjective() {
    this._objKeys = null;
    this.objStep.textContent = '';
    this.objTitle.textContent = t('freeRoamHint');
    this.objDesc.textContent = '';
    this.objProgress.style.width = '0%';
    this.objectivePanel.classList.remove('done');
  }

  setStats({ time, best, top, shift }) {
    if (this.stTime && time !== undefined) this.stTime.textContent = time;
    if (this.stBest && best !== undefined) this.stBest.textContent = best;
    if (this.stTop && top !== undefined) this.stTop.textContent = top;
    if (this.stShift && shift !== undefined) this.stShift.textContent = shift;
  }

  message(text, kind = '', duration = 1.8) {
    this.centerMsg.textContent = text;
    this.centerMsg.className = 'center-msg show ' + kind;
    this._msgTimer = duration;
  }

  clearMessage() {
    this.centerMsg.className = 'center-msg';
    this._msgTimer = 0;
  }

  toast(text, kind = '') {
    this.toastEl.textContent = text;
    this.toastEl.className = 'toast show ' + kind;
    this._toastTimer = 2.4;
  }

  update(dt, v, extra = {}) {
    // AI radio line typewriter + auto hide
    if (this._ai) {
      const a = this._ai;
      a.timer -= dt;
      const p = clamp((a.dur - a.timer) * 38, 0, a.text.length);
      const n = Math.floor(p);
      if (n !== a.shown && this.aiMsg) { this.aiMsg.textContent = a.text.slice(0, n); a.shown = n; }
      if (a.timer <= 0) {
        if (this.aiMsg) this.aiMsg.textContent = a.text;
        a.shown = a.text.length;
        if (this.aiBanner) this.aiBanner.className = `ai-banner ${a.ch}`;
        this._ai = null;
      }
    }
    if (this._msgTimer > 0) {
      this._msgTimer -= dt;
      if (this._msgTimer <= 0) this.clearMessage();
    }
    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) this.toastEl.className = 'toast';
    }

    // tach
    const rpm = clamp(v.rpm, 0, 8000);
    const vN = rpm / 8000;
    if (this.needle) this.needle.setAttribute('transform', `rotate(${(-90 + vN * 180).toFixed(2)} 110 112)`);
    if (this.rpmVal) this.rpmVal.textContent = (Math.round(v.rpm / 10) * 10) + ' RPM';
    if (this.revLimit) this.revLimit.classList.toggle('on', rpm > 6700);

    // speed / gear
    const kmh = Math.round(Math.abs(v.vx) * 3.6);
    if (this.speedVal) this.speedVal.textContent = kmh;
    const gn = v.gear === -1 ? 'R' : v.gear === 0 ? 'N' : String(v.gear);
    if (this.gearVal && this._lastGear !== gn) {
      this.gearVal.textContent = gn;
      this._lastGear = gn;
      if (this._onGearChange) this._onGearChange(gn);
    }

    // clutch pedal bar
    const pedalPct = clamp(v.pedal, 0, 1) * 100;
    if (this.clutchFill) this.clutchFill.style.width = `${pedalPct}%`;
    if (this.biteMark) this.biteMark.style.left = `calc(${pedalPct}% - 1px)`;
    if (this.clutchVal) this.clutchVal.textContent = `${Math.round(pedalPct)}%`;
    if (this.engageVal) this.engageVal.textContent = `${Math.round((v.engagement || 0) * 100)}%`;
    if (this.slipGlow) this.slipGlow.style.opacity = String(clamp((v.slipPower || 0) / 30000, 0, 0.55));

    // mobile slider mirror
    if (this.csFill) this.csFill.style.height = `${pedalPct}%`;
    if (this.csKnob) this.csKnob.style.bottom = `calc(${pedalPct}% - 8px)`;
    if (this.csTag) this.csTag.textContent = `${Math.round(pedalPct)}%`;
    if (this.clutchSlider) this.clutchSlider.classList.toggle('slipping', (v.slipPower || 0) > 8000);

    // temperature
    const temp = v.clutchTemp || 20;
    if (this.tempFill) this.tempFill.style.width = `${clamp((temp - 20) / 260, 0, 1) * 100}%`;
    if (this.tempVal) this.tempVal.textContent = `${Math.round(temp)}°C`;
    if (this.tempFill) this.tempFill.classList.toggle('hot', temp > 165);

    // lights
    if (this.lightIgn) this.lightIgn.classList.toggle('on', !!v.running || v.cranking > 0);
    if (this.lightOil) this.lightOil.classList.toggle('on', !v.running || v.rpm > 6900);
    if (this.lightOver) this.lightOver.classList.toggle('on', temp > 165);
    if (this.lightSlip) this.lightSlip.classList.toggle('on', Math.abs(v.slipOmega) > 2.5 || (v.wheelSpin || 0) > 0.25);

    // telemetry
    if (this.tmSlope) this.tmSlope.textContent = `${(Math.abs((v.slope || 0)) * 180 / Math.PI).toFixed(0)}°`;
    if (this.tmTemp) this.tmTemp.textContent = `${Math.round(temp)}°C`;
    if (this.tmStalls) this.tmStalls.textContent = v.stalls;
    if (this.tmGrind) this.tmGrind.textContent = v.grinds;

    if (this.speedNote) {
      const surface = v.surface === 'grass' ? t('offTrack') : '';
      this.speedNote.textContent = surface;
      this.speedNote.style.opacity = surface ? '1' : '0';
    }
  }

  _relangObjective() {
    if (!this._objKeys) return;
    const o = this._objKeys;
    this.setObjective(o.step, o.total, o.titleKey, o.descKey, 1, o.titleVars);
  }
}
