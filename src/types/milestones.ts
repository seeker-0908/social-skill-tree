import type { ActivityKind, ISODateString, QuestAttemptStatus } from './game';
import type { DomainId, SkillId, SkillReward, SubskillId } from './skills';

export type MilestoneId = string;

export type MilestoneNodeRef =
  | { kind: 'domain'; id: DomainId }
  | { kind: 'skill'; id: SkillId }
  | { kind: 'subskill'; id: SubskillId };

export type MilestoneScope = { kind: 'life'; id: 'life' } | MilestoneNodeRef;

export type MilestoneCondition =
  | {
      kind: 'attempt_count';
      target: number;
      node?: MilestoneNodeRef;
      activityKind?: ActivityKind;
      statuses?: Extract<QuestAttemptStatus, 'completed' | 'partial' | 'skipped'>[];
    }
  | { kind: 'skill_level'; target: number; node: MilestoneNodeRef }
  | { kind: 'streak'; target: number };

export interface MilestoneReward {
  globalXp: number;
  skillRewards: SkillReward[];
  badgeLabel?: string;
}

export interface MilestoneDefinition {
  id: MilestoneId;
  name: string;
  description: string;
  scope: MilestoneScope;
  condition: MilestoneCondition;
  reward: MilestoneReward;
  order: number;
}

export interface MilestoneProgress {
  milestoneId: MilestoneId;
  completedAt: ISODateString;
  currentValueAtCompletion: number;
  rewardsApplied: true;
}

export type MilestoneProgressMap = Record<MilestoneId, MilestoneProgress>;

export interface MilestoneEvaluation {
  milestoneId: MilestoneId;
  current: number;
  target: number;
  progressPercent: number;
  completed: boolean;
}
