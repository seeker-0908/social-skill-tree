'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Flame, History, Pause, Play, Plus, X } from 'lucide-react';

import { ACTIVITY_KINDS, DIFFICULTY_LEVELS, QUEST_TYPES } from '@/types/game';
import type { ActivityKind, Difficulty, Quest, QuestAttempt, QuestReflectionDraft, QuestType } from '@/types/game';
import type { SubskillId } from '@/types/skills';
import { DIFFICULTY_CONFIGS } from '@/lib/game-config';
import { DOMAINS, SUBSKILLS, getSkillPath } from '@/lib/skill-config';
import { useActiveQuests, useGameStore, useStoreHydration } from '@/store/useGameStore';
import { resolveIcon } from '@/lib/icons';

const RULE = '#26314A';
const INK_BG = '#0B0F19';
const PANEL_BG = '#131A2A';
const SURFACE = '#1B2438';
const TEXT = '#E8ECF4';
const MUTED = '#8B96AE';
const GOLD = '#D4A343';
const EMPTY_REFLECTION: QuestReflectionDraft = { summary: '', whatHappened: '', whatWentWell: '', whatWasHard: '', whatLearned: '', nextTime: '' };

const QUEST_TYPE_LABELS: Record<QuestType, string> = { daily: 'Daily', main: 'Main', side: 'Side' };
const ACTIVITY_LABELS: Record<ActivityKind, string> = { practice: 'Practice', real_world: 'Real-world' };
const DIFFICULTY_PRESETS: Record<Difficulty, { xp: number; gold: number; skillXp: number }> = {
  trivial: { xp: 8, gold: 4, skillXp: 8 }, easy: { xp: 15, gold: 8, skillXp: 12 }, medium: { xp: 25, gold: 14, skillXp: 18 }, hard: { xp: 40, gold: 22, skillXp: 28 }, epic: { xp: 65, gold: 35, skillXp: 40 },
};

