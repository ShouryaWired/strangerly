"use client";

/**
 * Tiny WebAudio blips — no audio files, no network. Sounds are enabled by
 * default and remembered per browser.
 */

const KEY = "strangerly.sound";
let ctx: AudioContext | null = null;

export function soundEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
}

function tone(freq: number, at: number, duration: number, gain = 0.06, type: OscillatorType = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + at);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + duration + 0.02);
}

function ensureContext() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

type Cue = "message" | "connected" | "skip" | "error";

export function play(cue: Cue) {
  if (!soundEnabled()) return;
  try {
    ensureContext();
    if (!ctx) return;
    if (cue === "message") {
      tone(880, 0, 0.09, 0.045);
      tone(1320, 0.07, 0.12, 0.035);
    } else if (cue === "connected") {
      tone(523.25, 0, 0.12, 0.05);
      tone(659.25, 0.09, 0.12, 0.05);
      tone(783.99, 0.18, 0.2, 0.05);
    } else if (cue === "skip") {
      tone(440, 0, 0.1, 0.04, "triangle");
      tone(330, 0.06, 0.14, 0.04, "triangle");
    } else {
      tone(220, 0, 0.18, 0.05, "triangle");
      tone(196, 0.14, 0.24, 0.05, "triangle");
    }
  } catch {
    /* audio is optional */
  }
}
