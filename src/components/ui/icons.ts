/**
 * ============================================================================
 * LIFE RPG — ICON REGISTRY
 * ============================================================================
 * Quests, bosses, and shop items store their icon as a plain string (so the
 * data stays serializable and framework-agnostic — see `game.ts`). This
 * file is the one place that resolves those strings to real `lucide-react`
 * components, imported explicitly rather than via `import *` so bundlers
 * can tree-shake everything that isn't actually used.
 * ============================================================================
 */

import {
  BookOpen,
  Brain,
  Bug,
  Check,
  ChevronDown,
  Code2,
  Coins,
  Crown,
  Dumbbell,
  Flag,
  Flame,
  Gamepad2,
  Gift,
  Guitar,
  Languages,
  type LucideIcon,
  Medal,
  MessageCircle,
  Music,
  Pencil,
  Pizza,
  Plus,
  Rocket,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Swords,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export const ICON_MAP = {
  BookOpen,
  Brain,
  Bug,
  Check,
  ChevronDown,
  Code2,
  Coins,
  Crown,
  Dumbbell,
  Flag,
  Flame,
  Gamepad2,
  Gift,
  Guitar,
  Languages,
  Medal,
  MessageCircle,
  Music,
  Pencil,
  Pizza,
  Plus,
  Rocket,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Swords,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICON_MAP;

/** Resolves a stored icon-name string to a component, falling back to a generic star for unrecognized names. */
export function resolveIcon(name: string): LucideIcon {
  return (ICON_MAP as Record<string, LucideIcon>)[name] ?? Star;
}
