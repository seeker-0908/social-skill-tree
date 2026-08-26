/**
 * ============================================================================
 * LIFE RPG — GAME STORE (Zustand)
 * ============================================================================
 * Single Zustand store holding the entire game state: character, quests,
 * bosses, shop, inventory, and a transient event log that the UI layer
 * listens to for toasts, confetti, and sound triggers. Persisted to
 * localStorage so the app is fully playable offline, with no Supabase
 * connection required — see `supabase/schema.sql` for the cloud-sync shape.
 *
 * Hydration: `skipHydration: true` is set below because Next.js renders this
 * store on the server first, where `localStorage` does not exist. Any
 * top-level game component should call `useStoreHydration()` once to trigger
 * the manual rehydrate and know when persisted data is actually on screen.
 * That same rehydrate also runs `refreshOnLoad()` (daily quest resets, boss
 * deadline sweeps, streak-lapse detection) exactly once, right as real data
 * comes in — components don't need to call it themselves.
 * ============================================================================
 */

import { useShallow } from 'zustand/react/shallow';
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type {
  Boss,
  BossDraft,
  BossStatus,
  Character,
  GameEvent,
  GameEventType,
  InventoryEntry,
  PurchaseRecord,
  Quest,
  QuestAttempt,
  QuestDraft,
  QuestReflectionDraft,
  QuestRecurrence,
  QuestStatus,
  ShopItem,
  ThemeId,
  UUID,
} from '../types/game';
import type { SkillProgressMap, SubskillId } from '../types/skills';
import type { MilestoneProgressMap } from '../types/milestones';

import {
  STREAK_MILESTONES,
  THEME_DEFINITIONS,
  createNewCharacter,
  getLevelProgress,
} from '../lib/game-config';
import {
  addSkillRewards,
  getSubskillById,
  getSubskillXp,
} from '../lib/skill-config';
import { migratePersistedState } from '../lib/persistence-migration';
import { calculateExperienceRewards, isPersonalDifficulty } from '../lib/quest-progression';
import { MILESTONES } from '../lib/milestone-config';
import { evaluateMilestones } from '../lib/milestone-progression';

const nonBrowserStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

/* -------------------------------------------------------------------------- */
/*  Date helpers (local-time, "did I do this today" comparisons)             */
/* -------------------------------------------------------------------------- */

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isoDateKey(iso: string | null): string | null {
  return iso ? dateKey(new Date(iso)) : null;
}

