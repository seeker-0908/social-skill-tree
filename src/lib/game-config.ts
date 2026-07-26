/**
 * ============================================================================
 * LIFE RPG — GAME CONFIGURATION & RULES ENGINE
 * ============================================================================
 * Every tunable number in the game lives here: the XP curve, difficulty
 * multipliers, stat/theme metadata, and streak milestones. `useGameStore.ts`
 * imports these to compute rewards; nothing in this file touches React,
 * Zustand, or Supabase, so it can be unit-tested in complete isolation.
 * ============================================================================
 */

import { CHARACTER_ARCHETYPES, STAT_KEYS } from '@/types/game';
import type {
  Character,
  CharacterArchetype,
  Difficulty,
  DifficultyConfig,
  ItemRarity,
  LevelProgress,
  StatBlock,
  StatDefinition,
  StatKey,
  StatRewardMap,
  ThemeDefinition,
  ThemeId,
} from '@/types/game';

/* -------------------------------------------------------------------------- */
/*  XP Curve                                                                  */
/* -------------------------------------------------------------------------- */

/** Base multiplier in the leveling curve `100 * N^1.5`. */
export const XP_CURVE_BASE = 100;

/** Exponent in the leveling curve `100 * N^1.5`. */
export const XP_CURVE_EXPONENT = 1.5;

/**
 * XP required to advance FROM `level` TO `level + 1`.
 * `xpRequiredForLevel(1) === 100`, `xpRequiredForLevel(2) ≈ 283`, and so on —
 * a non-linear curve where every level costs meaningfully more than the last.
 */
export function xpRequiredForLevel(level: number): number {
  return Math.round(XP_CURVE_BASE * Math.pow(Math.max(1, level), XP_CURVE_EXPONENT));
}

/**
 * Walks the curve to turn a lifetime cumulative XP total into a level plus
 * the leftover XP banked toward the next one. O(level) — trivially fast for
 * any realistic level range.
 */
export function calculateLevel(totalXp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let cost = xpRequiredForLevel(level);
  while (remaining >= cost) {
    remaining -= cost;
    level += 1;
    cost = xpRequiredForLevel(level);
  }
  return { level, xpIntoLevel: remaining, xpForNextLevel: cost };
}

/** Selector used by `CharacterSheet` and any level/progress bar in the UI. */
export function getLevelProgress(totalXp: number): LevelProgress {
  const { level, xpIntoLevel, xpForNextLevel } = calculateLevel(totalXp);
  const progressPercent = xpForNextLevel > 0 ? Math.min(100, Math.max(0, (xpIntoLevel / xpForNextLevel) * 100)) : 100;
  return { level, totalXp, xpIntoLevel, xpForNextLevel, progressPercent };
}

/* -------------------------------------------------------------------------- */
/*  Difficulty                                                                */
/* -------------------------------------------------------------------------- */

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  trivial: { key: 'trivial', label: 'Trivial', xpMultiplier: 0.5, goldMultiplier: 0.5, color: '#94a3b8' },
  easy: { key: 'easy', label: 'Easy', xpMultiplier: 1, goldMultiplier: 1, color: '#22c55e' },
  medium: { key: 'medium', label: 'Medium', xpMultiplier: 1.5, goldMultiplier: 1.5, color: '#eab308' },
  hard: { key: 'hard', label: 'Hard', xpMultiplier: 2.25, goldMultiplier: 2, color: '#f97316' },
  epic: { key: 'epic', label: 'Epic', xpMultiplier: 3.5, goldMultiplier: 3, color: '#dc2626' },
};

/** Applies a difficulty's XP multiplier to a base reward, e.g. a quest's `xpReward`. */
export function applyDifficultyToXp(baseXp: number, difficulty: Difficulty): number {
  return Math.round(baseXp * DIFFICULTY_CONFIGS[difficulty].xpMultiplier);
}

/** Applies a difficulty's gold multiplier to a base reward, e.g. a quest's `goldReward`. */
export function applyDifficultyToGold(baseGold: number, difficulty: Difficulty): number {
  return Math.round(baseGold * DIFFICULTY_CONFIGS[difficulty].goldMultiplier);
}

/** Applies a difficulty's XP multiplier across every stat in a `StatRewardMap`. */
export function applyDifficultyToStatRewards(rewards: StatRewardMap, difficulty: Difficulty): StatRewardMap {
  const multiplier = DIFFICULTY_CONFIGS[difficulty].xpMultiplier;
  const scaled: StatRewardMap = {};
  for (const key of STAT_KEYS) {
    const value = rewards[key];
    if (value !== undefined) {
      scaled[key] = Math.round(value * multiplier);
    }
  }
  return scaled;
}

/* -------------------------------------------------------------------------- */
/*  Stats                                                                     */
/* -------------------------------------------------------------------------- */

