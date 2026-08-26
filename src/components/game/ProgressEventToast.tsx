'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Award, Sparkles, X } from 'lucide-react';

import { useSound } from '@/hooks/useSound';
import { useGameEvents, useGameStore } from '@/store/useGameStore';

const DISPLAY_EVENT_TYPES = new Set(['LEVEL_UP', 'SKILL_LEVEL_UP', 'MILESTONE_COMPLETED']);

export default function ProgressEventToast() {
  const events = useGameEvents();
  const dismissEvent = useGameStore((state) => state.dismissEvent);
  const event = events.find((item) => DISPLAY_EVENT_TYPES.has(item.type));
  const reducedMotion = useReducedMotion();
  const { play } = useSound();

  useEffect(() => {
    if (!event) return;
    play(event.type === 'SKILL_LEVEL_UP' ? 'statLevelUp' : 'levelUp');
    if (!reducedMotion) {
      confetti({ particleCount: event.type === 'MILESTONE_COMPLETED' ? 45 : 65, spread: 58, origin: { y: 0.18 }, colors: ['#D4A343', '#F0CF7A', '#E8ECF4'] });
    }
    const timeout = window.setTimeout(() => dismissEvent(event.id), 5200);
    return () => window.clearTimeout(timeout);
  }, [event, reducedMotion, dismissEvent, play]);

  return (
    <AnimatePresence>
      {event && (
        <motion.div className="progress-event-toast" role="status" initial={reducedMotion ? false : { opacity: 0, y: -14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}>
          <span>{event.type === 'MILESTONE_COMPLETED' ? <Award aria-hidden="true" /> : <Sparkles aria-hidden="true" />}</span>
          <div><small>{event.type === 'MILESTONE_COMPLETED' ? 'Milestone reached' : 'Progress gained'}</small><strong>{event.message}</strong></div>
          <button type="button" onClick={() => dismissEvent(event.id)} aria-label="Dismiss progress notification"><X aria-hidden="true" /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
