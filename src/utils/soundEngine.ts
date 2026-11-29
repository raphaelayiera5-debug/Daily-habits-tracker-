import { AlarmSoundType } from '../types/dailyflow';

let sharedAudioCtx: AudioContext | null = null;
let alarmLoopInterval: number | null = null;
let soundEnabledFlag = true;
let unlockBound = false;

export function setSoundEnabled(enabled: boolean) {
  soundEnabledFlag = enabled;
  if (!enabled) {
    stopAlarmLoop();
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabledFlag;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Unlocks the Web Audio API context on the first user gesture so background
 * scheduled alarms and reminders can play audibly without autoplay blocks.
 */
export function initAudioUnlock() {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  delaySec = 0,
  gainPeak = 0.14
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, start);

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.05);
}

/**
 * Gentle ascending chime played when a habit is checked off as completed.
 */
export function playHabitChime(forcePreview = false) {
  if (!soundEnabledFlag && !forcePreview) return;
  try {
    playTone(523.25, 0.18, 'sine', 0, 0.09); // C5
    playTone(659.25, 0.22, 'sine', 0.08, 0.1); // E5
    playTone(783.99, 0.34, 'sine', 0.16, 0.09); // G5
  } catch {
    // Ignore audio context errors when autoplay policy restricts before gesture
  }
}

/**
 * Soft two-note bell chime played when a reminder triggers.
 */
export function playReminderChime(forcePreview = false) {
  if (!soundEnabledFlag && !forcePreview) return;
  try {
    playTone(698.46, 0.28, 'sine', 0, 0.11); // F5
    playTone(1046.5, 0.42, 'sine', 0.14, 0.1); // C6
  } catch {
    // Ignore
  }
}

/**
 * Gentle step transition chime used during guided routines.
 */
export function playStepCompleteChime(forcePreview = false) {
  if (!soundEnabledFlag && !forcePreview) return;
  try {
    playTone(587.33, 0.24, 'sine', 0, 0.12); // D5
    playTone(880, 0.38, 'sine', 0.16, 0.12); // A5
  } catch {
    // Ignore
  }
}

export function playAlarmSoundOnce(sound: AlarmSoundType, forcePreview = false) {
  if (sound === 'silent') return;
  if (!soundEnabledFlag && !forcePreview) return;
  try {
    if (sound === 'chime') {
      playTone(523.25, 0.32, 'sine', 0, 0.15);
      playTone(659.25, 0.32, 'sine', 0.18, 0.15);
      playTone(783.99, 0.48, 'sine', 0.36, 0.14);
    } else if (sound === 'bell') {
      playTone(880, 0.55, 'triangle', 0, 0.18);
      playTone(1318.5, 0.45, 'sine', 0.02, 0.09);
      playTone(880, 0.55, 'triangle', 0.42, 0.16);
    } else if (sound === 'pulse') {
      playTone(640, 0.15, 'triangle', 0, 0.1);
      playTone(640, 0.15, 'triangle', 0.22, 0.1);
      playTone(860, 0.2, 'triangle', 0.44, 0.11);
    } else if (sound === 'gentle') {
      playTone(392, 0.55, 'sine', 0, 0.12);
      playTone(493.88, 0.65, 'sine', 0.32, 0.13);
    }
  } catch {
    // Ignore audio context errors when autoplay policy restricts before gesture
  }
}

export function startAlarmLoop(sound: AlarmSoundType, vibration: boolean) {
  stopAlarmLoop();
  playAlarmSoundOnce(sound);
  if (vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([300, 150, 300, 400]);
    } catch {
      // Ignore unsupported vibration
    }
  }

  alarmLoopInterval = window.setInterval(() => {
    playAlarmSoundOnce(sound);
    if (vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([300, 150, 300]);
      } catch {
        // Ignore
      }
    }
  }, 1800);
}

export function stopAlarmLoop() {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}
