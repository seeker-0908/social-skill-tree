/**
 * ============================================================================
 * LIFE RPG — RETRO SOUND SYNTHESIS ENGINE
 * ============================================================================
 * Every sound effect is synthesized in-browser with the Web Audio API —
 * short bursts of square/triangle/sawtooth oscillators shaped by a gain
 * envelope, chiptune-style. No audio files, no network requests, works
 * completely offline. `useSound.ts` wraps this singleton in a React hook.
 * ============================================================================
 */

import type { SoundEffectKey } from '@/types/game';

type NoteShape = OscillatorType;

interface Note {
  /** Frequency in Hz. */
  frequency: number;
  /** Duration in seconds. */
  duration: number;
  /** Delay from the start of the sequence, in seconds. */
  delay?: number;
  shape?: NoteShape;
  /** Peak gain, 0–1. */
  gain?: number;
}

/** Equal-temperament note frequencies (A4 = 440Hz), named for readability below. */
const NOTE = {
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  E6: 1318.51,
  G6: 1567.98,
} as const;

const SOUND_SEQUENCES: Record<SoundEffectKey, Note[]> = {
  questComplete: [
    { frequency: NOTE.C5, duration: 0.08, shape: 'square', gain: 0.18 },
    { frequency: NOTE.E5, duration: 0.08, delay: 0.07, shape: 'square', gain: 0.18 },
    { frequency: NOTE.G5, duration: 0.16, delay: 0.14, shape: 'square', gain: 0.2 },
  ],
  levelUp: [
    { frequency: NOTE.C5, duration: 0.09, shape: 'square', gain: 0.2 },
    { frequency: NOTE.E5, duration: 0.09, delay: 0.09, shape: 'square', gain: 0.2 },
    { frequency: NOTE.G5, duration: 0.09, delay: 0.18, shape: 'square', gain: 0.2 },
    { frequency: NOTE.C6, duration: 0.35, delay: 0.27, shape: 'square', gain: 0.26 },
  ],
  statLevelUp: [
    { frequency: NOTE.E5, duration: 0.07, shape: 'triangle', gain: 0.18 },
    { frequency: NOTE.G5, duration: 0.18, delay: 0.07, shape: 'triangle', gain: 0.2 },
  ],
  bossHit: [
    { frequency: 130, duration: 0.09, shape: 'sawtooth', gain: 0.22 },
    { frequency: 90, duration: 0.12, delay: 0.05, shape: 'sawtooth', gain: 0.18 },
  ],
  bossDefeated: [
    { frequency: NOTE.C5, duration: 0.1, shape: 'square', gain: 0.2 },
    { frequency: NOTE.G5, duration: 0.1, delay: 0.1, shape: 'square', gain: 0.2 },
    { frequency: NOTE.E5, duration: 0.1, delay: 0.2, shape: 'square', gain: 0.2 },
    { frequency: NOTE.C6, duration: 0.1, delay: 0.3, shape: 'square', gain: 0.22 },
    { frequency: NOTE.G6, duration: 0.45, delay: 0.4, shape: 'square', gain: 0.3 },
  ],
  purchase: [
    { frequency: NOTE.A4, duration: 0.06, shape: 'square', gain: 0.16 },
    { frequency: NOTE.C5, duration: 0.1, delay: 0.05, shape: 'square', gain: 0.18 },
  ],
  coinCollect: [
    { frequency: NOTE.B5, duration: 0.05, shape: 'square', gain: 0.16 },
    { frequency: NOTE.E6, duration: 0.1, delay: 0.05, shape: 'square', gain: 0.18 },
  ],
  streakSaved: [
    { frequency: NOTE.F4, duration: 0.08, shape: 'triangle', gain: 0.18 },
    { frequency: NOTE.A4, duration: 0.08, delay: 0.08, shape: 'triangle', gain: 0.18 },
    { frequency: NOTE.C5, duration: 0.18, delay: 0.16, shape: 'triangle', gain: 0.2 },
  ],
  itemEquip: [
    { frequency: NOTE.G4, duration: 0.05, shape: 'square', gain: 0.14 },
    { frequency: NOTE.C5, duration: 0.08, delay: 0.04, shape: 'square', gain: 0.16 },
  ],
  error: [
    { frequency: NOTE.A3, duration: 0.12, shape: 'sawtooth', gain: 0.16 },
    { frequency: 140, duration: 0.16, delay: 0.1, shape: 'sawtooth', gain: 0.16 },
  ],
};

class SoundEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
    if (!this.context) {
      this.context = new AudioContext();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') {
      void this.context.resume();
    }
    return this.context;
  }

  private scheduleNote(note: Note, startTime: number): void {
    const ctx = this.context;
    if (!ctx || !this.masterGain) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = note.shape ?? 'square';
    oscillator.frequency.setValueAtTime(note.frequency, startTime);

    const peak = note.gain ?? 0.2;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);

    oscillator.connect(gain);
    gain.connect(this.masterGain);
    oscillator.start(startTime);
    oscillator.stop(startTime + note.duration + 0.02);
  }

  /** Mute/unmute all future sounds. Does not affect notes already scheduled. */
  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  /** Set the master volume, 0–1. */
  setVolume(volume: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.min(1, Math.max(0, volume));
    }
  }

  /** Synthesizes and plays a named sound effect. No-ops silently if muted or unsupported. */
  play(effect: SoundEffectKey): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sequence = SOUND_SEQUENCES[effect];
    const startTime = ctx.currentTime;
    for (const note of sequence) {
      this.scheduleNote(note, startTime + (note.delay ?? 0));
    }
  }
}

/** Module-level singleton — one AudioContext for the whole app. */
export const soundEngine = new SoundEngine();
