'use client';

/**
 * ============================================================================
 * LIFE RPG — useSound HOOK
 * ============================================================================
 * Thin React wrapper around the `soundEngine` singleton in `sound.ts`.
 * Persists the mute preference to localStorage so it survives a reload.
 * ============================================================================
 */

import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from '@/lib/sound';
import type { SoundEffectKey } from '@/types/game';

const MUTE_STORAGE_KEY = 'life-rpg-sound-muted';

export interface UseSoundResult {
  /** Synthesize and play a named retro sound effect. */
  play: (effect: SoundEffectKey) => void;
  /** Whether sound is currently muted. */
  muted: boolean;
  /** Flip the mute state and persist the preference. */
  toggleMuted: () => void;
}

export function useSound(): UseSoundResult {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    setMuted(stored);
    soundEngine.setMuted(stored);
  }, []);

  const play = useCallback((effect: SoundEffectKey) => {
    soundEngine.play(effect);
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((previous) => {
      const next = !previous;
      soundEngine.setMuted(next);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      }
      return next;
    });
  }, []);

  return { play, muted, toggleMuted };
}
