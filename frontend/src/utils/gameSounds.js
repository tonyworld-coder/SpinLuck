import { COUNTDOWN_URGENT_SECONDS } from "./gameHelpers";

let audioContext = null;
let countdownInterval = null;
let lastCountdownBeepSecond = null;
let musicNodes = null;
let spinAudio = null;
let clapAudio = null;
let lastRevealChimeKey = null;
let lastRevealChimeAt = 0;

const soundBase = `${import.meta.env.BASE_URL || "/"}`.replace(/\/?$/, "/");
const SPIN_SOUND_URL = `${soundBase}sounds/spin.mp3`;
const CLAP_SOUND_URL = `${soundBase}sounds/clap.mp3`;
const SPIN_SOUND_VOLUME = 0.55;
const CLAP_SOUND_VOLUME = 0.65;

function getAudioContext() {
  if (!audioContext && typeof window !== "undefined") {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  return audioContext;
}

function resumeContext() {
  const ctx = getAudioContext();

  if (ctx?.state === "suspended") {
    ctx.resume();
  }

  return ctx;
}

/** Ensure the Web Audio context is running (required after browser autoplay lock). */
export async function unlockGameAudio() {
  const ctx = getAudioContext();

  if (!ctx) {
    return false;
  }

  preloadGameSounds();

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  return ctx.state === "running";
}

async function ensureAudioRunning() {
  const unlocked = await unlockGameAudio();

  if (!unlocked) {
    return null;
  }

  return getAudioContext();
}

export function isBackgroundAmbienceEnabled() {
  try {
    return localStorage.getItem("spinluck_ambience") === "on";
  } catch {
    return false;
  }
}

export function setBackgroundAmbienceEnabled(enabled) {
  try {
    localStorage.setItem("spinluck_ambience", enabled ? "on" : "off");
  } catch {
    // ignore
  }

  if (!enabled) {
    stopBackgroundAmbience();
  }
}

/** Wall-clock countdown beeps — one beep per second in the urgent window. */
export function startCountdownBeeps(getRemainingSeconds) {
  stopCountdownBeeps();

  resumeContext();

  const tick = () => {
    const remaining = Math.ceil(Number(getRemainingSeconds()) || 0);

    if (remaining <= 0) {
      stopCountdownBeeps();
      return;
    }

    if (remaining > COUNTDOWN_URGENT_SECONDS) {
      lastCountdownBeepSecond = null;
      return;
    }

    if (lastCountdownBeepSecond === remaining) {
      return;
    }

    lastCountdownBeepSecond = remaining;
    playCountdownBeep(remaining);
  };

  tick();
  countdownInterval = setInterval(tick, 80);
}

export function stopCountdownBeeps() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }

  lastCountdownBeepSecond = null;
}

/** Urgent countdown tick — sharper as time runs out. */
export function playCountdownBeep(remainingSeconds = 15) {
  try {
    const ctx = resumeContext();

    if (!ctx) return;

    const t = ctx.currentTime;
    const urgent = remainingSeconds <= 5;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(urgent ? 1046 : 880, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(urgent ? 0.14 : 0.1, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (urgent ? 0.14 : 0.1));

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + 0.15);

    if (urgent) {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();

      osc2.type = "sine";
      osc2.frequency.value = 1318;
      gain2.gain.setValueAtTime(0.0001, t + 0.12);
      gain2.gain.linearRampToValueAtTime(0.08, t + 0.13);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc2.start(t + 0.12);
      osc2.stop(t + 0.25);
    }
  } catch {
    // Audio not available
  }
}

function getSpinAudio() {
  if (!spinAudio && typeof window !== "undefined") {
    spinAudio = new Audio(SPIN_SOUND_URL);
    spinAudio.preload = "auto";
    spinAudio.volume = SPIN_SOUND_VOLUME;
  }

  return spinAudio;
}

/** Warm up spin/clap assets so the first tick doesn't wait on network decode. */
export function preloadGameSounds() {
  getSpinAudio()?.load();
  getClapAudio()?.load();
}

let lastSpinRotationDeg = null;

function playSpinTickNow() {
  const template = getSpinAudio();

  if (!template) return;

  const tick = template.paused ? template : template.cloneNode();
  tick.volume = SPIN_SOUND_VOLUME;
  tick.currentTime = 0;
  tick.play().catch(() => {});
}

/** Align tick tracking with the wheel's current angle (call when spin animation starts). */
export function resetSpinTickTracking(rotationDeg = 0) {
  lastSpinRotationDeg = rotationDeg;
}

/** Reset tick tracking when a spin sequence begins. */
export function startSpinSound() {
  stopSpinSound();
}

export function stopSpinSound() {
  if (spinAudio) {
    spinAudio.pause();
    spinAudio.currentTime = 0;
  }

  lastSpinRotationDeg = null;
}

/**
 * Play spin.mp3 each time a colour boundary crosses the pointer (top).
 * Call on every animation frame with the wheel's current rotation (deg).
 */
export function syncSpinTicks(rotationDeg, segmentCount) {
  if (segmentCount <= 0) return;

  const sliceDeg = 360 / segmentCount;

  if (lastSpinRotationDeg === null) {
    lastSpinRotationDeg = rotationDeg;
    return;
  }

  const prevIndex = Math.floor(lastSpinRotationDeg / sliceDeg);
  const nextIndex = Math.floor(rotationDeg / sliceDeg);

  if (nextIndex > prevIndex) {
    const crossed = Math.min(nextIndex - prevIndex, 8);

    for (let i = 0; i < crossed; i += 1) {
      playSpinTickNow();
    }
  }

  lastSpinRotationDeg = rotationDeg;
}

