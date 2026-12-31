import { GAME_CONFIG, SFX_CONFIG } from "./config.js";

/**
 * Efek suara dengan dukungan file MP3/WAV kustom (dipotong sesuai durasi animasi)
 * + fallback otomatis ke Web Audio API jika file kustom belum ditaruh di client/public/assets/audio/.
 */
let audioCtx = null;
const audioCache = new Map();

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Memutar file audio kustom dan otomatis berhenti tepat saat durasi animasi selesai.
 */
function playCustomClip(url, durationMs, fallbackFn) {
  if (!url || typeof Audio === "undefined") {
    fallbackFn();
    return;
  }

  let base = audioCache.get(url);
  if (!base) {
    base = new Audio(url);
    base.preload = "auto";
    audioCache.set(url, base);
  }

  const clip = base.cloneNode();
  clip.volume = 0.85;
  clip.currentTime = 0;

  let stopped = false;
  const timer = setTimeout(() => {
    stopped = true;
    clip.pause();
    clip.currentTime = 0;
  }, durationMs);

  clip.play().catch(() => {
    if (!stopped) {
      clearTimeout(timer);
      fallbackFn();
    }
  });
}

function fallbackCrunch() {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  [0, 0.14, 0.28].forEach((offset, i) => {
    const dur = 0.085;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let j = 0; j < bufferSize; j++) {
      data[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / bufferSize, 1.8) * 0.7;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1400 + i * 260;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.01, now + offset + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now + offset);
  });
}

function fallbackDrink() {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const dur = 0.48;
  const bufferSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI) * 0.6;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(650, now);
  filter.frequency.exponentialRampToValueAtTime(1900, now + 0.35);
  filter.Q.value = 3.2;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);

  [0.18, 0.38].forEach((offset) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(210, now + offset);
    osc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.12);
  });
}

export function playCrunchSfx() {
  playCustomClip(SFX_CONFIG.eatUrl, GAME_CONFIG.consumeDurationMs, fallbackCrunch);
}

export function playDrinkSfx() {
  playCustomClip(SFX_CONFIG.drinkUrl, GAME_CONFIG.consumeDurationMs, fallbackDrink);
}

export function playTicketOkSfx() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [587.33, 880].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + i * 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.18);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.09);
    osc.stop(now + i * 0.09 + 0.19);
  });
}

export function playTicketDenySfx() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [210, 165].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, now + i * 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, now + i * 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.12);
    osc.stop(now + i * 0.12 + 0.15);
  });
}
