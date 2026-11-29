// Tiny WebAudio blips — no asset files. The AudioContext is created lazily on
// the first user gesture so browser autoplay policies don't block it.

const SOUND_KEY = "flexical:sound";
const VOLUME_KEY = "flexical:volume";
const OCTAVE_KEY = "flexical:octave";

/** Pitch range for the keystroke notes. */
export type Octave = "low" | "med" | "high";

let ctx: AudioContext | null = null;
let enabled = readEnabled();
let volume = readVolume();
let octave = readOctave();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

function readVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return 0.7;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.7;
  } catch {
    return 0.7;
  }
}

function readOctave(): Octave {
  try {
    const raw = localStorage.getItem(OCTAVE_KEY);
    return raw === "low" || raw === "high" ? raw : "med";
  } catch {
    return "med";
  }
}

/** Whether sound effects are currently enabled. */
export function isSoundOn(): boolean {
  return enabled;
}

/** Enable or disable sound effects (persisted locally). */
export function setSoundOn(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // ignore (private mode, quota, …)
  }
}

/** Internal volume, 0–1 (0 = mute). */
export function getVolume(): number {
  return volume;
}

export function setVolume(value: number): void {
  volume = Math.max(0, Math.min(1, value));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // ignore
  }
}

/** Pitch range for the notes. */
export function getOctave(): Octave {
  return octave;
}

export function setOctave(value: Octave): void {
  octave = value;
  try {
    localStorage.setItem(OCTAVE_KEY, value);
  } catch {
    // ignore
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function blip(freq: number, type: OscillatorType, peak: number, duration: number): void {
  if (!enabled || volume <= 0) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const level = peak * volume;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** Pitch multiplier for the selected octave. */
function pitchShift(): number {
  return octave === "low" ? 0.5 : octave === "high" ? 2 : 1;
}

// CDEFGAB, three octaves up from the octave below middle C (C3 → B5). The note
// for a keystroke is picked from the input's current length (stateless).
const SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const NOTES: number[] = [];
for (let octave = 3; octave <= 5; octave++) {
  const base = 261.63 * 2 ** (octave - 4); // C4 = middle C
  for (const semi of SEMITONES) NOTES.push(base * 2 ** (semi / 12));
}

/** Play the scale note for a 0-based position, clamping at the top note. */
export function click(index: number): void {
  const note = NOTES[Math.max(0, Math.min(index, NOTES.length - 1))];
  blip(note * pitchShift(), "square", 0.06, 0.06);
}

/** A low buzz for a rejected word or a disallowed key. */
export function beep(): void {
  blip(150 * pitchShift(), "sawtooth", 0.08, 0.18);
}
