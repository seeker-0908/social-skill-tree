import type { Character, QuestAttempt } from '../types/game';
import type { MilestoneDefinition, MilestoneEvaluation, MilestoneNodeRef, MilestoneProgressMap } from '../types/milestones';
import type { SkillProgressMap } from '../types/skills';
import { getLevelProgress } from './game-config';
import { getDomainXp, getSkillPath, getSkillXp, getSubskillXp } from './skill-config';

export interface MilestoneEvaluationState {
  character: Character;
  skillProgress: SkillProgressMap;
  questAttempts: readonly QuestAttempt[];
  milestoneProgress: MilestoneProgressMap;
}

function attemptTargetsNode(attempt: QuestAttempt, node: MilestoneNodeRef): boolean {
  return attempt.skillRewardsSnapshot.some((reward) => {
    const path = getSkillPath(reward.subskillId);
    if (!path) return false;
    if (node.kind === 'domain') return path.domain.id === node.id;
    if (node.kind === 'skill') return path.skill.id === node.id;
    return path.subskill.id === node.id;
  });
}

function getNodeLevel(state: MilestoneEvaluationState, node: MilestoneNodeRef): number {
  if (node.kind === 'domain') return getLevelProgress(getDomainXp(state.skillProgress, node.id)).level;
  if (node.kind === 'skill') return getLevelProgress(getSkillXp(state.skillProgress, node.id)).level;
  return getLevelProgress(getSubskillXp(state.skillProgress, node.id)).level;
}

export function getMilestoneCurrentValue(definition: MilestoneDefinition, state: MilestoneEvaluationState): number {
  const condition = definition.condition;
  if (condition.kind === 'skill_level') return getNodeLevel(state, condition.node);
  if (condition.kind === 'streak') return state.character.currentStreak;
  const statuses = condition.statuses ?? ['completed', 'partial'];
  return state.questAttempts.filter((attempt) =>
    statuses.includes(attempt.status as 'completed' | 'partial' | 'skipped') &&
    (!condition.activityKind || attempt.activityKind === condition.activityKind) &&
    (!condition.node || attemptTargetsNode(attempt, condition.node)),
  ).length;
}

export function getMilestoneEvaluation(definition: MilestoneDefinition, state: MilestoneEvaluationState): MilestoneEvaluation {
  const current = getMilestoneCurrentValue(definition, state);
  const target = definition.condition.target;
  return {
    milestoneId: definition.id,
    current,
    target,
    progressPercent: Math.min(100, Math.round((current / target) * 100)),
    completed: state.milestoneProgress[definition.id] !== undefined || current >= target,
  };
}

export function evaluateMilestones(definitions: readonly MilestoneDefinition[], state: MilestoneEvaluationState, completedAt: string) {
  const milestoneProgress = { ...state.milestoneProgress };
  const newlyCompleted: MilestoneDefinition[] = [];
  for (const definition of definitions) {
    if (milestoneProgress[definition.id]) continue;
    const evaluation = getMilestoneEvaluation(definition, { ...state, milestoneProgress });
    if (evaluation.current < evaluation.target) continue;
    milestoneProgress[definition.id] = {
      milestoneId: definition.id,
      completedAt,
      currentValueAtCompletion: evaluation.current,
      rewardsApplied: true,
    };
    newlyCompleted.push(definition);
  }
  return { milestoneProgress, newlyCompleted };
}
