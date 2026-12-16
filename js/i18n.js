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
    modeBattle: 'AI 라이벌 배틀', modeBattleDesc: '서킷 1랩 — 약점을 기억하는 적응형 AI 라이벌과의 실시간 승부',
    challenge: '챌린지', timed: '타임어택', practice: '연습', battleTag: 'AI 배틀',
    you: '나',
    coachOn: '🤖 AI 코치 ON', coachOff: '💤 AI 코치 OFF', coachTitle: 'AI 코치 켜기/끄기',
    aiCoachLabel: 'AI 코치', aiRivalLabel: 'AI 라이벌 무전',
    objBattle: 'AI 라이벌 배틀 — 1랩',
    objBattleDesc: 'AI 라이벌을 꺾고 결승선을 먼저 통과하라!',
    finishLine: '결승선 통과!',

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

    // ---- AI coach live radio ----
    c_startTip: '시동(I) → 클러치 100% → 1단 → 반클러치 {pedal}%로 천천히 출발!',
    c_hillRollback: '언덕 경사 {deg}°! 클러치 {pedal}% 반클러치 유지하며 액셀 살짝 밟아',
    c_hillHold: '좋아, 반클러치로 언덕을 버텼어! 이제 액셀을 조금 더',
    c_biteTooLong: '클러치 {pedal}%에서 오래 버티고 있어 — 슬립 과열! 조금 더 떼서 붙여',
    c_stall: '시동 꺼짐! 클러치 다시 밟고 {pedal}% 반클러치에서 천천히 떼',
    c_grind: '기어가 갈렸어! 변속 전에 클러치를 100% 끝까지 밟아',
    c_shiftPerfect: '완벽한 레브매칭! {gear}단 토크 딱 물렸어',
    c_shiftGood: '좋은 변속 — 오차 {diff} RPM, 다음엔 조금만 더 맞춰봐',
    c_shiftRough: '레브매칭 오차 {diff} RPM — 클러치 붙이기 전에 RPM을 맞춰',
    c_overheat: '클러치 {temp}°C 과열! 발 떼고 완전히 붙여!',
    c_glazed: '클러치가 타버렸어 — 그립이 떨어졌으니 잠시 미끄러지지 않게!',
    c_launchSmooth: '깔끔한 반클러치 출발! 미트 포인트 감각 좋아',
    c_upshift: 'RPM {rpm}! 지금 {gear}단으로 올려',
    c_lugging: 'RPM이 너무 낮아 — {gear}단으로 내려 토크를 살려',
    c_cornerTooFast: '코너 진입이 빨라 — 브레이크로 앞무게 실어주며 들어가',
    c_cornerExit: '코너 탈출 가속 깔끔해! 다음엔 더 이르게 액셀',
    c_offtrack: '코스 밖! 잔디는 그립이 낮아 — 천천히 복귀해',
    c_wheelspin: '휠스핀 — 액셀을 조금 줄이고 클러치를 부드럽게',

    // ---- AI rival radio (has memory of your weak spots) ----
    rvStart: '같이 달려보자! 1랩, 결승선에서 보자고',
    rvGrind: '방금 기어 갈렸지? 거기선 2단 넣어야지!',
    rvStall: '시동 꺼졌네? 반클러치는 참고 견뎌야지!',
    rvBadShift: '방금 변속 미스! 그 틈에 치고 나간다!',
    rvShiftGood: '오, 변속 깔끔한데? 다음 코너 승부 보자!',
    rvHalfPraise: '반클러치 버티기 깔끔한데? 다음 코너 승부 보자!',
    rvLateShift: '방금 {gear}단 늦었지? RPM이 벽에 닿기 전에 올려!',
    rvHillLive: '또 언덕에서 밀리네? 반클러치로 버텨봐!',
    rvOverheat: '클러치 타고 있네? 그렇게 비비다간 늦어져!',
    rvOvertakeRival: '내가 먼저 간다! 따라올 수 있겠어?',
    rvOvertakePlayer: '추월 당했다…! 이번 코너에서 되찾는다!',
    rvChase: '속도 좋아! 내가 따라붙는다!',
    rvFarAhead: '여유 있다고? 아직 코너가 남았어!',
    rvCornerExit: '코너 탈출 가속, 나쁘지 않은데?',
    rvMemHill: '아까 그 언덕에서 밀리던데, 이번엔 어떨까?',
    rvMemLateShift: '지난번엔 변속이 늦더라? 이번엔 제때 올려 봐',
    rvMemStall: '지난번 시동 꺼진 거 기억나는데? 이번엔 안 그러겠지?',
    rvMemGrind: '지난번 기어 갈린 것도 기억나는데, 또 그러진 않겠지?',
    rvMemTime: '지난번 기록 {time}초. 이번엔 나를 이길 수 있을까?',
    rvPlayerWin: '한 수 배웠다… 다음엔 안 봐준다!',
    rvPlayerLose: '내 승리! 반클러치만 조금 더 다듬으면 이길 수 있어.',
    rvWinStall: '시동만 안 꺼졌어도 접전이었을 텐데!',
    rvWinLate: '변속이 0.5초만 빨랐어도 내가 졌을 걸?',
    rvWinShift: '변속 미스만 줄였어도 접전이었을 텐데!',
    rvWinHill: '언덕 출발만 고치면 다음엔 이길지도?',
    rvWinClean: '깔끔한 주행이었어. 다음엔 내가 이긴다!',
    rvLoseStall: '시동이 꺼진 그 순간이 승부처였어.',
    rvLoseLate: '변속이 늦어서 RPM이 벽에 막혔어. 그게 차이였지.',
    rvLoseShift: '변속 미스가 승부를 갈랐어. 다음엔 제때 올려 봐.',
    rvLoseHill: '언덕에서 밀린 걸 기억해 둘게. 다음엔 버텨봐.',
    rvLoseClean: '실력 차이였다. 다음엔 더 세게 압박할게.',
    rvFinishPlayer: '결승선 통과!', rvFinishRival: 'AI 라이벌 결승선 통과!',

    // ---- AI driving report + before/after ----
    rpKicker: '🤖 AI DRIVING ANALYSIS',
    rpTitle: 'AI 드라이빙 분석 리포트',
    rpBattleTitle: 'AI 배틀 결과 리포트',
    rpBite: '반클러치 감각', rpShift: '변속 타이밍', rpHill: '언덕 제어', rpOverall: '종합 등급',
    rpRx: '💊 한 줄 맞춤 처방',
    rpResume: '계속 주행', rpRestart: '다시 시작', rpMenu: '모드 선택',
    rpWin: '🏆 승리! {margin}초 차',
    rpLose: '🤖 AI 라이벌 승리 — {margin}초 차',
    rpQuote: 'AI 라이벌 총평',
    rpCompare: '📊 지난 주행과 비교',
    rpCompareFirst: '첫 주행 기록 — 다음 주행부터 변화를 보여줄게요',
    rpFirstTag: '첫 기록', rpPauseHint: '한 번 더 달리면 이번 기록과 달라진 점을 바로 비교해 드려요.',
    rpColItem: '항목', rpColPrev: '지난 주행', rpColNow: '이번 주행', rpColDiff: '변화',
    rpStalls: '시동 꺼짐', rpShiftRate: '변속 성공률', rpLap: '랩타임',
    rpNoShift: '변속 없음', rpNoLap: '기록 없음',
    rpPauseTitle: 'AI 드라이빙 리포트',
    rx_warmup: '아직 주행 데이터가 적어요 — 조금 더 달리고 리포트를 다시 확인해 보세요.',
    rx_bite: '반클러치 발 떼는 속도를 절반으로 — 페달 50%에서 1.5초 버티면 스톨이 사라져요.',
    rx_shift: '변속 전 RPM을 목표 회전수에 0.3초 맞춘 뒤 클러치를 붙이면 매끄러워요.',
    rx_hill: '언덕에선 브레이크 유지 → 클러치 50%로 진동이 느껴질 때 액셀 30%를 더하세요.',
    rx_allgood: '지금 감각 그대로! 다음 목표는 레브매칭 오차 150 RPM 이내 공략.'
  },
  en: {
    brandSub: 'HALF-CLUTCH DRIVING',
    camera: 'Camera (V)', sound: 'Sound (M)', language: 'Language', pause: 'Pause (Esc)',
    modeMaster: 'Half-Clutch Master', modeMasterDesc: 'Flat start → hill stop & start → S-curves → parallel park',
    modeTouge: 'Touge Time Attack', modeTougeDesc: 'Uphill / downhill mountain circuit, lap time & shift score',
    modeFree: 'Free Roam Practice', modeFreeDesc: 'Endless half-clutch, clutch-kick and drift testing',
    modeBattle: 'AI Rival Battle', modeBattleDesc: '1-lap circuit — live duel against an adaptive AI rival that remembers your weak spots',
    challenge: 'CHALLENGE', timed: 'TIME ATTACK', practice: 'PRACTICE', battleTag: 'AI BATTLE',
    you: 'YOU',
    coachOn: '🤖 AI Coach ON', coachOff: '💤 AI Coach OFF', coachTitle: 'AI coach on/off',
    aiCoachLabel: 'AI COACH', aiRivalLabel: 'AI RIVAL RADIO',
    objBattle: 'AI Rival Battle — 1 lap',
    objBattleDesc: 'Beat the AI rival and cross the finish line first!',
    finishLine: 'FINISH!',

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

    c_startTip: 'Ignition (I) → clutch 100% → 1st → ease to about {pedal}% (bite point)!',
    c_hillRollback: 'Hill {deg}°! Hold the clutch around {pedal}% (bite) and ease on the gas',
    c_hillHold: 'Nice — you held it on the bite point! Now add a little more gas',
    c_biteTooLong: 'Holding at {pedal}% too long — it is slipping and heating up. Release a bit more to engage',
    c_stall: 'Stalled! Clutch back in, then ease off to about {pedal}% (bite point)',
    c_grind: 'Grinding! Press the clutch all the way to 100% before shifting',
    c_shiftPerfect: 'Perfect rev-match! {gear} gear bit cleanly',
    c_shiftGood: 'Clean shift — {diff} RPM off; tighten it a touch next time',
    c_shiftRough: 'Rev-match off by {diff} RPM — match the revs before engaging',
    c_overheat: 'Clutch at {temp}°C — overheating! Release fully to engage it!',
    c_glazed: 'Clutch is burnt — grip is down, stop slipping it!',
    c_launchSmooth: 'Smooth half-clutch launch! Nice bite-point feel',
    c_upshift: 'RPM {rpm}! Shift up to {gear} now',
    c_lugging: 'Rev too low — drop to {gear} to get back in the torque',
    c_cornerTooFast: 'Too fast into the corner — brake to load the front before turn-in',
    c_cornerExit: 'Clean corner-exit drive! Get on the gas a touch earlier next time',
    c_offtrack: 'Off track! Grass has low grip — ease back on',
    c_wheelspin: 'Wheelspin — ease off the gas and smooth the clutch release',

    rvStart: 'Let us race! One lap — see you at the finish line',
    rvGrind: 'Ground a gear just now? That corner is for 2nd!',
    rvStall: 'Stalled? You have got to hold that bite point!',
    rvBadShift: 'Missed that shift! I am taking that gap!',
    rvShiftGood: 'Ooh, clean shift! Next corner is ours to settle!',
    rvHalfPraise: 'Clean bite-point hold! Let us settle it at the next corner!',
    rvLateShift: 'Late into {gear} just now? Shift before the rev limiter hits!',
    rvHillLive: 'Rolling back on the hill again? Hold it on the bite point!',
    rvOverheat: 'Burning the clutch? Keep slipping like that and you lose!',
    rvOvertakeRival: 'I am through! Think you can keep up?',
    rvOvertakePlayer: 'Passed me...! Taking it back at this corner!',
    rvChase: 'Good pace! I am closing in!',
    rvFarAhead: 'Feeling comfortable? There are corners left!',
    rvCornerExit: 'Corner-exit drive is not bad at all',
    rvMemHill: 'You were rolling back on that hill last time — how about now?',
    rvMemLateShift: 'Late shifts last time? Let us see you shift on time today',
    rvMemStall: 'Remember stalling last time? You will not do that again, right?',
    rvMemGrind: 'I still remember that gear grind. Not again, I hope?',
    rvMemTime: 'Last time was {time}s. Think you can beat me today?',
    rvPlayerWin: 'Lesson learned... I will not go easy next time!',
    rvPlayerLose: 'My win! Polish that half-clutch and you can beat me.',
    rvWinStall: 'If you had not stalled, that would have been close!',
    rvWinLate: 'Half a second earlier on those shifts and I would have lost?',
    rvWinShift: 'Cut out those missed shifts and it would have been close!',
    rvWinHill: 'Fix that hill start and maybe next time is yours?',
    rvWinClean: 'Clean driving. Next time I take it!',
    rvLoseStall: 'That stall was the turning point.',
    rvLoseLate: 'Late shifts bounced off the limiter — that was the gap.',
    rvLoseShift: 'Missed shifts decided that race. Shift on time next go.',
    rvLoseHill: 'I will remember that hill roll-back. Try holding it next time.',
    rvLoseClean: 'Skill difference. I will pressure you harder next time.',
    rvFinishPlayer: 'Crossed the finish line!', rvFinishRival: 'AI rival crossed the finish line!',

    rpKicker: '🤖 AI DRIVING ANALYSIS',
    rpTitle: 'AI Driving Report',
    rpBattleTitle: 'AI Battle Result Report',
    rpBite: 'Half-clutch feel', rpShift: 'Shift timing', rpHill: 'Hill control', rpOverall: 'Overall grade',
    rpRx: '💊 One-line prescription',
    rpResume: 'Keep driving', rpRestart: 'Restart', rpMenu: 'Choose mode',
    rpWin: '🏆 Victory! by {margin}s',
    rpLose: '🤖 AI rival wins — by {margin}s',
    rpQuote: 'AI rival verdict',
    rpCompare: '📊 Compared with your last run',
    rpCompareFirst: 'First run recorded — changes will show from your next run',
    rpFirstTag: 'FIRST', rpPauseHint: 'Drive one more run to see the before / after change here.',
    rpColItem: 'Item', rpColPrev: 'Last run', rpColNow: 'This run', rpColDiff: 'Change',
    rpStalls: 'Stalls', rpShiftRate: 'Shift success', rpLap: 'Lap time',
    rpNoShift: 'no shifts', rpNoLap: 'no time',
    rpPauseTitle: 'AI driving report',
    rx_warmup: 'Not enough driving data yet — drive a little more and check the report again.',
    rx_bite: 'Halve your clutch release speed — hold at 50% for 1.5 s and the stalls disappear.',
    rx_shift: 'Match the revs for 0.3 s before releasing the clutch and shifts turn clean.',
    rx_hill: 'On hills keep the brake, then add 30% gas when you feel the bite at 50%.',
    rx_allgood: 'Keep this feel! Next target: rev-match within 150 RPM.'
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