export const STAT_DEFINITIONS: Record<StatKey, StatDefinition> = {
  STR: {
    key: 'STR',
    label: 'Strength',
    shortLabel: 'STR',
    description: 'Fitness, endurance, combat sports, and physical habits.',
    color: '#ef4444',
    icon: 'Dumbbell',
  },
  INT: {
    key: 'INT',
    label: 'Intelligence',
    shortLabel: 'INT',
    description: 'Academics, STEM/engineering study, coding, and languages.',
    color: '#3b82f6',
    icon: 'Brain',
  },
  DEX: {
    key: 'DEX',
    label: 'Dexterity',
    shortLabel: 'DEX',
    description: 'Musical instruments, video editing, and fine crafts.',
    color: '#22c55e',
    icon: 'Music',
  },
  CHA: {
    key: 'CHA',
    label: 'Charisma',
    shortLabel: 'CHA',
    description: 'Social skills, public speaking, and leadership.',
    color: '#f59e0b',
    icon: 'Sparkles',
  },
  WIL: {
    key: 'WIL',
    label: 'Willpower',
    shortLabel: 'WIL',
    description: 'Streak tracking, focus sessions, and daily habit consistency.',
    color: '#a855f7',
    icon: 'Flame',
  },
};

export function createDefaultStats(): StatBlock {
  return STAT_KEYS.reduce((acc, key) => {
    acc[key] = { key, xp: 0, level: 1 };
    return acc;
  }, {} as StatBlock);
}

/** Highest-leveled stat rendered as flavor text on the character sheet. */
export function getCharacterArchetype(stats: StatBlock): CharacterArchetype {
  let topKey: StatKey = 'STR';
  let topLevel = -Infinity;
  let topXp = -Infinity;
  for (const key of STAT_KEYS) {
    const stat = stats[key];
    if (stat.level > topLevel || (stat.level === topLevel && stat.xp > topXp)) {
      topKey = key;
      topLevel = stat.level;
      topXp = stat.xp;
    }
  }
  return CHARACTER_ARCHETYPES[topKey];
}

/* -------------------------------------------------------------------------- */
/*  Themes                                                                    */
/* -------------------------------------------------------------------------- */

export const THEME_DEFINITIONS: Record<ThemeId, ThemeDefinition> = {
  classic: {
    id: 'classic',
    name: 'Classic',
    description: 'Clean parchment-and-ink baseline HUD. Unlocked from the start.',
    unlockLevel: 1,
    unlockCostGold: 0,
    previewColors: ['#f8fafc', '#6366f1', '#1e293b'],
    fontFamily: 'var(--font-sans)',
    soundPack: 'default8bit',
  },
  retro8bit: {
    id: 'retro8bit',
    name: 'Retro 8-Bit',
    description: 'Chunky pixel borders, NES-era palette, blocky progress bars.',
    unlockLevel: 5,
    unlockCostGold: 250,
    previewColors: ['#0f380f', '#8bac0f', '#e0f8cf'],
    fontFamily: 'var(--font-pixel)',
    soundPack: 'default8bit',
  },
  cyberpunkNeon: {
    id: 'cyberpunkNeon',
    name: 'Cyberpunk Neon',
    description: 'Glowing magenta/cyan HUD panels over a dark grid.',
    unlockLevel: 10,
    unlockCostGold: 500,
    previewColors: ['#0d0221', '#ff2079', '#00f0ff'],
    fontFamily: 'var(--font-mono)',
    soundPack: 'synthwave',
  },
  darkFantasy: {
    id: 'darkFantasy',
    name: 'Dark Fantasy',
    description: 'Gothic parchment, candlelit gold accents, ornate borders.',
    unlockLevel: 15,
    unlockCostGold: 750,
    previewColors: ['#1a1523', '#b08d57', '#7f1d1d'],
    fontFamily: 'var(--font-serif)',
    soundPack: 'orchestralDark',
  },
};

/* -------------------------------------------------------------------------- */
/*  Shop / Rarity                                                             */
/* -------------------------------------------------------------------------- */

export const RARITY_COLORS: Record<ItemRarity, string> = {
  common: '#94a3b8',
  rare: '#3b82f6',
  epic: '#a855f7',
  legendary: '#f59e0b',
};

/* -------------------------------------------------------------------------- */
/*  Streaks                                                                   */
/* -------------------------------------------------------------------------- */

/** Character-level streak lengths (in days) that fire a `STREAK_MILESTONE` event. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

/* -------------------------------------------------------------------------- */
/*  Character Factory                                                        */
/* -------------------------------------------------------------------------- */

/** Builds a brand-new save file — used for first launch and `resetGame()`. */
export function createNewCharacter(name: string): Character {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    userId: null,
    name,
    characterClass: 'Full-Stack Adventurer',
    avatarUrl: null,
    xp: 0,
    level: 1,
    gold: 50,
    stats: createDefaultStats(),
    equippedTheme: 'classic',
    equippedCosmetics: {},
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    createdAt: now,
    updatedAt: now,
  };
}