function getClapAudio() {
  if (!clapAudio && typeof window !== "undefined") {
    clapAudio = new Audio(CLAP_SOUND_URL);
    clapAudio.preload = "auto";
    clapAudio.volume = CLAP_SOUND_VOLUME;
  }

  return clapAudio;
}

function playWebAudioApplause() {
  const ctx = resumeContext();

  if (!ctx) {
    return false;
  }

  try {
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(CLAP_SOUND_VOLUME * 0.45, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    gain.connect(ctx.destination);

    const durationSec = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.12));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(gain);
    src.start(now);
    return true;
  } catch {
    return false;
  }
}

function playClapElement() {
  const pooled = getClapAudio();
  const audio = pooled ?? new Audio(CLAP_SOUND_URL);
  audio.volume = CLAP_SOUND_VOLUME;
  audio.preload = "auto";

  return new Promise((resolve) => {
    let settled = false;

    const finish = (ok) => {
      if (settled) {
        return;
      }

      settled = true;
      resolve(Boolean(ok));
    };

    const start = () => {
      audio.currentTime = 0;
      audio
        .play()
        .then(() => finish(true))
        .catch(() => finish(false));
    };

    if (audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      start();
      return;
    }

    audio.addEventListener("canplaythrough", start, { once: true });
    audio.addEventListener("error", () => finish(false), { once: true });
    audio.load();
    window.setTimeout(start, 280);
  });
}

/**
 * Winner applause — same clap.mp3 used by the CodeCanyon wheel preview.
 * @param {{ key?: string, minGapMs?: number }} [options] dedupe repeated triggers (wheel + modal).
 */
export async function playRevealChime(options = {}) {
  const { key = null, minGapMs = 1200, force = false } = options;
  const now = Date.now();

  if (!force) {
    if (key != null && key === lastRevealChimeKey) {
      return;
    }

    if (now - lastRevealChimeAt < minGapMs) {
      return;
    }
  }

  try {
    await unlockGameAudio();
  } catch {
    // HTML5 clap may still play after a prior tap in the game view.
  }

  const html5Played = await playClapElement();

  if (!html5Played) {
    playWebAudioApplause();
  }

  lastRevealChimeAt = Date.now();

  if (key != null) {
    lastRevealChimeKey = key;
  }
}

/** Short, pleasant two-note chime to announce a new notification. */
export async function playNotificationChime() {
  const ctx = await ensureAudioRunning();

  if (!ctx) return;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.42, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

  // Two ascending notes (C6 -> E6) for a friendly "ding-dong".
  const notes = [
    { freq: 1046.5, start: 0 },
    { freq: 1318.5, start: 0.14 },
  ];

  notes.forEach(({ freq, start }) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + start);
    osc.connect(gain);
    osc.start(now + start);
    osc.stop(now + start + 0.45);
  });
}

function createSoftReverb(ctx) {
  const length = Math.floor(ctx.sampleRate * 1.8);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);

    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.2) * 0.35;
    }
  }

  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;

  return convolver;
}

/** Smooth lobby-style background loop (off by default). */
export function startBackgroundAmbience() {
  if (!isBackgroundAmbienceEnabled()) return;

  stopBackgroundAmbience();

  try {
    const ctx = resumeContext();

    if (!ctx) return;

    const master = ctx.createGain();
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const reverb = createSoftReverb(ctx);

    master.gain.value = 0.2;
    dry.gain.value = 0.55;
    wet.gain.value = 0.45;
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    filter.Q.value = 0.4;

    master.connect(filter);
    filter.connect(dry);
    filter.connect(reverb);
    reverb.connect(wet);
    dry.connect(ctx.destination);
    wet.connect(ctx.destination);

    const chords = [
      [261.63, 329.63, 392, 493.88],
      [220, 261.63, 329.63, 392],
      [174.61, 220, 261.63, 349.23],
      [196, 246.94, 293.66, 392],
    ];

    const melody = [
      523.25, 587.33, 659.25, 587.33, 493.88, 523.25, 587.33, 659.25,
      698.46, 659.25, 587.33, 523.25, 493.88, 440, 493.88, 523.25,
    ];

    let chordIndex = 0;
    let melodyIndex = 0;
    const padOscillators = [];

    const setPadChord = (index) => {
      padOscillators.forEach((osc) => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      });
      padOscillators.length = 0;

      chords[index].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.value = freq / 2;
        gain.gain.value = 0.018;

        osc.connect(gain);
        gain.connect(master);
        osc.start();

        padOscillators.push(osc);
      });
    };

    setPadChord(0);

    const playMelodyNote = () => {
      const freq = melody[melodyIndex % melody.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);

      osc.connect(gain);
      gain.connect(master);

      osc.start();
      osc.stop(ctx.currentTime + 0.6);

      melodyIndex += 1;

      if (melodyIndex % 4 === 0) {
        chordIndex = (chordIndex + 1) % chords.length;
        setPadChord(chordIndex);
      }
    };

    playMelodyNote();

    const melodyInterval = setInterval(playMelodyNote, 520);

    musicNodes = {
      melodyInterval,
      padOscillators,
      master,
    };
  } catch {
    // ignore
  }
}

export function stopBackgroundAmbience() {
  if (!musicNodes) return;

  if (musicNodes.melodyInterval) {
    clearInterval(musicNodes.melodyInterval);
  }

  musicNodes.padOscillators?.forEach((osc) => {
    try {
      osc.stop();
    } catch {
      // ignore
    }
  });

  try {
    musicNodes.master?.disconnect();
  } catch {
    // ignore
  }

  musicNodes = null;
}
