import type {
  DomainDefinition,
  DomainId,
  SkillDefinition,
  SkillId,
  SkillProgressMap,
  SkillProgressSummary,
  SkillReward,
  SubskillDefinition,
  SubskillId,
} from '../types/skills';
import type { Difficulty } from '../types/game';
import { DIFFICULTY_CONFIGS, getLevelProgress } from './game-config';

export const DOMAINS: readonly DomainDefinition[] = [
  { id: 'communication', name: 'Communication', description: 'Expressing ideas and understanding others.', icon: 'MessageCircle', color: '#60A5FA', order: 1 },
  { id: 'social-navigation', name: 'Social Navigation', description: 'Participating and building connection in social settings.', icon: 'Users', color: '#A78BFA', order: 2 },
  { id: 'agency', name: 'Agency', description: 'Acting on choices, needs, and values.', icon: 'Compass', color: '#34D399', order: 3 },
];

export const SKILLS: readonly SkillDefinition[] = [
  { id: 'communication.speaking', domainId: 'communication', name: 'Speaking', description: 'Sharing ideas in a way others can follow.', icon: 'MessageSquare', order: 1 },
  { id: 'communication.conversation', domainId: 'communication', name: 'Conversation', description: 'Starting, sustaining, and closing conversations.', icon: 'MessagesSquare', order: 2 },
  { id: 'communication.assertiveness', domainId: 'communication', name: 'Assertiveness', description: 'Expressing needs and limits respectfully.', icon: 'Shield', order: 3 },
  { id: 'social-navigation.group-participation', domainId: 'social-navigation', name: 'Group Participation', description: 'Taking part in group interactions.', icon: 'Users', order: 1 },
  { id: 'social-navigation.connection', domainId: 'social-navigation', name: 'Connection', description: 'Creating and maintaining relationships.', icon: 'Heart', order: 2 },
  { id: 'agency.initiative', domainId: 'agency', name: 'Initiative', description: 'Taking the first useful step.', icon: 'Sparkles', order: 1 },
  { id: 'agency.independence', domainId: 'agency', name: 'Independence', description: 'Making choices and acting autonomously.', icon: 'Compass', order: 2 },
  { id: 'agency.resilience', domainId: 'agency', name: 'Resilience', description: 'Recovering and continuing after discomfort.', icon: 'RefreshCw', order: 3 },
];

const subskill = (id: string, skillId: string, name: string, order: number): SubskillDefinition => ({
  id,
  skillId,
  name,
  description: name,
  order,
});

export const SUBSKILLS: readonly SubskillDefinition[] = [
  subskill('communication.speaking.clarity', 'communication.speaking', 'Clarity', 1),
  subskill('communication.speaking.flow', 'communication.speaking', 'Flow', 2),
  subskill('communication.speaking.organization', 'communication.speaking', 'Organization', 3),
  subskill('communication.speaking.conciseness', 'communication.speaking', 'Conciseness', 4),
  subskill('communication.speaking.despite-discomfort', 'communication.speaking', 'Speaking Despite Discomfort', 5),
  subskill('communication.conversation.initiation', 'communication.conversation', 'Initiation', 1),
  subskill('communication.conversation.follow-up-questions', 'communication.conversation', 'Follow-up Questions', 2),
  subskill('communication.conversation.listening', 'communication.conversation', 'Listening', 3),
  subskill('communication.conversation.maintaining', 'communication.conversation', 'Maintaining Conversation', 4),
  subskill('communication.conversation.closing', 'communication.conversation', 'Closing Conversation', 5),
  subskill('communication.assertiveness.preferences', 'communication.assertiveness', 'Expressing Preferences', 1),
  subskill('communication.assertiveness.asking-for-help', 'communication.assertiveness', 'Asking for Help', 2),
  subskill('communication.assertiveness.saying-no', 'communication.assertiveness', 'Saying No', 3),
  subskill('communication.assertiveness.boundaries', 'communication.assertiveness', 'Setting Boundaries', 4),
  subskill('social-navigation.group-participation.joining', 'social-navigation.group-participation', 'Joining Conversations', 1),
  subskill('social-navigation.group-participation.contributing', 'social-navigation.group-participation', 'Contributing', 2),
  subskill('social-navigation.group-participation.pauses', 'social-navigation.group-participation', 'Handling Pauses', 3),
  subskill('social-navigation.group-participation.leaving', 'social-navigation.group-participation', 'Leaving Gracefully', 4),
  subskill('social-navigation.connection.meeting', 'social-navigation.connection', 'Meeting New People', 1),
  subskill('social-navigation.connection.following-up', 'social-navigation.connection', 'Following Up', 2),
  subskill('social-navigation.connection.invitations', 'social-navigation.connection', 'Invitations', 3),
  subskill('social-navigation.connection.maintaining', 'social-navigation.connection', 'Maintaining Relationships', 4),
  subskill('agency.initiative.starting-interactions', 'agency.initiative', 'Starting Interactions', 1),
  subskill('agency.initiative.making-plans', 'agency.initiative', 'Making Plans', 2),
  subskill('agency.initiative.asking', 'agency.initiative', 'Asking', 3),
  subskill('agency.independence.going-alone', 'agency.independence', 'Going Somewhere Alone', 1),
  subskill('agency.independence.trying-activities', 'agency.independence', 'Trying New Activities', 2),
  subskill('agency.independence.decisions', 'agency.independence', 'Making Decisions', 3),
  subskill('agency.resilience.awkwardness', 'agency.resilience', 'Handling Awkwardness', 1),
  subskill('agency.resilience.rejection', 'agency.resilience', 'Handling Rejection', 2),
  subskill('agency.resilience.recovery', 'agency.resilience', 'Recovery', 3),
];

