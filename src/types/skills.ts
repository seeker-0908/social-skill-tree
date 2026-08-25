export type DomainId = string;
export type SkillId = string;
export type SubskillId = string;

export interface DomainDefinition {
  id: DomainId;
  name: string;
  description: string;
  icon: string;
  color: string;
  order: number;
}

export interface SkillDefinition {
  id: SkillId;
  domainId: DomainId;
  name: string;
  description: string;
  icon: string;
  order: number;
}

export interface SubskillDefinition {
  id: SubskillId;
  skillId: SkillId;
  name: string;
  description: string;
  order: number;
}

export interface SkillReward {
  subskillId: SubskillId;
  /** Base XP before the quest difficulty multiplier. */
  xp: number;
}

export interface SkillProgress {
  subskillId: SubskillId;
  /** Lifetime cumulative XP. Level is always derived. */
  xp: number;
}

export type SkillProgressMap = Record<SubskillId, SkillProgress>;

export interface SkillProgressSummary {
  id: DomainId | SkillId | SubskillId;
  name: string;
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
}
