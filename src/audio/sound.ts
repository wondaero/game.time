/**
 * Web Audio API 기반 절차적 시계 사운드 엔진 (외부 오디오 에셋 0개).
 * 모든 소리는 사용자 상호작용 이후 지연 초기화된 AudioContext에서 합성된다.
 */

let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setMuted(next: boolean) {
  muted = next;
}

export function isMuted() {
  return muted;
}

function tone(
  ac: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  freqEnd?: number,
) {
  const now = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** 기계식 탈진기 클릭 (카드 선택) */
export function playCardSelect() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 980, 0, 0.055, 0.07, 'triangle', 620);
  tone(ac, 1960, 0, 0.03, 0.03, 'sine');
}

export function playCardDeselect() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 620, 0, 0.045, 0.05, 'triangle', 420);
}

/** 1~12 시계 숫자에 대응하는 맑은 차임 */
const CLOCK_SCALE = [
  261.63, 293.66, 329.63, 349.23, 392.0, 440.0,
  493.88, 523.25, 587.33, 659.25, 698.46, 783.99,
];

export function playPlace(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.122 : base; // 2P/AI는 미세하게 밝은 톤
  tone(ac, root, 0, 0.24, 0.09, 'sine');
  tone(ac, root * 2, 0.005, 0.14, 0.035, 'triangle');
  tone(ac, 180, 0, 0.04, 0.05, 'triangle', 90);
}

/** 스플릿-플랩 기계식 찰칵 전환음 */
export function playFlapSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  tone(ac, 1250, 0, 0.032, 0.065, 'square', 420);
  tone(ac, 920, 0.14, 0.045, 0.075, 'triangle', 310);
  tone(ac, isSecondPlayer ? base * 1.12 : base, 0.16, 0.16, 0.05, 'sine');
}

/** 시계침 회전 틱틱 + 안착 차임 */
export function playClockworkSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  tone(ac, 1480, 0, 0.025, 0.04, 'triangle', 980);
  tone(ac, 1620, 0.09, 0.025, 0.045, 'triangle', 1040);
  tone(ac, 1780, 0.18, 0.03, 0.05, 'triangle', 1120);
  tone(ac, isSecondPlayer ? base * 1.12 : base, 0.28, 0.26, 0.085, 'sine');
  tone(ac, (isSecondPlayer ? base * 1.12 : base) * 2, 0.29, 0.14, 0.03, 'triangle');
}

/** 숫자 충돌 합체 쉭-퍽 공명 */
export function playMergeSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  tone(ac, 260, 0, 0.16, 0.055, 'sine', 640);
  tone(ac, 150, 0.16, 0.09, 0.09, 'triangle', 72);
  tone(ac, isSecondPlayer ? base * 1.12 : base, 0.17, 0.28, 0.09, 'sine');
}

/** 황동 각인 묵직한 타격음 */
export function playStampSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  tone(ac, 130, 0.04, 0.14, 0.11, 'triangle', 58);
  tone(ac, 2100, 0.05, 0.07, 0.04, 'sine', 1400);
  tone(ac, isSecondPlayer ? base * 1.12 : base, 0.06, 0.3, 0.075, 'sine');
}

/** 불꽃 스파크: 날카로운 금속 점화 + 파치직 스파크 */
export function playSparkSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;
  tone(ac, 2400, 0, 0.045, 0.055, 'sawtooth', 920);
  tone(ac, 3100, 0.03, 0.04, 0.04, 'triangle', 1400);
  tone(ac, 1950, 0.07, 0.05, 0.035, 'triangle', 880);
  tone(ac, root, 0.015, 0.24, 0.085, 'sine');
}

/** 별가루 산개: 맑은 크리스탈 분산 차임 */
export function playStardustSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;
  tone(ac, root, 0, 0.28, 0.075, 'sine');
  tone(ac, root * 1.5, 0.04, 0.24, 0.045, 'sine');
  tone(ac, root * 2, 0.08, 0.22, 0.035, 'triangle');
  tone(ac, root * 3, 0.12, 0.18, 0.022, 'sine');
}

/** 입자 재구성: 모래시계 입자 산개(필터드 노이즈) → 재결집 차임 */
export function playMorphSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;

  // 1단계: 미세 모래/입자 흩어짐 (밴드패스 노이즈)
  const dur = 0.26;
  const bufSize = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;

  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2400, ac.currentTime);
  filter.frequency.exponentialRampToValueAtTime(950, ac.currentTime + dur);
  filter.Q.value = 1.4;

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.055, ac.currentTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(ac.currentTime);

  // 2단계: 입자 재결집 + 안착 공명
  tone(ac, root * 0.75, 0.18, 0.22, 0.045, 'sine', root);
  tone(ac, root, 0.28, 0.32, 0.085, 'sine');
  tone(ac, root * 2, 0.3, 0.18, 0.03, 'triangle');
}

