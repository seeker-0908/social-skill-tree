import type { Difficulty, PersonalDifficulty, QuestAttemptStatus } from '../types/game';
import type { SkillReward } from '../types/skills';
import { applyDifficultyToGold, applyDifficultyToXp } from './game-config';
import { applyDifficultyToSkillRewards, isRegisteredSubskill } from './skill-config';

export type RewardedAttemptStatus = Extract<QuestAttemptStatus, 'completed' | 'partial' | 'skipped'>;

export interface ExperienceRewards {
  globalXp: number;
  gold: number;
  skillRewards: SkillReward[];
}

export function isPersonalDifficulty(value: number): value is PersonalDifficulty {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

export function personalDifficultyBonus(value: PersonalDifficulty): number {
  if (!isPersonalDifficulty(value)) return 0;
  if (value <= 3) return 0;
  if (value <= 5) return 0.1;
  if (value <= 7) return 0.2;
  if (value <= 9) return 0.3;
  return 0.2;
}

export function attemptFactor(status: RewardedAttemptStatus): number {
  if (status === 'completed') return 1;
  if (status === 'partial') return 0.5;
  return 0;
}

export function calculateExperienceRewards(input: {
  baseGlobalXp: number;
  baseGold: number;
  skillRewards: readonly SkillReward[];
  authoredDifficulty: Difficulty;
  anticipatedDifficulty: PersonalDifficulty;
  status: RewardedAttemptStatus;
}): ExperienceRewards | null {
  if (!isPersonalDifficulty(input.anticipatedDifficulty)) return null;
  if (input.skillRewards.some((reward) => !isRegisteredSubskill(reward.subskillId) || !Number.isFinite(reward.xp) || reward.xp < 0)) return null;

  const factor = attemptFactor(input.status);
  const personalMultiplier = 1 + personalDifficultyBonus(input.anticipatedDifficulty);
  const scaledSkills = applyDifficultyToSkillRewards(input.skillRewards, input.authoredDifficulty);

  return {
    globalXp: Math.round(applyDifficultyToXp(input.baseGlobalXp, input.authoredDifficulty) * personalMultiplier * factor),
    gold: Math.round(applyDifficultyToGold(input.baseGold, input.authoredDifficulty) * factor),
    skillRewards: scaledSkills.map((reward) => ({ ...reward, xp: Math.round(reward.xp * personalMultiplier * factor) })),
  };
}