export default function QuestLog() {
  const hydrated = useStoreHydration();
  const quests = useActiveQuests();
  const attempts = useGameStore((state) => state.questAttempts);
  const addQuest = useGameStore((state) => state.addQuest);
  const deleteQuest = useGameStore((state) => state.deleteQuest);
  const startQuest = useGameStore((state) => state.startQuest);
  const finishAttempt = useGameStore((state) => state.finishQuestAttempt);
  const skipAttempt = useGameStore((state) => state.skipQuestAttempt);
  const updateReflection = useGameStore((state) => state.updateAttemptReflection);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<QuestType>('daily');
  const [activityKind, setActivityKind] = useState<ActivityKind>('practice');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [subskillId, setSubskillId] = useState<SubskillId>('communication.conversation.initiation');

  const [startQuestId, setStartQuestId] = useState<string | null>(null);
  const [anticipated, setAnticipated] = useState(5);
  const [startNote, setStartNote] = useState('');
  const [finishAttemptId, setFinishAttemptId] = useState<string | null>(null);
  const [actual, setActual] = useState(5);
  const [outcome, setOutcome] = useState<'completed' | 'partial'>('completed');
  const [reflection, setReflection] = useState<QuestReflectionDraft>(EMPTY_REFLECTION);
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null);
  const [editingSummary, setEditingSummary] = useState('');

  const activeAttempts = useMemo(() => new Map(attempts.filter((item) => item.status === 'started').map((item) => [item.questId, item])), [attempts]);
  const history = useMemo(() => attempts.filter((item) => item.status !== 'started').slice().sort((a, b) => b.startedAt.localeCompare(a.startedAt)), [attempts]);
  const attemptedHistory = history.filter((item) => item.status === 'completed' || item.status === 'partial');
  const average = (values: number[]) => values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1) : '—';

  const createQuest = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const preset = DIFFICULTY_PRESETS[difficulty];
    addQuest({ title: title.trim(), description: description.trim(), type, activityKind, difficulty, skillRewards: [{ subskillId, xp: preset.skillXp }], xpReward: preset.xp, goldReward: preset.gold, icon: activityKind === 'practice' ? 'MessageSquare' : 'Compass', tags: [], recurrence: type === 'daily' ? { type: 'daily' } : { type: 'once' }, dueDate: null, linkedBossId: null, bossDamage: 0 });
    setTitle(''); setDescription(''); setShowCreate(false);
  };

  const begin = () => {
    if (!startQuestId) return;
    const attemptId = startQuest(startQuestId, anticipated, startNote);
    if (!attemptId) return;
    setStartQuestId(null); setStartNote(''); setFinishAttemptId(attemptId);
  };

  const finish = () => {
    if (!finishAttemptId) return;
    if (!finishAttempt(finishAttemptId, outcome, actual, reflection)) return;
    setFinishAttemptId(null); setReflection(EMPTY_REFLECTION); setOutcome('completed');
  };

  if (!hydrated) return <section aria-label="Loading quests" className="h-80 animate-pulse rounded-2xl" style={{ backgroundColor: PANEL_BG }} />;

  return (
    <section className="w-full space-y-6">
      <div className="rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold" style={{ color: TEXT }}>Social Quests</h2>
          <button onClick={() => setShowCreate((value) => !value)} className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs" style={{ borderColor: RULE, color: TEXT }}><Plus className="h-3.5 w-3.5" /> New Quest</button>
        </div>

        <AnimatePresence>{showCreate && (
          <motion.form initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={createQuest} className="mb-5 space-y-3 rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
            <Labeled label="Quest title"><input value={title} onChange={(event) => setTitle(event.target.value)} className="field" /></Labeled>
            <Labeled label="Description (optional)"><input value={description} onChange={(event) => setDescription(event.target.value)} className="field" /></Labeled>
            <div className="grid gap-3 md:grid-cols-3">
              <Labeled label="Activity"><select value={activityKind} onChange={(event) => setActivityKind(event.target.value as ActivityKind)} className="field">{ACTIVITY_KINDS.map((item) => <option key={item} value={item}>{ACTIVITY_LABELS[item]}</option>)}</select></Labeled>
              <Labeled label="Schedule"><select value={type} onChange={(event) => setType(event.target.value as QuestType)} className="field">{QUEST_TYPES.map((item) => <option key={item} value={item}>{QUEST_TYPE_LABELS[item]}</option>)}</select></Labeled>
              <Labeled label="Base reward tier"><select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)} className="field">{DIFFICULTY_LEVELS.map((item) => <option key={item} value={item}>{DIFFICULTY_CONFIGS[item].label}</option>)}</select></Labeled>
            </div>
            <Labeled label="Practice skill"><SkillSelect value={subskillId} onChange={setSubskillId} /></Labeled>
            <button type="submit" className="rounded-md px-4 py-2 text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK_BG }}>Add Quest</button>
          </motion.form>
        )}</AnimatePresence>

        <ul className="space-y-2">
          {quests.map((quest) => <QuestRow key={quest.id} quest={quest} attempt={activeAttempts.get(quest.id)} onStart={() => { setStartQuestId(quest.id); setAnticipated(5); }} onRecord={(id) => { setFinishAttemptId(id); setActual(5); setReflection(EMPTY_REFLECTION); }} onSkip={(id) => skipAttempt(id)} onDelete={() => deleteQuest(quest.id)} />)}
        </ul>
      </div>

      {startQuestId && <FlowPanel title="Start Quest" onClose={() => setStartQuestId(null)}>
        <DifficultyPicker label="How difficult does this feel right now?" value={anticipated} onChange={setAnticipated} />
        <Labeled label="Optional context note"><textarea value={startNote} onChange={(event) => setStartNote(event.target.value)} className="field min-h-20" placeholder="I don't know anyone there." /></Labeled>
        <button onClick={begin} className="action">Start</button>
      </FlowPanel>}

      {finishAttemptId && <FlowPanel title="Record Attempt" onClose={() => setFinishAttemptId(null)}>
        <div className="flex gap-2"><Choice active={outcome === 'completed'} onClick={() => setOutcome('completed')}>I attempted the intended action</Choice><Choice active={outcome === 'partial'} onClick={() => setOutcome('partial')}>I took a partial step</Choice></div>
        <DifficultyPicker label="How difficult did it feel?" value={actual} onChange={setActual} />
        <Labeled label="Optional short reflection"><textarea value={reflection.summary} onChange={(event) => setReflection({ ...reflection, summary: event.target.value })} className="field min-h-24" placeholder="What happened or what did you learn?" /></Labeled>
        <button onClick={finish} className="action">{outcome === 'completed' ? 'Complete Quest' : 'Record Partial Attempt'}</button>
      </FlowPanel>}

      <div className="rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
        <h2 className="mb-4 flex items-center gap-2 font-serif text-lg font-semibold" style={{ color: TEXT }}><History className="h-4 w-4" /> Activity History</h2>
        <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-5"><Metric label="Attempts" value={attemptedHistory.length} /><Metric label="Real-world" value={attemptedHistory.filter((item) => item.activityKind === 'real_world').length} /><Metric label="Practice" value={attemptedHistory.filter((item) => item.activityKind === 'practice').length} /><Metric label="Avg before" value={average(attemptedHistory.map((item) => item.anticipatedDifficulty))} /><Metric label="Avg after" value={average(attemptedHistory.flatMap((item) => item.actualDifficulty === null ? [] : [item.actualDifficulty]))} /></div>
        <div className="space-y-3">{history.length === 0 ? <p style={{ color: MUTED }}>Your completed, partial, and skipped experiences will appear here.</p> : history.map((attempt) => (
          <article key={attempt.id} className="rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
            <div className="flex flex-wrap justify-between gap-2"><div><h3 style={{ color: TEXT }}>{attempt.questTitleSnapshot}</h3><p className="text-xs" style={{ color: MUTED }}>{new Date(attempt.startedAt).toLocaleString()} · {ACTIVITY_LABELS[attempt.activityKind]} · {attempt.status}</p></div><span className="font-mono text-xs" style={{ color: GOLD }}>+{attempt.earnedGlobalXp} global XP</span></div>
            <p className="mt-2 text-xs" style={{ color: MUTED }}>Before: {attempt.anticipatedDifficulty}/10 · After: {attempt.actualDifficulty === null ? '—' : `${attempt.actualDifficulty}/10`}</p>
            <div className="mt-2 flex flex-wrap gap-1">{attempt.earnedSkillRewards.map((reward) => { const path = getSkillPath(reward.subskillId); return path ? <span key={reward.subskillId} className="rounded-full px-2 py-0.5 text-[10px]" style={{ color: path.domain.color, backgroundColor: `${path.domain.color}1a` }}>+{reward.xp} {path.subskill.name}</span> : null; })}</div>
            {editingReflectionId === attempt.id ? <div className="mt-3 flex gap-2"><input aria-label="Reflection summary" value={editingSummary} onChange={(event) => setEditingSummary(event.target.value)} className="field" /><button className="action" onClick={() => { const existing = attempt.reflection ?? EMPTY_REFLECTION; updateReflection(attempt.id, { ...existing, summary: editingSummary }); setEditingReflectionId(null); }}>Save</button></div> : <button className="mt-3 text-xs underline" style={{ color: MUTED }} onClick={() => { setEditingReflectionId(attempt.id); setEditingSummary(attempt.reflection?.summary ?? ''); }}>{attempt.reflection ? 'Edit reflection' : 'Add reflection'}</button>}
            {attempt.reflection?.summary && editingReflectionId !== attempt.id && <p className="mt-2 text-sm" style={{ color: TEXT }}>{attempt.reflection.summary}</p>}
          </article>
        ))}</div>
      </div>
    </section>
  );
}