/** 모래 붕괴: 부드럽게 쏟아지는 모래입자 + 새 타일 리빌 차임 */
export function playSandfallSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;

  const dur = 0.36;
  const bufSize = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = Math.sin((i / bufSize) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;

  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(3200, ac.currentTime);
  filter.frequency.exponentialRampToValueAtTime(1100, ac.currentTime + dur);
  filter.Q.value = 1.1;

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.06, ac.currentTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(ac.currentTime);

  tone(ac, root, 0.14, 0.3, 0.08, 'sine');
  tone(ac, root * 1.5, 0.18, 0.2, 0.035, 'triangle');
}

/** 파편 비산: 날카로운 타일 파쇄 + 파편 흩어짐 + 리빌 공명 */
export function playShatterSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;

  // 순간 충격 노이즈
  const dur = 0.16;
  const bufSize = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2.2);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;

  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(1800, ac.currentTime);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.085, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);

  src.connect(hp);
  hp.connect(gain);
  gain.connect(ac.destination);
  src.start(ac.currentTime);

  // 크리스탈 파편음 + 본 음
  tone(ac, 2600, 0, 0.055, 0.045, 'triangle', 1400);
  tone(ac, 3400, 0.025, 0.05, 0.03, 'sine', 1900);
  tone(ac, root, 0.05, 0.28, 0.085, 'sine');
}

/** 중심 수렴: 안쪽으로 빨려 들어가는 역스윕 + 리빌 차임 */
export function playImplodeSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;
  tone(ac, 240, 0, 0.22, 0.055, 'sine', 760);
  tone(ac, 520, 0.04, 0.18, 0.035, 'triangle', 1180);
  tone(ac, root, 0.16, 0.3, 0.085, 'sine');
  tone(ac, root * 2, 0.18, 0.16, 0.028, 'triangle');
}

/** 기계식 카운터: 틱-틱-틱 연속 넘김 + 마지막 숫자 안착 락음 */
export function playCounterSound(value: number, isSecondPlayer: boolean) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  const root = isSecondPlayer ? base * 1.12 : base;
  const ticks = [0, 0.065, 0.135, 0.215, 0.305];
  ticks.forEach((t, i) => {
    tone(ac, 1180 + i * 95, t, 0.024, 0.035, 'triangle', 740);
  });
  tone(ac, root, 0.38, 0.28, 0.085, 'sine');
  tone(ac, root * 2, 0.39, 0.14, 0.03, 'triangle');
}

/** 시간 뒤틀림 (시스템 강제 배치) */
export function playWarp() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 420, 0, 0.36, 0.08, 'sawtooth', 145);
  tone(ac, 280, 0.06, 0.32, 0.07, 'triangle', 110);
}

/** 카운트다운 초침 */
export function playTick(urgent: boolean) {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, urgent ? 1320 : 880, 0, 0.035, urgent ? 0.055 : 0.03, 'triangle', urgent ? 880 : 640);
}

/** 시간 초과 경고 */
export function playTimeout() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 440, 0, 0.14, 0.08, 'square', 330);
  tone(ac, 330, 0.12, 0.2, 0.07, 'square', 220);
}

/** 승리 차임 */
export function playWin() {
  const ac = getCtx();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
  notes.forEach((n, idx) => {
    tone(ac, n, idx * 0.095, 0.58, 0.08, 'sine');
    tone(ac, n * 2, idx * 0.095, 0.28, 0.025, 'triangle');
  });
}

/** AI 결정타 조준 시 느린 심장박동·초침 공명 */
export function playClimaxAim() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 196, 0, 0.32, 0.06, 'sine', 165);
  tone(ac, 587.33, 0.02, 0.25, 0.03, 'triangle');
  tone(ac, 185, 0.42, 0.36, 0.075, 'sine', 146.8);
}

/** 마지막 승리 수 슬로우모션 임팩트 공명 */
export function playClimaxImpact(value: number) {
  const ac = getCtx();
  if (!ac) return;
  const base = CLOCK_SCALE[((value - 1) % 12 + 12) % 12] ?? 440;
  // 깊은 황동 종 저음 + 느리게 퍼지는 배음
  tone(ac, base * 0.5, 0, 0.95, 0.11, 'sine', base * 0.48);
  tone(ac, base, 0.04, 0.85, 0.09, 'triangle');
  tone(ac, base * 1.5, 0.12, 0.72, 0.045, 'sine');
  tone(ac, base * 2, 0.2, 0.6, 0.03, 'sine');
}

/** 패배 화음 */
export function playLose() {
  const ac = getCtx();
  if (!ac) return;
  const notes = [392.0, 349.23, 311.13, 261.63];
  notes.forEach((n, idx) => {
    tone(ac, n, idx * 0.13, 0.48, 0.07, 'triangle');
  });
}

/** 무승부 */
export function playDraw() {
  const ac = getCtx();
  if (!ac) return;
  tone(ac, 440, 0, 0.25, 0.07, 'sine');
  tone(ac, 493.88, 0.14, 0.32, 0.07, 'sine');
}

/** 스킨 해금 */
export function playUnlock() {
  const ac = getCtx();
  if (!ac) return;
  [659.25, 880, 1174.66, 1318.51].forEach((n, i) => {
    tone(ac, n, i * 0.06, 0.32, 0.06, 'sine');
  });
}
