/**
 * ============================================================================
 * LIFE RPG — CORE DOMAIN TYPES
 * ============================================================================
 * Single source of truth for every entity in the gamification system. The
 * Zustand store (`src/store/useGameStore.ts`), the Supabase schema
 * (`supabase/schema.sql`), and every UI component import their shapes from
 * this file. It is intentionally framework-agnostic — no React, Zustand, or
 * Supabase imports — so it can be shared by the store, a future server
 * action, or a mobile client without modification.
 *
 * CONVENTIONS
 * -----------
 * 1. XP is always a LIFETIME CUMULATIVE total (`Character.xp` and skill
 *    progress). `level` is DERIVED from xp via
 *    `xpForLevel(N) = 100 * N ** 1.5` (implemented in `src/lib/game-config.ts`)
 *    and cached on the record so components don't invert the curve on every
 *    render. The store owns this invariant: any action that mutates `xp`
 *    must recompute `level` in the same transaction.
 * 2. Timestamps are ISO-8601 strings (`ISODateString`) so state serializes
 *    cleanly through `zustand/persist` (localStorage) and maps 1:1 onto
 *    Postgres `timestamptz` columns.
 * 3. IDs are client-generated UUID v4 strings (`crypto.randomUUID()`), so
 *    the app is fully playable offline before a row ever reaches Supabase.
 * 4. Reward fields on `Quest`/`Boss` (`xpReward`, `goldReward`, and
 *    `skillRewards`) are BASE amounts. The store multiplies them by the
 *    active `DifficultyConfig` at completion time — designers author one
 *    intuitive number, difficulty does the scaling.
 * ============================================================================
 */

/* -------------------------------------------------------------------------- */
/*  Primitives                                                                */
/* -------------------------------------------------------------------------- */

/** ISO-8601 datetime string, e.g. `"2026-07-24T09:41:00.000Z"`. */
export type ISODateString = string;

/** Client-generated UUID v4 string. */
export type UUID = string;

import type { SkillReward } from '@/types/skills';

/* -------------------------------------------------------------------------- */
/*  Leveling / XP                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Computed (never persisted) breakdown of where a level bar sits, returned
 * by the `getLevelProgress()` selector in `src/lib/game-config.ts`.
 */
export interface LevelProgress {
  level: number;
  /** Lifetime cumulative XP this breakdown was computed from. */
  totalXp: number;
  /** XP earned since hitting `level`. */
  xpIntoLevel: number;
  /** XP required to go from `level` to `level + 1`. */
  xpForNextLevel: number;
  /** `xpIntoLevel / xpForNextLevel * 100`, clamped 0–100, for progress bars. */
  progressPercent: number;
}

/* -------------------------------------------------------------------------- */
/*  Difficulty                                                                */
/* -------------------------------------------------------------------------- */

export const DIFFICULTY_LEVELS = ['trivial', 'easy', 'medium', 'hard', 'epic'] as const;

export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

/** Static reward-scaling config for a difficulty tier, seeded in game-config.ts. */
export interface DifficultyConfig {
  key: Difficulty;
  label: string;
  xpMultiplier: number;
  goldMultiplier: number;
  /** Hex color used for difficulty pills/badges throughout the UI. */
  color: string;
}

/* -------------------------------------------------------------------------- */
/*  Quest Engine                                                              */
/* -------------------------------------------------------------------------- */

export const QUEST_TYPES = ['daily', 'main', 'side'] as const;
export type QuestType = (typeof QUEST_TYPES)[number];

