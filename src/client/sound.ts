// Tiny WebAudio blips — no asset files. The AudioContext is created lazily and
// resumed from a user gesture so browser autoplay policies don't block it.

const VOLUME_KEY = "flexical:volume";
const OCTAVE_KEY = "flexical:octave";

/** Pitch range for the keystroke notes. */
export type Octave = "low" | "med" | "high";

const DEFAULT_VOLUME = 0.7;

let ctx: AudioContext | null = null;
let volume = readVolume();
let octave = readOctave();

function readVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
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

/** Internal volume, 0–1 (0 = mute). Not the system volume. */
export function getVolume(): number {
  return volume;
}

export function setVolume(value: number): void {
  volume = Math.max(0, Math.min(1, value));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // ignore (private mode, quota, …)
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
  return ctx;
}

/** Create/resume the audio context from a user gesture (unlocks mobile audio). */
export function unlockSound(): void {
  const c = audio();
  if (c && c.state === "suspended") void c.resume();
}

/** Run `build` with a ready context (creating/resuming it as needed). */
function withContext(build: (c: AudioContext, t: number) => void): void {
  if (volume <= 0) return;
  const c = audio();
  if (!c) return;
  const go = (): void => build(c, c.currentTime);
  // Mobile browsers start the context suspended inside the first gesture; play
  // once it has actually resumed.
  if (c.state === "suspended") c.resume().then(go).catch(() => undefined);
  else go();
}

function blip(freq: number, type: OscillatorType, peak: number, duration: number): void {
  withContext((c, t) => {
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
  });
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
  blip(note * pitchShift(), "square", 0.12, 0.06);
}

/** A low buzz for a rejected word or a disallowed key. */
export function beep(): void {
  blip(150 * pitchShift(), "sawtooth", 0.18, 0.18);
}

/** A soft two-note "already got that one" — distinct from the error buzz. */
export function alreadyFound(): void {
  const shift = pitchShift();
  blip(620 * shift, "triangle", 0.14, 0.09);
  setTimeout(() => blip(470 * shift, "triangle", 0.14, 0.13), 95);
}

/** A fast rising run of `length` notes (one per letter) when a word scores. */
export function success(length: number): void {
  const shift = pitchShift();
  const n = Math.max(1, Math.min(Math.trunc(length), 24));
  for (let i = 0; i < n; i++) {
    const octave = Math.floor(i / SEMITONES.length);
    const semi = SEMITONES[i % SEMITONES.length];
    const freq = 523.25 * 2 ** octave * 2 ** (semi / 12) * shift; // C5 upward
    const last = i === n - 1;
    setTimeout(
      () => blip(freq, "sine", last ? 0.22 : 0.18, last ? 0.18 : 0.09),
      i * 50,
    );
  }
}

/** A quick rising "swish" when the letters are shuffled. */
export function shuffleSound(): void {
  withContext((c, t) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(300 * pitchShift(), t);
    osc.frequency.exponentialRampToValueAtTime(900 * pitchShift(), t + 0.14);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12 * volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  });
}

/** A short filtered-noise rustle — like filing a piece of paper. */
export function paper(): void {
  withContext((c, t) => {
    const duration = 0.24;
    const frames = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1400;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.2 * volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + duration);
  });
}
