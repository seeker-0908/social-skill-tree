'use client';

import { ArrowRight, Award, Coins, Flame, Map, ScrollText, Sparkles } from 'lucide-react';

import { getLevelProgress } from '@/lib/game-config';
import { MILESTONES, getMilestoneById } from '@/lib/milestone-config';
import { getMilestoneEvaluation } from '@/lib/milestone-progression';
import { DOMAINS, getDomainXp } from '@/lib/skill-config';
import { useGameStore, useStoreHydration } from '@/store/useGameStore';

export default function ProgressHome({ onOpenTree, onOpenQuests }: { onOpenTree: () => void; onOpenQuests: () => void }) {
  const hydrated = useStoreHydration();
  const character = useGameStore((state) => state.character);
  const skillProgress = useGameStore((state) => state.skillProgress);
  const quests = useGameStore((state) => state.quests);
  const attempts = useGameStore((state) => state.questAttempts);
  const milestoneProgress = useGameStore((state) => state.milestoneProgress);

  if (!hydrated) return <section aria-label="Loading progress home" className="h-96 animate-pulse rounded-3xl bg-ink-900" />;

  const life = getLevelProgress(character.xp);
  const milestoneState = { character, skillProgress, questAttempts: attempts, milestoneProgress };
  const domainGrowth = DOMAINS.map((domain) => ({ domain, progress: getLevelProgress(getDomainXp(skillProgress, domain.id)) })).sort((a, b) => b.progress.totalXp - a.progress.totalXp);
  const activeQuests = quests.filter((quest) => quest.status === 'active');
  const nextMilestones = MILESTONES.map((definition) => ({ definition, evaluation: getMilestoneEvaluation(definition, milestoneState) })).filter((item) => !milestoneProgress[item.definition.id]).sort((a, b) => b.evaluation.progressPercent - a.evaluation.progressPercent || a.definition.order - b.definition.order);
  const completedMilestones = Object.values(milestoneProgress).sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const recentAttempts = attempts.filter((attempt) => attempt.status !== 'started').sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <section className="progress-home" aria-labelledby="home-heading">
      <header className="home-hero">
        <div><p className="eyebrow">Welcome back, {character.name}</p><h2 id="home-heading">Life Level {life.level}</h2><p>Build capability one controllable step at a time.</p></div>
        <div className="home-resources"><span><Coins aria-hidden="true" />{character.gold} gold</span><span><Flame aria-hidden="true" />{character.currentStreak} day streak</span></div>
        <div className="life-progress"><div><span>{life.xpIntoLevel} / {life.xpForNextLevel} XP</span><span>{Math.round(life.progressPercent)}%</span></div><div role="progressbar" aria-label={`Life level ${life.level}: ${life.xpIntoLevel} of ${life.xpForNextLevel} XP`} aria-valuenow={Math.round(life.progressPercent)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${life.progressPercent}%` }} /></div></div>
      </header>

      <div className="home-question-grid">
        <article className="home-question-card">
          <span className="question-icon"><Map aria-hidden="true" /></span><p className="eyebrow">Where am I growing?</p><h3>{domainGrowth[0]?.progress.totalXp ? domainGrowth[0].domain.name : 'Your first branch is ready'}</h3>
          <div className="domain-mini-list">{domainGrowth.map(({ domain, progress }) => <div key={domain.id}><span>{domain.name}<small>Lv {progress.level}</small></span><div><i style={{ width: `${progress.progressPercent}%`, backgroundColor: domain.color }} /></div></div>)}</div>
          <button type="button" onClick={onOpenTree}>Explore the tree <ArrowRight aria-hidden="true" /></button>
        </article>

        <article className="home-question-card">
          <span className="question-icon"><ScrollText aria-hidden="true" /></span><p className="eyebrow">What should I work on next?</p>
          {activeQuests[0] ? <><h3>{activeQuests[0].title}</h3><p>{activeQuests[0].activityKind === 'real_world' ? 'Real-world challenge' : 'Practice activity'} · {activeQuests[0].difficulty}</p></> : <><h3>Create a small next step</h3><p>No active Quest is waiting.</p></>}
          {nextMilestones[0] && <div className="nearby-callout"><Sparkles aria-hidden="true" /><span><small>Nearby milestone</small><strong>{nextMilestones[0].definition.name}</strong><em>{nextMilestones[0].evaluation.current} / {nextMilestones[0].evaluation.target}</em></span></div>}
          <button type="button" onClick={onOpenQuests}>Open Quests <ArrowRight aria-hidden="true" /></button>
        </article>

        <article className="home-question-card">
          <span className="question-icon"><Award aria-hidden="true" /></span><p className="eyebrow">What changed recently?</p>
          <div className="recent-change-list">
            {completedMilestones.slice(0, 2).map((progress) => { const definition = getMilestoneById(progress.milestoneId); return definition ? <div key={progress.milestoneId}><Award aria-hidden="true" /><span><strong>{definition.name}</strong><small>Milestone · {new Date(progress.completedAt).toLocaleDateString()}</small></span></div> : null; })}
            {recentAttempts.slice(0, 3 - Math.min(2, completedMilestones.length)).map((attempt) => <div key={attempt.id}><ScrollText aria-hidden="true" /><span><strong>{attempt.questTitleSnapshot}</strong><small>{attempt.status} · +{attempt.earnedGlobalXp} XP</small></span></div>)}
            {completedMilestones.length === 0 && recentAttempts.length === 0 && <p>Your first activity will appear here.</p>}
          </div>
        </article>
      </div>

      <section className="home-progress-strip" aria-label="Recent progress summary">
        <div><strong>{attempts.filter((attempt) => attempt.status === 'completed' || attempt.status === 'partial').length}</strong><span>meaningful attempts</span></div>
        <div><strong>{attempts.filter((attempt) => attempt.activityKind === 'real_world' && attempt.status !== 'skipped' && attempt.status !== 'started').length}</strong><span>real-world attempts</span></div>
        <div><strong>{completedMilestones.length}</strong><span>milestones reached</span></div>
        <div><strong>{activeQuests.length}</strong><span>active Quests</span></div>
      </section>
    </section>
  );
}
