import type { MilestoneDefinition, MilestoneNodeRef } from '../types/milestones';
import { getDomainById, getSkillById, getSubskillById } from './skill-config';

export const MILESTONES: readonly MilestoneDefinition[] = [
  {
    id: 'milestone.conversation.initiation.first',
    name: 'First Step',
    description: 'Attempt one conversation initiation.',
    scope: { kind: 'subskill', id: 'communication.conversation.initiation' },
    condition: { kind: 'attempt_count', target: 1, node: { kind: 'subskill', id: 'communication.conversation.initiation' } },
    reward: { globalXp: 10, skillRewards: [{ subskillId: 'communication.conversation.initiation', xp: 5 }], badgeLabel: 'Conversation Starter' },
    order: 1,
  },
  {
    id: 'milestone.conversation.initiation.five',
    name: 'Opening Momentum',
    description: 'Attempt five conversation initiations.',
    scope: { kind: 'subskill', id: 'communication.conversation.initiation' },
    condition: { kind: 'attempt_count', target: 5, node: { kind: 'subskill', id: 'communication.conversation.initiation' } },
    reward: { globalXp: 25, skillRewards: [{ subskillId: 'communication.conversation.initiation', xp: 10 }] },
    order: 2,
  },
  {
    id: 'milestone.practice.three',
    name: 'Practice Rhythm',
    description: 'Complete or partially complete three Practice activities.',
    scope: { kind: 'life', id: 'life' },
    condition: { kind: 'attempt_count', target: 3, activityKind: 'practice' },
    reward: { globalXp: 20, skillRewards: [], badgeLabel: 'Practice Rhythm' },
    order: 3,
  },
  {
    id: 'milestone.real-world.five',
    name: 'Five Brave Attempts',
    description: 'Complete or partially complete five Real-world challenges.',
    scope: { kind: 'life', id: 'life' },
    condition: { kind: 'attempt_count', target: 5, activityKind: 'real_world' },
    reward: { globalXp: 30, skillRewards: [], badgeLabel: 'Brave Attempts' },
    order: 4,
  },
  {
    id: 'milestone.speaking.level-three',
    name: 'Speaking Foundation',
    description: 'Reach level 3 in Speaking.',
    scope: { kind: 'skill', id: 'communication.speaking' },
    condition: { kind: 'skill_level', target: 3, node: { kind: 'skill', id: 'communication.speaking' } },
    reward: { globalXp: 30, skillRewards: [], badgeLabel: 'Speaking Foundation' },
    order: 5,
  },
  {
    id: 'milestone.group-participation.three',
    name: 'Joining In',
    description: 'Attempt three activities that practice Group Participation.',
    scope: { kind: 'skill', id: 'social-navigation.group-participation' },
    condition: { kind: 'attempt_count', target: 3, node: { kind: 'skill', id: 'social-navigation.group-participation' } },
    reward: { globalXp: 25, skillRewards: [{ subskillId: 'social-navigation.group-participation.contributing', xp: 10 }] },
    order: 6,
  },
  {
    id: 'milestone.streak.three',
    name: 'Three-Day Cadence',
    description: 'Record meaningful activity on three consecutive days.',
    scope: { kind: 'life', id: 'life' },
    condition: { kind: 'streak', target: 3 },
    reward: { globalXp: 20, skillRewards: [], badgeLabel: 'Three-Day Cadence' },
    order: 7,
  },
];

export const getMilestoneById = (id: string) => MILESTONES.find((item) => item.id === id);

export function isValidMilestoneNode(node: MilestoneNodeRef): boolean {
  if (node.kind === 'domain') return getDomainById(node.id) !== undefined;
  if (node.kind === 'skill') return getSkillById(node.id) !== undefined;
  return getSubskillById(node.id) !== undefined;
}

export function validateMilestoneDefinitions(definitions: readonly MilestoneDefinition[] = MILESTONES): string[] {
  const seen = new Set<string>();
  const errors: string[] = [];
  for (const definition of definitions) {
    if (seen.has(definition.id)) errors.push(`Duplicate milestone ID: ${definition.id}`);
    seen.add(definition.id);
    if (definition.scope.kind !== 'life' && !isValidMilestoneNode(definition.scope)) errors.push(`Invalid milestone scope: ${definition.id}`);
    if ('node' in definition.condition && definition.condition.node && !isValidMilestoneNode(definition.condition.node)) errors.push(`Invalid milestone condition node: ${definition.id}`);
    if (!Number.isInteger(definition.condition.target) || definition.condition.target <= 0) errors.push(`Invalid milestone target: ${definition.id}`);
    if (!Number.isFinite(definition.reward.globalXp) || definition.reward.globalXp < 0) errors.push(`Invalid global reward: ${definition.id}`);
    for (const reward of definition.reward.skillRewards) {
      if (!getSubskillById(reward.subskillId) || !Number.isFinite(reward.xp) || reward.xp < 0) errors.push(`Invalid skill reward: ${definition.id}`);
    }
  }
  return errors;
}
