import type { DomainDefinition, SkillDefinition, SkillProgressMap, SubskillDefinition } from '../types/skills';
import { getLevelProgress } from './game-config';

export interface SkillTreeSkillNode {
  definition: SkillDefinition;
  subskills: SubskillDefinition[];
}

export interface SkillTreeDomainNode {
  definition: DomainDefinition;
  skills: SkillTreeSkillNode[];
}

export interface SkillTreeBuildResult {
  domains: SkillTreeDomainNode[];
  invalidSkillIds: string[];
  invalidSubskillIds: string[];
}

export function buildSkillTree(
  domains: readonly DomainDefinition[],
  skills: readonly SkillDefinition[],
  subskills: readonly SubskillDefinition[],
): SkillTreeBuildResult {
  const domainIds = new Set(domains.map((item) => item.id));
  const validSkills = skills.filter((item) => domainIds.has(item.domainId));
  const skillIds = new Set(validSkills.map((item) => item.id));
  const validSubskills = subskills.filter((item) => skillIds.has(item.skillId));
  return {
    domains: domains.slice().sort((a, b) => a.order - b.order).map((domain) => ({
      definition: domain,
      skills: validSkills.filter((skill) => skill.domainId === domain.id).sort((a, b) => a.order - b.order).map((skill) => ({
        definition: skill,
        subskills: validSubskills.filter((item) => item.skillId === skill.id).sort((a, b) => a.order - b.order),
      })),
    })),
    invalidSkillIds: skills.filter((item) => !domainIds.has(item.domainId)).map((item) => item.id),
    invalidSubskillIds: subskills.filter((item) => !skillIds.has(item.skillId)).map((item) => item.id),
  };
}

export function getProgressState(xp: number) {
  const progress = getLevelProgress(Math.max(0, xp));
  return { ...progress, state: xp > 0 ? 'in_progress' as const : 'inactive' as const };
}