function QuestRow({ quest, attempt, onStart, onRecord, onSkip, onDelete }: { quest: Quest; attempt?: QuestAttempt; onStart: () => void; onRecord: (id: string) => void; onSkip: (id: string) => void; onDelete: () => void }) {
  const Icon = resolveIcon(quest.icon);
  return <li className="flex flex-wrap items-center gap-3 rounded-xl border p-3" style={{ borderColor: RULE, backgroundColor: INK_BG }}><Icon className="h-4 w-4" style={{ color: GOLD }} /><div className="min-w-48 flex-1"><p className="text-sm" style={{ color: TEXT }}>{quest.title}</p><p className="text-xs" style={{ color: MUTED }}>{ACTIVITY_LABELS[quest.activityKind]} · {DIFFICULTY_CONFIGS[quest.difficulty].label}{quest.streak > 0 ? ` · ${quest.streak} streak` : ''}</p></div>{attempt ? <><button onClick={() => onRecord(attempt.id)} className="action"><Check className="h-3.5 w-3.5" /> Record Attempt</button><button onClick={() => onSkip(attempt.id)} className="secondary"><Pause className="h-3.5 w-3.5" /> Skip for Now</button></> : <button onClick={onStart} className="action"><Play className="h-3.5 w-3.5" /> Start Quest</button>}<button onClick={onDelete} aria-label={`Delete ${quest.title}`} style={{ color: MUTED }}><X className="h-4 w-4" /></button></li>;
}