function todayKey(): string {
  return dateKey(new Date());
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

function isScheduledOn(recurrence: QuestRecurrence, date: Date): boolean {
  switch (recurrence.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return date.getDay() >= 1 && date.getDay() <= 5;
    case 'weekly':
    case 'custom':
      return recurrence.daysOfWeek?.includes(date.getDay()) ?? false;
    case 'once':
    default:
      return false;
  }
}

/** Walks backward up to a week to find the last day this recurrence was due. */
function mostRecentScheduledKeyBefore(recurrence: QuestRecurrence, before: Date): string {
  const cursor = new Date(before);
  for (let i = 0; i < 8; i += 1) {
    cursor.setDate(cursor.getDate() - 1);
    if (isScheduledOn(recurrence, cursor)) return dateKey(cursor);
  }
  return dateKey(cursor);
}

/* -------------------------------------------------------------------------- */
/*  Event factory                                                             */
/* -------------------------------------------------------------------------- */

function createEvent(type: GameEventType, message: string, payload?: Record<string, unknown>): GameEvent {
  return {
    id: crypto.randomUUID(),
    type,
    message,
    payload,
    createdAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/*  Recurring quest reset                                                     */
/* -------------------------------------------------------------------------- */

function refreshRecurringQuests(quests: Quest[]): Quest[] {
  const now = new Date();
  const today = dateKey(now);
  const nowISO = now.toISOString();

  return quests.map((quest) => {
    if (quest.recurrence.type === 'once') return quest;

    const lastKey = isoDateKey(quest.lastCompletedAt);
    if (lastKey === today) return quest;

    const lastScheduledKey = mostRecentScheduledKeyBefore(quest.recurrence, now);

    if (quest.status === 'completed') {
      const streakIntact = lastKey === lastScheduledKey;
      return {
        ...quest,
        status: 'active' as QuestStatus,
        streak: streakIntact ? quest.streak : 0,
        updatedAt: nowISO,
      };
    }

    if (quest.status === 'active' && lastKey !== null && lastKey !== lastScheduledKey) {
      return { ...quest, streak: 0, updatedAt: nowISO };
    }

    return quest;
  });
}

/* -------------------------------------------------------------------------- */
/*  Seed / starter data                                                       */
/* -------------------------------------------------------------------------- */

function createSeedBoss(): Boss {
  const now = new Date();
  const deadline = new Date(now);
  deadline.setDate(deadline.getDate() + 21);
  const nowISO = now.toISOString();
  return {
    id: crypto.randomUUID(),
    name: 'The Cloud Certification Exam',
    description: 'A three-week gauntlet of study sessions standing between you and the certification.',
    category: 'Exam Prep',
    maxHp: 500,
    currentHp: 500,
    status: 'active',
    difficulty: 'hard',
    skillRewards: [],
    xpReward: 300,
    goldReward: 200,
    itemRewardId: null,
    phases: [
      { thresholdPercent: 50, label: 'Halfway There', message: 'The material is starting to click.' },
      { thresholdPercent: 20, label: 'Final Countdown', message: 'Exam day is close — just the hard topics left.' },
    ],
    spriteTheme: 'exam-gauntlet',
    startDate: nowISO,
    deadline: deadline.toISOString(),
    defeatedAt: null,
    createdAt: nowISO,
    updatedAt: nowISO,
  };
}

function createSeedQuests(bossId: UUID): Quest[] {
  const now = new Date().toISOString();

  return [
    {
      id: crypto.randomUUID(),
      title: 'Start a conversation with someone',
      description: 'Take the first step and open a real conversation.',
      type: 'daily',
      activityKind: 'real_world',
      status: 'active',
      difficulty: 'medium',
      skillRewards: [
        { subskillId: 'communication.conversation.initiation', xp: 15 },
        { subskillId: 'agency.initiative.starting-interactions', xp: 5 },
      ],
      xpReward: 20,
      goldReward: 10,
      icon: 'MessageCircle',
      tags: ['conversation'],
      recurrence: { type: 'daily' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: null,
      bossDamage: 0,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Explain an idea for five minutes',
      description: 'Practice making one idea clear and easy to follow.',
      type: 'daily',
      activityKind: 'practice',
      status: 'active',
      difficulty: 'medium',
      skillRewards: [
        { subskillId: 'communication.speaking.clarity', xp: 15 },
        { subskillId: 'communication.speaking.flow', xp: 5 },
      ],
      xpReward: 20,
      goldReward: 10,
      icon: 'MessageSquare',
      tags: ['speaking'],
      recurrence: { type: 'daily' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: bossId,
      bossDamage: 40,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Ask a follow-up question',
      description: 'Listen for something you genuinely want to understand better.',
      type: 'daily',
      activityKind: 'real_world',
      status: 'active',
      difficulty: 'easy',
      skillRewards: [{ subskillId: 'communication.conversation.follow-up-questions', xp: 12 }],
      xpReward: 15,
      goldReward: 8,
      icon: 'MessagesSquare',
      tags: ['conversation', 'listening'],
      recurrence: { type: 'daily' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: null,
      bossDamage: 0,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Express one preference',
      description: 'Share what you would prefer in a low-stakes decision.',
      type: 'daily',
      activityKind: 'real_world',
      status: 'active',
      difficulty: 'easy',
      skillRewards: [{ subskillId: 'communication.assertiveness.preferences', xp: 15 }],
      xpReward: 15,
      goldReward: 8,
      icon: 'Shield',
      tags: ['assertiveness'],
      recurrence: { type: 'daily' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: null,
      bossDamage: 0,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Join a group conversation',
      description: 'Join briefly; staying for a long time is not required.',
      type: 'daily',
      activityKind: 'real_world',
      status: 'active',
      difficulty: 'trivial',
      skillRewards: [{ subskillId: 'social-navigation.group-participation.joining', xp: 10 }],
      xpReward: 10,
      goldReward: 5,
      icon: 'MessageCircle',
      tags: ['group'],
      recurrence: { type: 'weekdays' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: null,
      bossDamage: 0,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Attend an activity alone',
      description: 'Choose an activity and arrive independently; the outcome does not affect completion.',
      type: 'main',
      activityKind: 'real_world',
      status: 'active',
      difficulty: 'hard',
      skillRewards: [
        { subskillId: 'agency.independence.trying-activities', xp: 60 },
        { subskillId: 'agency.initiative.making-plans', xp: 20 },
      ],
      xpReward: 150,
      goldReward: 100,
      icon: 'Compass',
      tags: ['independence', 'initiative'],
      recurrence: { type: 'once' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: bossId,
      bossDamage: 80,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      title: 'Recover from an awkward moment',
      description: 'Notice the discomfort, give yourself room, and continue with your day.',
      type: 'side',
      activityKind: 'practice',
      status: 'active',
      difficulty: 'easy',
      skillRewards: [{ subskillId: 'agency.resilience.recovery', xp: 10 }],
      xpReward: 12,
      goldReward: 8,
      icon: 'RefreshCw',
      tags: ['resilience'],
      recurrence: { type: 'once' },
      streak: 0,
      bestStreak: 0,
      linkedBossId: null,
      bossDamage: 0,
      dueDate: null,
      lastCompletedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createSeedShopItems(): ShopItem[] {
  const items: Array<Omit<ShopItem, 'id'>> = [
    {
      name: 'Guilt-Free Gaming Night',
      description: 'A full evening of gaming, zero productivity guilt attached.',
      type: 'real_world_reward',
      rarity: 'common',
      cost: 100,
      icon: 'Gamepad2',
      cosmeticSlot: null,
      requiredLevel: 1,
      maxOwnable: null,
      isActive: true,
    },
    {
      name: 'Cheat Meal',
      description: 'Order whatever you want, no macros counted.',
      type: 'real_world_reward',
      rarity: 'common',
      cost: 150,
      icon: 'Pizza',
      cosmeticSlot: null,
      requiredLevel: 1,
      maxOwnable: null,
      isActive: true,
    },
    {
      name: 'New Book Splurge',
      description: 'Buy that book that has been sitting in a cart for weeks.',
      type: 'real_world_reward',
      rarity: 'common',
      cost: 200,
      icon: 'BookOpen',
      cosmeticSlot: null,
      requiredLevel: 1,
      maxOwnable: null,
      isActive: true,
    },
    {
      name: 'F1 Race Weekend Pass',
      description: 'The big one — a full race weekend, trackside or with the works at home.',
      type: 'real_world_reward',
      rarity: 'legendary',
      cost: 2000,
      icon: 'Flag',
      cosmeticSlot: null,
      requiredLevel: 10,
      maxOwnable: null,
      isActive: true,
    },
    {
      name: 'Golden Avatar Frame',
      description: 'A gleaming frame to show everyone you mean business.',
      type: 'cosmetic',
      rarity: 'rare',
      cost: 300,
      icon: 'Crown',
      cosmeticSlot: 'avatarFrame',
      requiredLevel: 5,
      maxOwnable: 1,
      isActive: true,
    },
    {
      name: '"Bug Slayer" Title',
      description: 'An earned title for anyone who has debugged past midnight.',
      type: 'cosmetic',
      rarity: 'rare',
      cost: 250,
      icon: 'Bug',
      cosmeticSlot: 'title',
      requiredLevel: 3,
      maxOwnable: 1,
      isActive: true,
    },
    {
      name: 'Aurora Banner',
      description: 'A shimmering profile banner for the character sheet.',
      type: 'cosmetic',
      rarity: 'epic',
      cost: 400,
      icon: 'Sparkles',
      cosmeticSlot: 'banner',
      requiredLevel: 8,
      maxOwnable: 1,
      isActive: true,
    },
    {
      name: 'Iron Will Badge',
      description: 'Awarded to adventurers who do not miss days.',
      type: 'cosmetic',
      rarity: 'epic',
      cost: 350,
      icon: 'ShieldCheck',
      cosmeticSlot: 'badge',
      requiredLevel: 6,
      maxOwnable: 1,
      isActive: true,
    },
    {
      name: 'Streak Shield',
      description: 'Protects a streak through one missed day. Use it from the inventory.',
      type: 'consumable',
      rarity: 'rare',
      cost: 300,
      icon: 'Shield',
      cosmeticSlot: null,
      requiredLevel: 4,
      maxOwnable: null,
      isActive: true,
    },
  ];
  return items.map((item) => ({ id: crypto.randomUUID(), ...item }));
}

function createReflection(draft: QuestReflectionDraft | undefined, now: string) {
  if (!draft) return null;
  const reflection = {
    summary: draft.summary.trim(),
    whatHappened: draft.whatHappened.trim(),
    whatWentWell: draft.whatWentWell.trim(),
    whatWasHard: draft.whatWasHard.trim(),
    whatLearned: draft.whatLearned.trim(),
    nextTime: draft.nextTime.trim(),
    updatedAt: now,
  };
  return Object.entries(reflection).some(([key, value]) => key !== 'updatedAt' && value.length > 0) ? reflection : null;
}

function applyNewMilestones(
  character: Character,
  skillProgress: SkillProgressMap,
  questAttempts: QuestAttempt[],
  milestoneProgress: MilestoneProgressMap,
  now: string,
) {
  const evaluation = evaluateMilestones(MILESTONES, { character, skillProgress, questAttempts, milestoneProgress }, now);
  const skillRewards = evaluation.newlyCompleted.flatMap((definition) => definition.reward.skillRewards);
  const rewardedSkillProgress = addSkillRewards(skillProgress, skillRewards);
  if (!rewardedSkillProgress) return null;
  const bonusGlobalXp = evaluation.newlyCompleted.reduce((total, definition) => total + definition.reward.globalXp, 0);
  const xp = character.xp + bonusGlobalXp;
  return {
    character: { ...character, xp, level: getLevelProgress(xp).level, updatedAt: now },
    skillProgress: rewardedSkillProgress,
    milestoneProgress: evaluation.milestoneProgress,
    newlyCompleted: evaluation.newlyCompleted,
    skillRewards,
    bonusGlobalXp,
  };
}

/* -------------------------------------------------------------------------- */
/*  State shape                                                               */
/* -------------------------------------------------------------------------- */

export interface GameState {
  character: Character;
  skillProgress: SkillProgressMap;
  quests: Quest[];
  questAttempts: QuestAttempt[];
  milestoneProgress: MilestoneProgressMap;
  bosses: Boss[];
  shopItems: ShopItem[];
  inventory: InventoryEntry[];
  purchaseHistory: PurchaseRecord[];
  unlockedThemes: ThemeId[];
  events: GameEvent[];
  _hasHydrated: boolean;
}

export interface GameActions {
  addQuest: (draft: QuestDraft) => void;
  startQuest: (questId: UUID, anticipatedDifficulty: number, note?: string) => UUID | null;
  finishQuestAttempt: (attemptId: UUID, status: 'completed' | 'partial', actualDifficulty: number, reflection?: QuestReflectionDraft) => boolean;
  skipQuestAttempt: (attemptId: UUID) => boolean;
  updateAttemptReflection: (attemptId: UUID, reflection: QuestReflectionDraft) => boolean;
  addSkillXp: (subskillId: SubskillId, amount: number) => boolean;
  deleteQuest: (questId: UUID) => void;
  addBoss: (draft: BossDraft) => void;
  purchaseItem: (itemId: UUID) => boolean;
  redeemPurchase: (purchaseId: UUID) => void;
  toggleEquipCosmetic: (itemId: UUID) => void;
  unlockTheme: (themeId: ThemeId) => boolean;
  setEquippedTheme: (themeId: ThemeId) => void;
  renameCharacter: (name: string) => void;
  refreshOnLoad: () => void;
  dismissEvent: (eventId: UUID) => void;
  clearEvents: () => void;
  resetGame: () => void;
  setHasHydrated: (value: boolean) => void;
}

export type GameStore = GameState & GameActions;
type PersistedGameState = Pick<GameState, 'character' | 'skillProgress' | 'quests' | 'questAttempts' | 'milestoneProgress' | 'bosses' | 'shopItems' | 'inventory' | 'purchaseHistory' | 'unlockedThemes'>;

function createInitialState(): GameState {
  const boss = createSeedBoss();
  return {
    character: createNewCharacter('Adventurer'),
    skillProgress: {},
    quests: createSeedQuests(boss.id),
    questAttempts: [],
    milestoneProgress: {},
    bosses: [boss],
    shopItems: createSeedShopItems(),
    inventory: [],
    purchaseHistory: [],
    unlockedThemes: ['classic'],
    events: [],
    _hasHydrated: false,
  };
}

/* -------------------------------------------------------------------------- */
/*  Store                                                                     */
/* -------------------------------------------------------------------------- */

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...createInitialState(),

      addQuest: (draft) => {
        const now = new Date().toISOString();
        const quest: Quest = {
          id: crypto.randomUUID(),
          ...draft,
          status: 'active',
          streak: 0,
          bestStreak: 0,
          lastCompletedAt: null,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ quests: [...state.quests, quest] }));
      },

      startQuest: (questId, anticipatedDifficulty, note = '') => {
        const state = get();
        const quest = state.quests.find((item) => item.id === questId);
        if (!quest || quest.status !== 'active' || !isPersonalDifficulty(anticipatedDifficulty)) return null;
        if (state.questAttempts.some((attempt) => attempt.questId === questId && attempt.status === 'started')) return null;
        const now = new Date().toISOString();
        const attempt: QuestAttempt = {
          id: crypto.randomUUID(),
          questId,
          questTitleSnapshot: quest.title,
          activityKind: quest.activityKind,
          tagsSnapshot: [...quest.tags],
          skillRewardsSnapshot: quest.skillRewards.map((reward) => ({ ...reward })),
          anticipatedDifficulty,
          startNote: note.trim(),
          startedAt: now,
          status: 'started',
          actualDifficulty: null,
          reflection: null,
          finishedAt: null,
          earnedGlobalXp: 0,
          earnedGold: 0,
          earnedSkillRewards: [],
        };
        set({ questAttempts: [...state.questAttempts, attempt] });
        return attempt.id;
      },

      finishQuestAttempt: (attemptId, status, actualDifficulty, reflectionDraft) => {
        const state = get();
        const attempt = state.questAttempts.find((item) => item.id === attemptId);
        const quest = attempt ? state.quests.find((item) => item.id === attempt.questId) : undefined;
        if (!attempt || attempt.status !== 'started' || !quest || quest.status !== 'active' || !isPersonalDifficulty(actualDifficulty)) return false;

        const rewards = calculateExperienceRewards({
          baseGlobalXp: quest.xpReward,
          baseGold: quest.goldReward,
          skillRewards: attempt.skillRewardsSnapshot,
          authoredDifficulty: quest.difficulty,
          anticipatedDifficulty: attempt.anticipatedDifficulty,
          status,
        });
        if (!rewards) return false;

        const now = new Date();
        const nowISO = now.toISOString();
        const today = dateKey(now);

        const gainedXp = rewards.globalXp;
        const gainedGold = rewards.gold;
        const gainedSkills = rewards.skillRewards;
        const nextSkillProgress = addSkillRewards(state.skillProgress, gainedSkills);
        if (!nextSkillProgress) return false;

        const events: GameEvent[] = [];

        // Overall character streak
        const lastActiveKey = isoDateKey(state.character.lastActiveDate);
        let newCurrentStreak = state.character.currentStreak;
        let newBestStreak = state.character.bestStreak;
        if (lastActiveKey !== today) {
          const continued = lastActiveKey === yesterdayKey();
          newCurrentStreak = continued ? state.character.currentStreak + 1 : 1;
          newBestStreak = Math.max(state.character.bestStreak, newCurrentStreak);
          if ((STREAK_MILESTONES as readonly number[]).includes(newCurrentStreak)) {
            events.push(
              createEvent('STREAK_MILESTONE', `${newCurrentStreak}-day streak! Keep it up.`, { streak: newCurrentStreak }),
            );
          }
        }

        // Boss damage
        let newBosses = state.bosses;
        if (status === 'completed' && quest.linkedBossId) {
          newBosses = state.bosses.map((boss) => {
            if (boss.id !== quest.linkedBossId || boss.status !== 'active') return boss;
            const newHp = Math.max(0, boss.currentHp - quest.bossDamage);
            events.push(
              createEvent('BOSS_DAMAGED', `${boss.name} takes ${quest.bossDamage} damage.`, {
                bossId: boss.id,
                damage: quest.bossDamage,
                currentHp: newHp,
              }),
            );
            if (newHp <= 0) {
              events.push(createEvent('BOSS_DEFEATED', `${boss.name} has been defeated!`, { bossId: boss.id }));
              return { ...boss, currentHp: 0, status: 'defeated' as BossStatus, defeatedAt: nowISO, updatedAt: nowISO };
            }
            return { ...boss, currentHp: newHp, updatedAt: nowISO };
          });
        }

        // Quest record itself
        const isFullCompletion = status === 'completed';
        const isRecurring = quest.recurrence.type !== 'once';
        const newQuestStreak = isFullCompletion && isRecurring ? quest.streak + 1 : quest.streak;
        const updatedQuest: Quest = isFullCompletion
          ? {
              ...quest,
              status: 'completed',
              streak: newQuestStreak,
              bestStreak: Math.max(quest.bestStreak, newQuestStreak),
              lastCompletedAt: nowISO,
              completedAt: nowISO,
              updatedAt: nowISO,
            }
          : { ...quest, updatedAt: nowISO };

        const updatedAttempts = state.questAttempts.map((item) =>
          item.id === attemptId
            ? {
                ...item,
                status,
                actualDifficulty,
                reflection: createReflection(reflectionDraft, nowISO),
                finishedAt: nowISO,
                earnedGlobalXp: gainedXp,
                earnedGold: gainedGold,
                earnedSkillRewards: gainedSkills,
              }
            : item,
        );

        const milestoneResult = applyNewMilestones(
          {
            ...state.character,
            xp: state.character.xp + gainedXp,
            gold: state.character.gold + gainedGold,
            currentStreak: newCurrentStreak,
            bestStreak: newBestStreak,
            lastActiveDate: nowISO,
            updatedAt: nowISO,
          },
          nextSkillProgress,
          updatedAttempts,
          state.milestoneProgress,
          nowISO,
        );
        if (!milestoneResult) return false;

        if (milestoneResult.character.level > state.character.level) {
          events.push(createEvent('LEVEL_UP', `Level up! You reached level ${milestoneResult.character.level}.`, { newLevel: milestoneResult.character.level }));
        }

        const affectedSubskills = new Set([...gainedSkills, ...milestoneResult.skillRewards].map((reward) => reward.subskillId));
        for (const subskillId of affectedSubskills) {
          const definition = getSubskillById(subskillId);
          if (!definition) continue;
          const previousLevel = getLevelProgress(getSubskillXp(state.skillProgress, subskillId)).level;
          const currentLevel = getLevelProgress(getSubskillXp(milestoneResult.skillProgress, subskillId)).level;
          if (currentLevel > previousLevel) {
            events.push(createEvent('SKILL_LEVEL_UP', `${definition.name} reached level ${currentLevel}!`, { subskillId, newLevel: currentLevel }));
          }
        }

        for (const milestone of milestoneResult.newlyCompleted) {
          events.push(createEvent('MILESTONE_COMPLETED', `Milestone complete: ${milestone.name}.`, {
            milestoneId: milestone.id,
            globalXp: milestone.reward.globalXp,
            badgeLabel: milestone.reward.badgeLabel,
          }));
        }

        events.push(
          createEvent(isFullCompletion ? 'QUEST_COMPLETED' : 'QUEST_ATTEMPTED', `"${quest.title}" ${isFullCompletion ? 'complete' : 'attempt recorded'} — +${gainedXp} XP, +${gainedGold} gold.`, {
            questId: quest.id,
            xp: gainedXp,
            gold: gainedGold,
          }),
        );

        set({
          character: milestoneResult.character,
          skillProgress: milestoneResult.skillProgress,
          quests: state.quests.map((q) => (q.id === quest.id ? updatedQuest : q)),
          questAttempts: updatedAttempts,
          milestoneProgress: milestoneResult.milestoneProgress,
          bosses: newBosses,
          events: [...state.events, ...events],
        });

        return true;
      },

      skipQuestAttempt: (attemptId) => {
        const state = get();
        const attempt = state.questAttempts.find((item) => item.id === attemptId);
        if (!attempt || attempt.status !== 'started') return false;
        const now = new Date().toISOString();
        set({
          questAttempts: state.questAttempts.map((item) =>
            item.id === attemptId ? { ...item, status: 'skipped', finishedAt: now } : item,
          ),
        });
        return true;
      },

      updateAttemptReflection: (attemptId, reflectionDraft) => {
        const state = get();
        const attempt = state.questAttempts.find((item) => item.id === attemptId);
        if (!attempt || attempt.status === 'started') return false;
        const reflection = createReflection(reflectionDraft, new Date().toISOString());
        set({ questAttempts: state.questAttempts.map((item) => (item.id === attemptId ? { ...item, reflection } : item)) });
        return true;
      },

      addSkillXp: (subskillId, amount) => {
        const state = get();
        const next = addSkillRewards(state.skillProgress, [{ subskillId, xp: amount }]);
        if (!next) return false;
        set({ skillProgress: next });
        return true;
      },

      deleteQuest: (questId) => {
        set((state) => state.questAttempts.some((attempt) => attempt.questId === questId && attempt.status === 'started')
          ? state
          : { quests: state.quests.filter((q) => q.id !== questId) });
      },

      addBoss: (draft) => {
        const now = new Date().toISOString();
        const boss: Boss = {
          id: crypto.randomUUID(),
          ...draft,
          currentHp: draft.maxHp,
          status: 'active',
          startDate: now,
          defeatedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ bosses: [...state.bosses, boss] }));
      },

      purchaseItem: (itemId) => {
        const state = get();
        const item = state.shopItems.find((i) => i.id === itemId);
        if (!item || !item.isActive) return false;
        if (state.character.gold < item.cost) return false;
        if (state.character.level < item.requiredLevel) return false;

        const existing = state.inventory.find((e) => e.itemId === itemId);
        if (item.maxOwnable !== null && existing && existing.quantity >= item.maxOwnable) return false;

        const now = new Date().toISOString();
        const purchase: PurchaseRecord = {
          id: crypto.randomUUID(),
          itemId,
          itemNameSnapshot: item.name,
          costPaid: item.cost,
          purchasedAt: now,
          redeemed: false,
          redeemedAt: null,
        };

        const newInventory = existing
          ? state.inventory.map((e) => (e.itemId === itemId ? { ...e, quantity: e.quantity + 1 } : e))
          : [...state.inventory, { itemId, quantity: 1, equipped: false, acquiredAt: now }];

        set({
          character: { ...state.character, gold: state.character.gold - item.cost, updatedAt: now },
          inventory: newInventory,
          purchaseHistory: [...state.purchaseHistory, purchase],
          events: [...state.events, createEvent('ITEM_PURCHASED', `Purchased ${item.name} for ${item.cost} gold.`, { itemId })],
        });
        return true;
      },

      redeemPurchase: (purchaseId) => {
        set((state) => ({
          purchaseHistory: state.purchaseHistory.map((p) =>
            p.id === purchaseId ? { ...p, redeemed: true, redeemedAt: new Date().toISOString() } : p,
          ),
        }));
      },

      toggleEquipCosmetic: (itemId) => {
        const state = get();
        const item = state.shopItems.find((i) => i.id === itemId);
        const invEntry = state.inventory.find((e) => e.itemId === itemId);
        if (!item || !item.cosmeticSlot || !invEntry) return;

        const slot = item.cosmeticSlot;
        const wasEquipped = state.character.equippedCosmetics[slot] === itemId;
        const now = new Date().toISOString();

        set({
          character: {
            ...state.character,
            equippedCosmetics: {
              ...state.character.equippedCosmetics,
              [slot]: wasEquipped ? undefined : itemId,
            },
            updatedAt: now,
          },
          inventory: state.inventory.map((entry) => {
            if (entry.itemId === itemId) return { ...entry, equipped: !wasEquipped };
            const otherItem = state.shopItems.find((i) => i.id === entry.itemId);
            if (!wasEquipped && otherItem?.cosmeticSlot === slot) return { ...entry, equipped: false };
            return entry;
          }),
        });
      },

      unlockTheme: (themeId) => {
        const state = get();
        if (state.unlockedThemes.includes(themeId)) return true;
        const theme = THEME_DEFINITIONS[themeId];
        if (state.character.level < theme.unlockLevel) return false;
        if (state.character.gold < theme.unlockCostGold) return false;

        set({
          character: {
            ...state.character,
            gold: state.character.gold - theme.unlockCostGold,
            updatedAt: new Date().toISOString(),
          },
          unlockedThemes: [...state.unlockedThemes, themeId],
          events: [...state.events, createEvent('THEME_UNLOCKED', `${theme.name} theme unlocked!`, { themeId })],
        });
        return true;
      },

      setEquippedTheme: (themeId) => {
        const state = get();
        if (!state.unlockedThemes.includes(themeId)) return;
        set({ character: { ...state.character, equippedTheme: themeId, updatedAt: new Date().toISOString() } });
      },

      renameCharacter: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({ character: { ...state.character, name: trimmed, updatedAt: new Date().toISOString() } }));
      },

      refreshOnLoad: () => {
        const state = get();
        const now = new Date();
        const today = dateKey(now);
        const nowISO = now.toISOString();
        const events: GameEvent[] = [];

        let character = state.character;
        const lastActiveKey = isoDateKey(state.character.lastActiveDate);
        if (lastActiveKey && lastActiveKey !== today && lastActiveKey !== yesterdayKey() && state.character.currentStreak > 0) {
          events.push(
            createEvent('STREAK_LOST', `Your ${state.character.currentStreak}-day streak ended.`, {
              previousStreak: state.character.currentStreak,
            }),
          );
          character = { ...state.character, currentStreak: 0 };
        }

        const quests = refreshRecurringQuests(state.quests);

        const bosses = state.bosses.map((boss) => {
          if (boss.status !== 'active' || new Date(boss.deadline).getTime() > now.getTime()) return boss;
          events.push(createEvent('BOSS_FAILED', `${boss.name} was not defeated in time.`, { bossId: boss.id }));
          return { ...boss, status: 'failed' as BossStatus, updatedAt: nowISO };
        });

        const milestoneResult = applyNewMilestones(character, state.skillProgress, state.questAttempts, state.milestoneProgress, nowISO);
        if (milestoneResult) {
          if (milestoneResult.character.level > character.level) {
            events.push(createEvent('LEVEL_UP', `Level up! You reached level ${milestoneResult.character.level}.`, { newLevel: milestoneResult.character.level }));
          }
          for (const subskillId of new Set(milestoneResult.skillRewards.map((reward) => reward.subskillId))) {
            const definition = getSubskillById(subskillId);
            if (!definition) continue;
            const previousLevel = getLevelProgress(getSubskillXp(state.skillProgress, subskillId)).level;
            const currentLevel = getLevelProgress(getSubskillXp(milestoneResult.skillProgress, subskillId)).level;
            if (currentLevel > previousLevel) {
              events.push(createEvent('SKILL_LEVEL_UP', `${definition.name} reached level ${currentLevel}!`, { subskillId, newLevel: currentLevel }));
            }
          }
          for (const milestone of milestoneResult.newlyCompleted) {
            events.push(createEvent('MILESTONE_COMPLETED', `Milestone complete: ${milestone.name}.`, {
              milestoneId: milestone.id,
              globalXp: milestone.reward.globalXp,
              badgeLabel: milestone.reward.badgeLabel,
            }));
          }
          set({
            character: milestoneResult.character,
            skillProgress: milestoneResult.skillProgress,
            milestoneProgress: milestoneResult.milestoneProgress,
            quests,
            bosses,
            events: [...state.events, ...events],
          });
          return;
        }

        set({ character, quests, bosses, events: [...state.events, ...events] });
      },

      dismissEvent: (eventId) => {
        set((state) => ({ events: state.events.filter((e) => e.id !== eventId) }));
      },

      clearEvents: () => set({ events: [] }),

      resetGame: () => set({ ...createInitialState(), _hasHydrated: true }),

      setHasHydrated: (value) => set({ _hasHydrated: value }),
    }),
    {
      name: 'life-rpg-storage',
      version: 4,
      storage: createJSONStorage(() => (typeof window === 'undefined' ? nonBrowserStorage : localStorage)),
      migrate: (persistedState, version) => migratePersistedState(persistedState, version) as PersistedGameState,
      skipHydration: true,
      partialize: (state) => ({
        character: state.character,
        skillProgress: state.skillProgress,
        quests: state.quests,
        questAttempts: state.questAttempts,
        milestoneProgress: state.milestoneProgress,
        bosses: state.bosses,
        shopItems: state.shopItems,
        inventory: state.inventory,
        purchaseHistory: state.purchaseHistory,
        unlockedThemes: state.unlockedThemes,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
        state?.refreshOnLoad();
      },
    },
  ),
);

/* -------------------------------------------------------------------------- */
/*  Convenience selectors                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Triggers the manual persist rehydrate on mount and reports whether it has
 * completed. Call once from each top-level game component (idempotent —
 * safe to call from more than one).
 */
export function useStoreHydration(): boolean {
  const hasHydrated = useGameStore((state) => state._hasHydrated);
  useEffect(() => {
    void useGameStore.persist.rehydrate();
  }, []);
  return hasHydrated;
}

export function useCharacter(): Character {
  return useGameStore((state) => state.character);
}

export function useLevelProgress() {
  const xp = useGameStore((state) => state.character.xp);
  return useMemo(() => getLevelProgress(xp), [xp]);
}
export function useActiveQuests(): Quest[] {
  return useGameStore(
    useShallow((state) => state.quests.filter((q) => q.status === 'active'))
  );
}

export function useCompletedQuests(): Quest[] {
  return useGameStore(
    useShallow((state) => state.quests.filter((q) => q.status === 'completed'))
  );
}

export function useActiveBosses(): Boss[] {
  return useGameStore(
    useShallow((state) => state.bosses.filter((b) => b.status === 'active'))
  );
}

export function useGameEvents(): GameEvent[] {
  return useGameStore((state) => state.events);
}
