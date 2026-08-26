'use client';

import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Circle, Flag, Sparkles, Target, Zap } from 'lucide-react';

import type { Quest, QuestAttempt } from '@/types/game';
import type { MilestoneDefinition, MilestoneNodeRef } from '@/types/milestones';
import type { SkillId, SkillProgressMap, SubskillId } from '@/types/skills';
import { getLevelProgress } from '@/lib/game-config';
import { MILESTONES } from '@/lib/milestone-config';
import { getMilestoneEvaluation } from '@/lib/milestone-progression';
import {
  DOMAINS,
  SKILLS,
  SUBSKILLS,
  getDomainXp,
  getSkillById,
  getSkillPath,
  getSkillXp,
  getSubskillById,
  getSubskillXp,
} from '@/lib/skill-config';
import { buildSkillTree } from '@/lib/skill-tree';
import { resolveIcon } from '@/lib/icons';
import { useGameStore, useStoreHydration } from '@/store/useGameStore';

type Selection = { kind: 'skill'; id: SkillId } | { kind: 'subskill'; id: SubskillId };

const TREE = buildSkillTree(DOMAINS, SKILLS, SUBSKILLS);

export default function SkillTree() {
  const hydrated = useStoreHydration();
  const skillProgress = useGameStore((state) => state.skillProgress);
  const quests = useGameStore((state) => state.quests);
  const attempts = useGameStore((state) => state.questAttempts);
  const milestoneProgress = useGameStore((state) => state.milestoneProgress);
  const character = useGameStore((state) => state.character);
  const events = useGameStore((state) => state.events);
  const [selection, setSelection] = useState<Selection>(() => ({ kind: 'skill', id: TREE.domains[0]?.skills[0]?.definition.id ?? '' }));

  const milestoneState = useMemo(() => ({ character, skillProgress, questAttempts: attempts, milestoneProgress }), [character, skillProgress, attempts, milestoneProgress]);

  if (!hydrated) return <section aria-label="Loading skill tree" className="h-96 animate-pulse rounded-3xl bg-ink-900" />;

  return (
    <section className="skill-tree-shell" aria-labelledby="skill-tree-heading">
      <header className="skill-tree-hero">
        <div>
          <p className="eyebrow">Progress map</p>
          <h2 id="skill-tree-heading">Your Skill Tree</h2>
          <p>Every branch is available. Progress marks practice—not permission to begin.</p>
        </div>
        <div className="life-orb" aria-label={`Life level ${character.level}`}>
          <span>Life</span>
          <strong>{character.level}</strong>
        </div>
      </header>

      <div className="skill-tree-layout">
        <div className="skill-tree-map" aria-label="Configured skill hierarchy">
          {TREE.domains.map((domainNode) => {
            const domain = domainNode.definition;
            const DomainIcon = resolveIcon(domain.icon);
            const domainLevel = getLevelProgress(getDomainXp(skillProgress, domain.id));
            return (
              <article className="domain-branch" key={domain.id} style={{ '--branch-color': domain.color } as React.CSSProperties}>
                <header className="domain-node">
                  <span className="node-icon"><DomainIcon aria-hidden="true" /></span>
                  <div><p className="eyebrow">Domain · Level {domainLevel.level}</p><h3>{domain.name}</h3><p>{domain.description}</p></div>
                  <ProgressRing value={domainLevel.progressPercent} label={`${domain.name}: ${domainLevel.xpIntoLevel} of ${domainLevel.xpForNextLevel} XP toward next level`} />
                </header>

                <div className="skill-branches">
                  {domainNode.skills.map((skillNode) => {
                    const skill = skillNode.definition;
                    const SkillIcon = resolveIcon(skill.icon);
                    const xp = getSkillXp(skillProgress, skill.id);
                    const progress = getLevelProgress(xp);
                    const node = { kind: 'skill', id: skill.id } as const;
                    const states = getNodeStates(node, xp, quests, milestoneState, events);
                    return (
                      <section className="skill-branch" key={skill.id}>
                        <button className="tree-node skill-node" type="button" aria-pressed={selection.kind === 'skill' && selection.id === skill.id} onClick={() => setSelection(node)}>
                          <span className="node-icon"><SkillIcon aria-hidden="true" /></span>
                          <span className="node-copy"><strong>{skill.name}</strong><small>Lv {progress.level} · {xp} XP</small></span>
                          <NodeStateMarks states={states} />
                          <ProgressBar value={progress.progressPercent} label={`${skill.name}: ${progress.xpIntoLevel} of ${progress.xpForNextLevel} XP`} />
                        </button>
                        <div className="subskill-path">
                          {skillNode.subskills.map((subskill) => {
                            const subskillXp = getSubskillXp(skillProgress, subskill.id);
                            const subskillProgress = getLevelProgress(subskillXp);
                            const subskillNode = { kind: 'subskill', id: subskill.id } as const;
                            const subskillStates = getNodeStates(subskillNode, subskillXp, quests, milestoneState, events);
                            return (
                              <button className="tree-node subskill-node" type="button" key={subskill.id} aria-pressed={selection.kind === 'subskill' && selection.id === subskill.id} onClick={() => setSelection(subskillNode)}>
                                <span className="status-dot" aria-hidden="true" />
                                <span className="node-copy"><strong>{subskill.name}</strong><small>Lv {subskillProgress.level} · {subskillXp} XP</small></span>
                                <NodeStateMarks states={subskillStates} compact />
                                <ProgressBar value={subskillProgress.progressPercent} label={`${subskill.name}: ${subskillProgress.xpIntoLevel} of ${subskillProgress.xpForNextLevel} XP`} />
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>

        <SkillDetail selection={selection} skillProgress={skillProgress} quests={quests} attempts={attempts} milestoneState={milestoneState} />
      </div>
    </section>
  );
}

function SkillDetail({ selection, skillProgress, quests, attempts, milestoneState }: {
  selection: Selection;
  skillProgress: SkillProgressMap;
  quests: Quest[];
  attempts: QuestAttempt[];
  milestoneState: Parameters<typeof getMilestoneEvaluation>[1];
}) {
  const definition = selection.kind === 'skill' ? getSkillById(selection.id) : getSubskillById(selection.id);
  if (!definition) return <aside className="skill-detail"><p>Select a valid Skill or Subskill.</p></aside>;
  const path = selection.kind === 'subskill' ? getSkillPath(selection.id) : null;
  const xp = selection.kind === 'skill' ? getSkillXp(skillProgress, selection.id) : getSubskillXp(skillProgress, selection.id);
  const progress = getLevelProgress(xp);
  const node: MilestoneNodeRef = selection;
  const relevantAttempts = attempts.filter((attempt) => attempt.status !== 'started' && attemptTargetsNode(attempt, node)).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const relevantQuests = quests.filter((quest) => quest.status === 'active' && questTargetsNode(quest, node));
  const milestones = MILESTONES.filter((milestone) => milestone.scope.kind !== 'life' && milestone.scope.kind === node.kind && milestone.scope.id === node.id);

  return (
    <aside className="skill-detail" aria-live="polite">
      <p className="eyebrow">{selection.kind === 'skill' ? 'Skill' : `${path?.domain.name} → ${path?.skill.name}`}</p>
      <h3>{definition.name}</h3>
      <p className="detail-description">{definition.description}</p>
      <div className="detail-level"><strong>Level {progress.level}</strong><span>{progress.xpIntoLevel} / {progress.xpForNextLevel} XP</span></div>
      <ProgressBar value={progress.progressPercent} label={`${definition.name}: ${progress.xpIntoLevel} of ${progress.xpForNextLevel} XP toward level ${progress.level + 1}`} />
      <p className="lifetime-xp">{xp} lifetime XP</p>

      <DetailSection title="Milestones" icon={<Flag aria-hidden="true" />}>
        {milestones.length === 0 ? <EmptyText>No milestones are configured for this node yet.</EmptyText> : milestones.map((milestone) => <MilestoneRow key={milestone.id} milestone={milestone} state={milestoneState} />)}
      </DetailSection>
      <DetailSection title="Relevant quests" icon={<Target aria-hidden="true" />}>
        {relevantQuests.length === 0 ? <EmptyText>No active Quests target this node.</EmptyText> : relevantQuests.slice(0, 4).map((quest) => <div className="detail-row" key={quest.id}><span>{quest.title}</span><small>{quest.activityKind === 'real_world' ? 'Real-world' : 'Practice'}</small></div>)}
      </DetailSection>
      <DetailSection title="Recent activity" icon={<Zap aria-hidden="true" />}>
        {relevantAttempts.length === 0 ? <EmptyText>Your relevant attempts will appear here.</EmptyText> : relevantAttempts.slice(0, 5).map((attempt) => {
          const earned = getAttemptXp(attempt, node);
          return <div className="detail-row activity-row" key={attempt.id}><span><strong>{attempt.questTitleSnapshot}</strong><small>{new Date(attempt.startedAt).toLocaleDateString()} · {attempt.status}</small></span><b>+{earned} XP</b></div>;
        })}
      </DetailSection>
    </aside>
  );
}

function MilestoneRow({ milestone, state }: { milestone: MilestoneDefinition; state: Parameters<typeof getMilestoneEvaluation>[1] }) {
  const evaluation = getMilestoneEvaluation(milestone, state);
  const persisted = state.milestoneProgress[milestone.id];
  return <div className={`milestone-row ${persisted ? 'is-complete' : ''}`}><div><span>{persisted ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}<strong>{milestone.name}</strong></span><p>{milestone.description}</p></div><small>{persisted ? 'Complete' : `${evaluation.current} / ${evaluation.target}`}</small><ProgressBar value={evaluation.progressPercent} label={`${milestone.name}: ${evaluation.current} of ${evaluation.target}`} /></div>;
}

function ProgressRing({ value, label }: { value: number; label: string }) {
  return <div className="progress-ring" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} style={{ '--progress': `${value * 3.6}deg` } as React.CSSProperties}><span>{Math.round(value)}%</span></div>;
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const reducedMotion = useReducedMotion();
  return <div className="tree-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><motion.span initial={reducedMotion ? false : { width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: reducedMotion ? 0 : 0.35 }} /></div>;
}

function NodeStateMarks({ states, compact = false }: { states: string[]; compact?: boolean }) {
  if (states.length === 0) return null;
  return <span className="node-states">{states.slice(0, compact ? 1 : 2).map((state) => <small key={state}>{state === 'Recently leveled' && <Sparkles aria-hidden="true" />}{state}</small>)}</span>;
}

function DetailSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <section className="detail-section"><h4>{icon}{title}</h4><div>{children}</div></section>;
}

function EmptyText({ children }: { children: React.ReactNode }) { return <p className="empty-text">{children}</p>; }

function questTargetsNode(quest: Quest, node: MilestoneNodeRef) {
  return quest.skillRewards.some((reward) => rewardTargetsNode(reward.subskillId, node));
}

function attemptTargetsNode(attempt: QuestAttempt, node: MilestoneNodeRef) {
  return attempt.skillRewardsSnapshot.some((reward) => rewardTargetsNode(reward.subskillId, node));
}

function rewardTargetsNode(subskillId: string, node: MilestoneNodeRef) {
  const path = getSkillPath(subskillId);
  if (!path) return false;
  if (node.kind === 'domain') return path.domain.id === node.id;
  if (node.kind === 'skill') return path.skill.id === node.id;
  return path.subskill.id === node.id;
}

function getAttemptXp(attempt: QuestAttempt, node: MilestoneNodeRef) {
  return attempt.earnedSkillRewards.filter((reward) => rewardTargetsNode(reward.subskillId, node)).reduce((total, reward) => total + reward.xp, 0);
}

function getNodeStates(node: MilestoneNodeRef, xp: number, quests: Quest[], milestoneState: Parameters<typeof getMilestoneEvaluation>[1], events: ReturnType<typeof useGameStore.getState>['events']) {
  const relatedMilestones = MILESTONES.filter((milestone) => milestone.scope.kind !== 'life' && milestone.scope.kind === node.kind && milestone.scope.id === node.id);
  const evaluations = relatedMilestones.map((milestone) => getMilestoneEvaluation(milestone, milestoneState));
  const states: string[] = [];
  if (xp > 0) states.push('In progress');
  else if (quests.some((quest) => quest.status === 'active' && questTargetsNode(quest, node))) states.push('Active');
  else states.push('Inactive');
  if (relatedMilestones.some((milestone) => milestoneState.milestoneProgress[milestone.id])) states.push('Milestone complete');
  else if (evaluations.some((item) => item.progressPercent >= 75)) states.push('Milestone nearby');
  if (node.kind === 'subskill' && events.some((event) => event.type === 'SKILL_LEVEL_UP' && event.payload?.subskillId === node.id)) states.unshift('Recently leveled');
  return states;
}