const domainById = new Map(DOMAINS.map((item) => [item.id, item]));
const skillById = new Map(SKILLS.map((item) => [item.id, item]));
const subskillById = new Map(SUBSKILLS.map((item) => [item.id, item]));

export const getDomainById = (id: DomainId) => domainById.get(id);
export const getSkillById = (id: SkillId) => skillById.get(id);
export const getSubskillById = (id: SubskillId) => subskillById.get(id);
export const getSkillsForDomain = (id: DomainId) => SKILLS.filter((item) => item.domainId === id);
export const getSubskillsForSkill = (id: SkillId) => SUBSKILLS.filter((item) => item.skillId === id);
export const isRegisteredSubskill = (id: SubskillId) => subskillById.has(id);

export function getSkillPath(subskillId: SubskillId) {
  const subskill = getSubskillById(subskillId);
  const skill = subskill ? getSkillById(subskill.skillId) : undefined;
  const domain = skill ? getDomainById(skill.domainId) : undefined;
  return subskill && skill && domain ? { domain, skill, subskill } : null;
}

export function applyDifficultyToSkillRewards(rewards: readonly SkillReward[], difficulty: Difficulty): SkillReward[] {
  const multiplier = DIFFICULTY_CONFIGS[difficulty].xpMultiplier;
  return rewards.map((reward) => ({ ...reward, xp: Math.round(reward.xp * multiplier) }));
}

export function addSkillRewards(progress: SkillProgressMap, rewards: readonly SkillReward[]): SkillProgressMap | null {
  if (rewards.some((reward) => !isRegisteredSubskill(reward.subskillId) || !Number.isFinite(reward.xp) || reward.xp < 0)) return null;
  const next = { ...progress };
  for (const reward of rewards) {
    const current = next[reward.subskillId]?.xp ?? 0;
    next[reward.subskillId] = { subskillId: reward.subskillId, xp: current + Math.round(reward.xp) };
  }
  return next;
}

export const getSubskillXp = (progress: SkillProgressMap, id: SubskillId) => progress[id]?.xp ?? 0;
export const getSkillXp = (progress: SkillProgressMap, id: SkillId) =>
  getSubskillsForSkill(id).reduce((total, item) => total + getSubskillXp(progress, item.id), 0);
export const getDomainXp = (progress: SkillProgressMap, id: DomainId) =>
  getSkillsForDomain(id).reduce((total, item) => total + getSkillXp(progress, item.id), 0);

export function getSubskillProgress(progress: SkillProgressMap, id: SubskillId): SkillProgressSummary | null {
  const definition = getSubskillById(id);
  if (!definition) return null;
  return { id, name: definition.name, ...getLevelProgress(getSubskillXp(progress, id)) };
}