function DifficultyPicker({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <fieldset><legend className="mb-2 text-sm" style={{ color: TEXT }}>{label}</legend><div className="flex flex-wrap gap-1">{Array.from({ length: 10 }, (_, index) => index + 1).map((number) => <button type="button" key={number} aria-pressed={value === number} onClick={() => onChange(number)} className="h-9 w-9 rounded-md border text-sm" style={{ borderColor: value === number ? GOLD : RULE, backgroundColor: value === number ? GOLD : INK_BG, color: value === number ? INK_BG : TEXT }}>{number}</button>)}</div><p className="mt-1 text-xs" style={{ color: MUTED }}>1 = completely comfortable · 10 = currently overwhelming</p></fieldset>;
}

function SkillSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <select value={value} onChange={(event) => onChange(event.target.value)} className="field">{DOMAINS.map((domain) => <optgroup key={domain.id} label={domain.name}>{SUBSKILLS.filter((item) => getSkillPath(item.id)?.domain.id === domain.id).map((item) => { const path = getSkillPath(item.id); return <option key={item.id} value={item.id}>{path?.skill.name} — {item.name}</option>; })}</optgroup>)}</select>;
}

function FlowPanel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <div className="rounded-2xl border p-5 space-y-4" style={{ borderColor: GOLD, backgroundColor: PANEL_BG }}><div className="flex justify-between"><h2 className="font-serif text-lg" style={{ color: TEXT }}>{title}</h2><button onClick={onClose} aria-label={`Close ${title}`}><X className="h-4 w-4" style={{ color: MUTED }} /></button></div>{children}</div>; }
function Labeled({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-xs" style={{ color: MUTED }}><span className="mb-1 block">{label}</span>{children}</label>; }
function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) { return <button type="button" aria-pressed={active} onClick={onClick} className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: active ? GOLD : RULE, color: active ? GOLD : MUTED }}>{children}</button>; }
function Metric({ label, value }: { label: string; value: string | number }) { return <div className="rounded-lg p-3" style={{ backgroundColor: INK_BG }}><p className="text-lg font-semibold" style={{ color: TEXT }}>{value}</p><p className="text-[10px] uppercase tracking-wide" style={{ color: MUTED }}>{label}</p></div>; }
