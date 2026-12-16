/* =====================================================================
   i18n — 한국어(기본) / English
   ===================================================================== */
const STR = {
  ko: {
    brandSub: '반클러치 드라이빙',
    camera: '카메라 (V)', sound: '소리 (M)', language: '언어', pause: '일시정지 (Esc)',
    modeMaster: '반클러치 마스터', modeMasterDesc: '평지 출발 → 언덕 정지·출발 → S코너 → 평행주차',
    modeTouge: '토우게 타임어택', modeTougeDesc: '업힐·다운힐 코너 서킷, 랩타임과 변속 정확도',
    modeFree: '자유 주행 연습장', modeFreeDesc: '반클러치·클러치킥·드리프트 무한 테스트',
    challenge: '챌린지', timed: '타임어택', practice: '연습',

    clutch: '클러치', engage: '체결', clutchTemp: '클러치 온도', overheat: '과열', slip: '슬립', ignition: '시동',
    gear: '기어', tmSlope: '경사', tmStalls: '시동 꺼짐', tmGrind: '그라인딩', tmClutchTemp: '클러치',
    stTime: '시간', stBest: '베스트', stTop: '최고속', stShift: '변속 정확도',

    menuSub: '클러치 미트 포인트를 잡아라 — 시동이 꺼지는 순간까지 진짜 수동.',
    ctrlTouch: '📱 터치', ctrlKey: '⌨️ 키보드',
    touch1: '왼쪽 세로 슬라이더 = 아날로그 클러치 (파란 띠가 반클러치 구간)',
    touch2: '오른쪽 페달 = 브레이크 / 액셀, 가운데 H패턴 쉬프터',
    touch3: '◀ ▶ 버튼으로 조향, E-BRK로 사이드브레이크',
    startEngine: '시동 걸고 출발', startHint: '클릭하면 사운드가 켜집니다',
    camChase: '체이스 캠', menuNote: '아이폰은 가로로 돌리면 더 편해요. 이어폰 착용을 권장합니다.',
    paused: '일시정지', resume: '계속하기', restart: '다시 시작', toMenu: '모드 선택',
    pauseHelp: '시동이 꺼졌다면 I 키(또는 시동 버튼)로 다시 걸 수 있어요.',

    kGas: '액셀', kBrake: '브레이크', kSteer: '조향', kClutch: '클러치 100%', kHalf: '반클러치 고정',
    kGear: '기어', kEbrake: '사이드브레이크', kStart: '시동', kCam: '카메라',

    startBtn: '시동', ebrake: 'E-BRK', brake: 'BRAKE', gas: 'GAS',
    clutchPedal: 'CLUTCH', clutchPedalTitle: '클러치 페달 — 위로 밀면 밟힘', shifterTitle: 'H패턴 변속기 — 기어를 눌러 변속',

    // runtime
    stalled: '시동 꺼짐!  —  I (또는 시동 버튼)로 재시동',
    engineOn: '시동 ON', engineOff: '시동 OFF',
    grinding: '그라인딩! 클러치를 끝까지 밟고 변속하세요',
    overheatWarn: '클러치 과열!  반클러치를 오래 비비지 마세요',
    clutchGlazed: '클러치가 타버렸습니다 — 그립이 떨어졌어요',
    perfectShift: '완벽한 변속!', goodShift: '좋은 변속', roughShift: '거친 변속 — 레브매칭 미스',
    wheelspin: '휠스핀!', save: '저장됨',
    pressStart: '시동을 걸어 출발하세요',
    shiftToFirst: '클러치를 밟고 1단에 넣으세요',
    releaseSlowly: '천천히 클러치를 떼며 액셀을 살짝',
    tooFast: '클러치를 너무 빨리 뗐어요',
    rollback: '뒤로 밀렸습니다!',
    hillHold: '브레이크에서 발을 떼지 말고 반클러치로 버티세요',
    timeUp: '시간 초과',
    stageClear: '스테이지 클리어!',
    allClear: '모든 스테이지 클리어!',
    lapDone: '랩 완료', newBest: '신기록!', checkpoint: '체크포인트',
    reset: '리셋', offTrack: '코스 밖 — 도로로 복귀',
    freeRoamHint: '자유 주행 — 마음껏 반클러치·클러치킥을 테스트하세요',
    noAudio: '사운드는 화면을 한 번 누르면 켜집니다',

    objLaunch: '부드럽게 출발하기',
    objLaunchDesc: '시동 → 클러치 → 1단 → 반클러치로 20km/h까지 (시동이 꺼지면 처음부터)',
    objHillStop: '언덕에서 정지',
    objHillStopDesc: '경사 구간 정지선 안에서 완전히 멈추고 1.2초 버티기',
    objHillStart: '언덕 출발',
    objHillStartDesc: '뒤로 밀리지 않고 반클러치로 언덕을 넘어가기',
    objGates: 'S코너 통과',
    objGatesDesc: '1 → 2 → 3 게이트를 순서대로 통과',
    objPark: '평행 주차',
    objParkDesc: 'P 구획 안에 정확히 세우고 1.2초 정지',
    objLap: '토우게 랩 타임',
    objLapDesc: '게이트 6개를 순서대로 통과한 뒤 결승선을 넘으면 랩 기록',
  },
  en: {
    brandSub: 'HALF-CLUTCH DRIVING',
    camera: 'Camera (V)', sound: 'Sound (M)', language: 'Language', pause: 'Pause (Esc)',
    modeMaster: 'Half-Clutch Master', modeMasterDesc: 'Flat start → hill stop & start → S-curves → parallel park',
    modeTouge: 'Touge Time Attack', modeTougeDesc: 'Uphill / downhill mountain circuit, lap time & shift score',
    modeFree: 'Free Roam Practice', modeFreeDesc: 'Endless half-clutch, clutch-kick and drift testing',
    challenge: 'CHALLENGE', timed: 'TIME ATTACK', practice: 'PRACTICE',

    clutch: 'CLUTCH', engage: 'ENGAGED', clutchTemp: 'CLUTCH TEMP', overheat: 'HOT', slip: 'SLIP', ignition: 'IGN',
    gear: 'GEAR', tmSlope: 'Slope', tmStalls: 'Stalls', tmGrind: 'Grinds', tmClutchTemp: 'Clutch temp',
    stTime: 'Time', stBest: 'Best', stTop: 'Top speed', stShift: 'Shift score',

    menuSub: 'Find the bite point — a manual that stalls if you get it wrong.',
    ctrlTouch: '📱 Touch', ctrlKey: '⌨️ Keyboard',
    touch1: 'Left vertical slider = analog clutch (blue band is the bite point)',
    touch2: 'Right pedals = brake / gas, H-pattern shifter in the middle',
    touch3: '◀ ▶ steer buttons, E-BRK for the handbrake',
    startEngine: 'Start engine & drive', startHint: 'Click to enable sound',
    camChase: 'Chase cam', menuNote: 'Landscape is more comfortable on iPhone. Headphones recommended.',
    paused: 'Paused', resume: 'Resume', restart: 'Restart', toMenu: 'Choose mode',
    pauseHelp: 'If the engine stalled, press I (or the start button) to restart it.',

    kGas: 'Gas', kBrake: 'Brake', kSteer: 'Steer', kClutch: 'Clutch 100%', kHalf: 'Half-clutch hold',
    kGear: 'Gear', kEbrake: 'Handbrake', kStart: 'Ignition', kCam: 'Camera',

    startBtn: 'START', ebrake: 'E-BRK', brake: 'BRAKE', gas: 'GAS',
    clutchPedal: 'CLUTCH', clutchPedalTitle: 'Clutch pedal — push up to press', shifterTitle: 'H-pattern shifter — tap a gear',

    stalled: 'STALLED!  —  Press I (or START) to restart',
    engineOn: 'Engine ON', engineOff: 'Engine OFF',
    grinding: 'GRINDING! Press the clutch fully to shift',
    overheatWarn: 'Clutch overheating! Stop slipping it',
    clutchGlazed: 'Clutch is burnt — grip is reduced',
    perfectShift: 'Perfect shift!', goodShift: 'Clean shift', roughShift: 'Rough shift — rev-match missed',
    wheelspin: 'WHEELSPIN!', save: 'Saved',
    pressStart: 'Start the engine to drive',
    shiftToFirst: 'Hold the clutch and select 1st',
    releaseSlowly: 'Release the clutch slowly with a little gas',
    tooFast: 'You released the clutch too fast',
    rollback: 'Rolling backwards!',
    hillHold: 'Keep the brake on and hold the bite point',
    timeUp: 'Time up',
    stageClear: 'Stage clear!',
    allClear: 'All stages clear!',
    lapDone: 'Lap complete', newBest: 'New best!', checkpoint: 'Checkpoint',
    reset: 'Reset', offTrack: 'Off course — return to the road',
    freeRoamHint: 'Free roam — test half-clutch and clutch kicks freely',
    noAudio: 'Tap once to enable sound',

    objLaunch: 'Smooth launch',
    objLaunchDesc: 'Ignition → clutch → 1st → half-clutch up to 20 km/h (a stall restarts this step)',
    objHillStop: 'Stop on the hill',
    objHillStopDesc: 'Stop completely inside the line and hold for 1.2 s',
    objHillStart: 'Hill start',
    objHillStartDesc: 'Get over the crest with the bite point, without rolling back',
    objGates: 'S-curves',
    objGatesDesc: 'Pass gates 1 → 2 → 3 in order',
    objPark: 'Parallel park',
    objParkDesc: 'Park inside the bay and hold for 1.2 s',
    objLap: 'Touge lap time',
    objLapDesc: 'Clear all 6 gates in order, then cross the finish line to record a lap',
  }
};

let lang = 'ko';
const listeners = new Set();

export function getLang() { return lang; }
export function setLang(l) {
  if (!STR[l] || l === lang) return;
  lang = l;
  document.documentElement.lang = l;
  renderDom();
  listeners.forEach((fn) => fn(l));
}
export function onLangChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function t(key, vars) {
  const table = STR[lang] || STR.ko;
  let s = table[key];
  if (s === undefined) s = (STR.ko[key] !== undefined ? STR.ko[key] : key);
  if (vars) for (const k in vars) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
  return s;
}

export function renderDom(root) {
  const scope = root || document;
  scope.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (val && val !== key) el.textContent = val;
  });
  scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    const val = t(key);
    if (val && val !== key) el.setAttribute('title', val);
  });
}

export function toggleLang() {
  setLang(lang === 'ko' ? 'en' : 'ko');
  return lang;
}