export const QUEST_STATUSES = ['active', 'completed', 'failed', 'archived'] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const ACTIVITY_KINDS = ['practice', 'real_world'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const QUEST_ATTEMPT_STATUSES = ['started', 'completed', 'partial', 'skipped'] as const;
export type QuestAttemptStatus = (typeof QUEST_ATTEMPT_STATUSES)[number];

/** Integer 1–10, validated at action boundaries. */
export type PersonalDifficulty = number;

export interface QuestReflection {
  summary: string;
  whatHappened: string;
  whatWentWell: string;
  whatWasHard: string;
  whatLearned: string;
  nextTime: string;
  updatedAt: ISODateString;
}

export type QuestReflectionDraft = Omit<QuestReflection, 'updatedAt'>;

export interface QuestAttempt {
  id: UUID;
  questId: UUID;
  questTitleSnapshot: string;
  activityKind: ActivityKind;
  tagsSnapshot: string[];
  skillRewardsSnapshot: SkillReward[];
  anticipatedDifficulty: PersonalDifficulty;
  startNote: string;
  startedAt: ISODateString;
  status: QuestAttemptStatus;
  actualDifficulty: PersonalDifficulty | null;
  reflection: QuestReflection | null;
  finishedAt: ISODateString | null;
  earnedGlobalXp: number;
  earnedGold: number;
  earnedSkillRewards: SkillReward[];
}

export const RECURRENCE_TYPES = ['once', 'daily', 'weekdays', 'weekly', 'custom'] as const;
export type RecurrenceType = (typeof RECURRENCE_TYPES)[number];

export interface QuestRecurrence {
  type: RecurrenceType;
  /** Only used when `type` is `'weekly'` or `'custom'`. 0 = Sunday … 6 = Saturday. */
  daysOfWeek?: number[];
}

/**
 * A single unit of work in the quest engine. Dailies reset on their
 * recurrence schedule (tracked via `lastCompletedAt` + `streak`); Main and
 * Side quests are one-shot unless a recurrence is explicitly set on them.
 * Repeated practice is modeled as recurring Dailies rather than a separate
 * entity, keeping the engine to one concept.
 */
export interface Quest {
  id: UUID;
  title: string;
  description: string;
  type: QuestType;
  activityKind: ActivityKind;
  status: QuestStatus;
  difficulty: Difficulty;
  /** Base per-subskill XP awarded on completion — see file header, convention 4. */
  skillRewards: SkillReward[];
  /** Base flat XP added to the character level on completion. */
  xpReward: number;
  /** Base gold awarded on completion. */
  goldReward: number;
  /** `lucide-react` icon name. */
  icon: string;
  tags: string[];
  recurrence: QuestRecurrence;
  /** Consecutive on-schedule completions. Resets to 0 on a missed cycle. */
  streak: number;
  bestStreak: number;
  /** If set, completing this quest damages the linked Boss. */
  linkedBossId: UUID | null;
  /** HP dealt to the linked Boss per completion. Ignored if no boss linked. */
  bossDamage: number;
  dueDate: ISODateString | null;
  /** Timestamp of the most recent completion — drives daily reset logic. */
  lastCompletedAt: ISODateString | null;
  /** Timestamp of final completion, for one-shot Main/Side quests. */
  completedAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Fields required to create a new quest — the store fills in the rest. */
export type QuestDraft = Pick<
  Quest,
  | 'title'
  | 'description'
  | 'type'
  | 'activityKind'
  | 'difficulty'
  | 'skillRewards'
  | 'xpReward'
  | 'goldReward'
  | 'icon'
  | 'tags'
  | 'recurrence'
  | 'dueDate'
  | 'linkedBossId'
  | 'bossDamage'
>;

/* -------------------------------------------------------------------------- */
/*  Boss Battles / Raids                                                      */
/* -------------------------------------------------------------------------- */

export const BOSS_STATUSES = ['active', 'defeated', 'failed'] as const;
export type BossStatus = (typeof BOSS_STATUSES)[number];

/** A narrative beat triggered when the boss's HP crosses a threshold. */
export interface BossPhase {
  /** HP percentage (0–100) at or below which this phase becomes active. */
  thresholdPercent: number;
  label: string;
  message: string;
}

/**
 * A long-term goal (exam prep, project launch, fitness milestone) modeled as
 * a multi-day encounter. Quests with `linkedBossId` set deal `bossDamage` on
 * completion; the boss is Defeated when `currentHp` reaches 0 before
 * `deadline`, or Failed if `deadline` passes first.
 */
export interface Boss {
  id: UUID;
  name: string;
  description: string;
  /** Free-text grouping, e.g. `"Exam Prep"`, `"Project Launch"`. */
  category: string;
  maxHp: number;
  currentHp: number;
  status: BossStatus;
  difficulty: Difficulty;
  /** Optional bonus subskill XP awarded on defeat, on top of `xpReward`. */
  skillRewards: SkillReward[];
  xpReward: number;
  goldReward: number;
  /** Optional `ShopItem.id` granted to the inventory on defeat. */
  itemRewardId: UUID | null;
  /** Sorted ascending by `thresholdPercent`; drives BossBattle UI beats. */
  phases: BossPhase[];
  /** Sprite/illustration key resolved by the UI layer. */
  spriteTheme: string;
  startDate: ISODateString;
  deadline: ISODateString;
  defeatedAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Fields required to create a new boss — the store derives the rest. */
export type BossDraft = Pick<
  Boss,
  | 'name'
  | 'description'
  | 'category'
  | 'maxHp'
  | 'difficulty'
  | 'skillRewards'
  | 'xpReward'
  | 'goldReward'
  | 'itemRewardId'
  | 'phases'
  | 'spriteTheme'
  | 'deadline'
>;

/* -------------------------------------------------------------------------- */
/*  Inventory & Reward Shop                                                   */
/* -------------------------------------------------------------------------- */

export const ITEM_TYPES = ['real_world_reward', 'cosmetic', 'consumable'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_RARITIES = ['common', 'rare', 'epic', 'legendary'] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];

/** `'title'` is an earned flair line (e.g. "Bug Slayer") layered above the
 *  base `Character.characterClass` — distinct from it, not a replacement. */
export const COSMETIC_SLOTS = ['avatarFrame', 'title', 'banner', 'badge'] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

/** A catalog entry in the Reward Shop. */
export interface ShopItem {
  id: UUID;
  name: string;
  description: string;
  type: ItemType;
  rarity: ItemRarity;
  cost: number;
  /** `lucide-react` icon name. */
  icon: string;
  /** Set only when `type === 'cosmetic'`. */
  cosmeticSlot: CosmeticSlot | null;
  requiredLevel: number;
  /** `null` = unlimited purchases (typical for `real_world_reward`). */
  maxOwnable: number | null;
  /** Soft-delete flag so past purchases stay valid after an item is retired. */
  isActive: boolean;
}

/** One owned stack of a `ShopItem` in the character's inventory. */
export interface InventoryEntry {
  itemId: UUID;
  quantity: number;
  /** Only meaningful for `cosmetic` items with a `cosmeticSlot`. */
  equipped: boolean;
  acquiredAt: ISODateString;
}

/**
 * Immutable ledger row written every time gold is spent — the audit trail
 * for the shop, and the "claim ticket" for real-world rewards.
 */
export interface PurchaseRecord {
  id: UUID;
  itemId: UUID;
  /** Item name at purchase time, preserved even if the item is edited later. */
  itemNameSnapshot: string;
  costPaid: number;
  purchasedAt: ISODateString;
  /** For `real_world_reward` items: has the reward actually been taken? */
  redeemed: boolean;
  redeemedAt: ISODateString | null;
}

/* -------------------------------------------------------------------------- */
/*  Themes                                                                    */
/* -------------------------------------------------------------------------- */

/** `'classic'` ships unlocked by default; the other three are earned. */
export const THEME_IDS = ['classic', 'retro8bit', 'cyberpunkNeon', 'darkFantasy'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const SOUND_PACK_IDS = ['default8bit', 'synthwave', 'orchestralDark'] as const;
export type SoundPackId = (typeof SOUND_PACK_IDS)[number];

/** Static config for an unlockable visual/audio theme, seeded in game-config.ts. */
export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  unlockLevel: number;
  unlockCostGold: number;
  /** Three representative hex colors, used for the theme-picker swatch. */
  previewColors: [string, string, string];
  fontFamily: string;
  soundPack: SoundPackId;
}

/* -------------------------------------------------------------------------- */
/*  Audio                                                                     */
/* -------------------------------------------------------------------------- */

export const SOUND_EFFECT_KEYS = [
  'questComplete',
  'levelUp',
  'statLevelUp',
  'bossHit',
  'bossDefeated',
  'purchase',
  'coinCollect',
  'streakSaved',
  'itemEquip',
  'error',
] as const;

export type SoundEffectKey = (typeof SOUND_EFFECT_KEYS)[number];

/* -------------------------------------------------------------------------- */
/*  Character                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The single player-controlled character. In local/offline mode this is the
 * only record in the store; once Supabase auth is connected, `userId` links
 * it to `auth.users` and the shape mirrors the `characters` table row.
 */
export interface Character {
  id: UUID;
  /** `null` until Supabase auth is connected — `null` means local-only save. */
  userId: UUID | null;
  name: string;
  /** User-editable flavor text, e.g. `"Full-Stack Adventurer"`. */
  characterClass: string;
  avatarUrl: string | null;
  /** Lifetime cumulative character XP — see file header, convention 1. */
  xp: number;
  /** Cached level derived from `xp`. */
  level: number;
  gold: number;
  equippedTheme: ThemeId;
  equippedCosmetics: Partial<Record<CosmeticSlot, UUID>>;
  /** Consecutive days with at least one quest completed. */
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* -------------------------------------------------------------------------- */
/*  Event Log (toast + particle/sound triggers)                               */
/* -------------------------------------------------------------------------- */

export const GAME_EVENT_TYPES = [
  'QUEST_COMPLETED',
  'QUEST_ATTEMPTED',
  'LEVEL_UP',
  'SKILL_LEVEL_UP',
  'MILESTONE_COMPLETED',
  'BOSS_DAMAGED',
  'BOSS_DEFEATED',
  'BOSS_FAILED',
  'ITEM_PURCHASED',
  'STREAK_MILESTONE',
  'STREAK_LOST',
  'THEME_UNLOCKED',
] as const;

export type GameEventType = (typeof GAME_EVENT_TYPES)[number];

/**
 * A transient, user-facing event emitted by store actions. The UI layer
 * subscribes to these to fire toasts, confetti bursts, and sound effects
 * without every component needing to know *why* an XP change happened.
 */
export interface GameEvent {
  id: UUID;
  type: GameEventType;
  message: string;
  /** Loosely-typed extra context, e.g. `{ subskillId: '...', newLevel: 4 }`. */
  payload?: Record<string, unknown>;
  createdAt: ISODateString;
}
