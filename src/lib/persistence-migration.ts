import type { SkillProgressMap } from '../types/skills';
import { getSubskillById } from './skill-config';
import { getMilestoneById } from './milestone-config';

export type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSkillRewards(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((reward): reward is { subskillId: string; xp: number } =>
    isRecord(reward) &&
    typeof reward.subskillId === 'string' &&
    getSubskillById(reward.subskillId) !== undefined &&
    typeof reward.xp === 'number' &&
    Number.isFinite(reward.xp) &&
    reward.xp >= 0,
  );
}

/** Defensive migration through v4. Legacy Stat XP is intentionally not translated. */
export function migratePersistedState(persistedState: unknown, _version: number): UnknownRecord {
  if (!isRecord(persistedState)) return { skillProgress: {}, questAttempts: [], milestoneProgress: {} };

  const migrated: UnknownRecord = { ...persistedState, skillProgress: {}, questAttempts: [], milestoneProgress: {} };
  if (isRecord(persistedState.character)) {
    const { stats: _legacyStats, ...character } = persistedState.character;
    migrated.character = character;
  }
  if (Array.isArray(persistedState.quests)) {
    migrated.quests = persistedState.quests.map((value) => {
      if (!isRecord(value)) return value;
      const { statRewards: _legacyRewards, ...quest } = value;
      const activityKind = value.activityKind === 'real_world' ? 'real_world' : 'practice';
      return { ...quest, activityKind, skillRewards: normalizeSkillRewards(value.skillRewards) };
    });
  }
  if (Array.isArray(persistedState.bosses)) {
    migrated.bosses = persistedState.bosses.map((value) => {
      if (!isRecord(value)) return value;
      const { statRewards: _legacyRewards, ...boss } = value;
      return { ...boss, skillRewards: normalizeSkillRewards(value.skillRewards) };
    });
  }
  if (isRecord(persistedState.skillProgress)) {
    const progress: SkillProgressMap = {};
    for (const [subskillId, value] of Object.entries(persistedState.skillProgress)) {
      if (!getSubskillById(subskillId) || !isRecord(value) || typeof value.xp !== 'number' || !Number.isFinite(value.xp)) continue;
      progress[subskillId] = { subskillId, xp: Math.max(0, Math.floor(value.xp)) };
    }
    migrated.skillProgress = progress;
  }
  if (Array.isArray(persistedState.questAttempts)) {
    migrated.questAttempts = persistedState.questAttempts.filter((value) => isRecord(value));
  }
  if (isRecord(persistedState.milestoneProgress)) {
    const milestoneProgress: UnknownRecord = {};
    for (const [milestoneId, value] of Object.entries(persistedState.milestoneProgress)) {
      if (!getMilestoneById(milestoneId) || !isRecord(value) || typeof value.completedAt !== 'string') continue;
      milestoneProgress[milestoneId] = {
        milestoneId,
        completedAt: value.completedAt,
        currentValueAtCompletion: typeof value.currentValueAtCompletion === 'number' ? Math.max(0, Math.floor(value.currentValueAtCompletion)) : 0,
        rewardsApplied: true,
      };
    }
    migrated.milestoneProgress = milestoneProgress;
  }
  return migrated;
}
