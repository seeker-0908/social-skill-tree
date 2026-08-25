'use client';

/**
 * ============================================================================
 * LIFE RPG — QuestLog
 * ============================================================================
 * The primary interaction surface: log a quest, check it off, watch XP/gold
 * land immediately. Completing a quest plays a sound and bursts confetti
 * from the exact button that was clicked; everything else the completion
 * caused (a level-up, a boss taking damage) is somebody else's problem —
 * those components react to the shared event log on their own.
 * ============================================================================
 */

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Check, Flame, Plus, X } from 'lucide-react';

import { DIFFICULTY_LEVELS, QUEST_TYPES } from '@/types/game';
import type { Difficulty, Quest, QuestType } from '@/types/game';
import type { SubskillId } from '@/types/skills';
import { DIFFICULTY_CONFIGS, applyDifficultyToXp } from '@/lib/game-config';
import { DOMAINS, SUBSKILLS, getSkillPath } from '@/lib/skill-config';
import { useActiveQuests, useCompletedQuests, useGameStore, useStoreHydration } from '@/store/useGameStore';
import { useSound } from '@/hooks/useSound';
import { resolveIcon } from '@/lib/icons';

const RULE = '#26314A';
const INK_BG = '#0B0F19';
const PANEL_BG = '#131A2A';
const SURFACE = '#1B2438';
const TEXT = '#E8ECF4';
const MUTED = '#8B96AE';
const GOLD = '#D4A343';

const QUEST_TYPE_LABELS: Record<QuestType, string> = { daily: 'Daily', main: 'Main', side: 'Side' };
const TYPE_ICON: Record<QuestType, string> = { daily: 'Flame', main: 'Swords', side: 'BookOpen' };

const DIFFICULTY_PRESETS: Record<Difficulty, { xp: number; gold: number; skillXp: number }> = {
  trivial: { xp: 8, gold: 4, skillXp: 8 },
  easy: { xp: 15, gold: 8, skillXp: 12 },
  medium: { xp: 25, gold: 14, skillXp: 18 },
  hard: { xp: 40, gold: 22, skillXp: 28 },
  epic: { xp: 65, gold: 35, skillXp: 40 },
};

export default function QuestLog() {
  const hasHydrated = useStoreHydration();
  const activeQuests = useActiveQuests();
  const completedQuests = useCompletedQuests();
  const completeQuest = useGameStore((s) => s.completeQuest);
  const addQuest = useGameStore((s) => s.addQuest);
  const deleteQuest = useGameStore((s) => s.deleteQuest);
  const { play } = useSound();

  const [filter, setFilter] = useState<'all' | QuestType>('all');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<QuestType>('daily');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [subskillId, setSubskillId] = useState<SubskillId>('communication.conversation.initiation');

  const filteredActive = useMemo(
    () => (filter === 'all' ? activeQuests : activeQuests.filter((q) => q.type === filter)),
    [activeQuests, filter],
  );

  const handleComplete = (quest: Quest, target: HTMLButtonElement) => {
    const rect = target.getBoundingClientRect();
    const origin = {
      x: (rect.left + rect.width / 2) / window.innerWidth,
      y: (rect.top + rect.height / 2) / window.innerHeight,
    };
    const success = completeQuest(quest.id);
    if (!success) {
      play('error');
      return;
    }
    const path = quest.skillRewards[0] ? getSkillPath(quest.skillRewards[0].subskillId) : null;
    const accent = path ? path.domain.color : GOLD;
    play('questComplete');
    confetti({ particleCount: 45, spread: 50, startVelocity: 28, origin, colors: [accent, GOLD, TEXT] });
  };

  const handleCreateQuest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const preset = DIFFICULTY_PRESETS[difficulty];
    addQuest({
      title: trimmed,
      description: description.trim(),
      type,
      difficulty,
      skillRewards: [{ subskillId, xp: preset.skillXp }],
      xpReward: preset.xp,
      goldReward: preset.gold,
      icon: TYPE_ICON[type],
      tags: [],
      recurrence: type === 'daily' ? { type: 'daily' } : { type: 'once' },
      dueDate: null,
      linkedBossId: null,
      bossDamage: 0,
    });
    play('itemEquip');
    setTitle('');
    setDescription('');
    setShowForm(false);
  };

  if (!hasHydrated) return <QuestLogSkeleton />;

  return (
    <section className="w-full rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-px w-6" style={{ backgroundColor: `${GOLD}99` }} />
          <h2 className="font-serif text-lg font-semibold" style={{ color: TEXT }}>
            Quest Log
          </h2>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
          style={{ borderColor: showForm ? GOLD : RULE, backgroundColor: INK_BG, color: showForm ? GOLD : TEXT }}
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Close' : 'New Quest'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleCreateQuest}
            className="mb-5 overflow-hidden"
          >
            <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Quest title"
                className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                style={{ borderColor: RULE, backgroundColor: PANEL_BG, color: TEXT }}
              />
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                style={{ borderColor: RULE, backgroundColor: PANEL_BG, color: TEXT }}
              />
              <div className="flex flex-wrap gap-4">
                <FormGroup label="Type">
                  <SegmentedControl<QuestType>
                    options={QUEST_TYPES.map((t) => ({ value: t, label: QUEST_TYPE_LABELS[t] }))}
                    value={type}
                    onChange={setType}
                  />
                </FormGroup>
                <FormGroup label="Difficulty">
                  <SegmentedControl<Difficulty>
                    options={DIFFICULTY_LEVELS.map((d) => ({ value: d, label: d.charAt(0).toUpperCase() + d.slice(1) }))}
                    value={difficulty}
                    onChange={setDifficulty}
                  />
                </FormGroup>
              </div>
              <FormGroup label="Practice Skill">
                <select
                  value={subskillId}
                  onChange={(event) => setSubskillId(event.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                  style={{ borderColor: RULE, backgroundColor: PANEL_BG, color: TEXT }}
                >
                  {DOMAINS.map((domain) => (
                    <optgroup key={domain.id} label={domain.name}>
                      {SUBSKILLS.filter((item) => getSkillPath(item.id)?.domain.id === domain.id).map((item) => {
                        const path = getSkillPath(item.id);
                        return <option key={item.id} value={item.id}>{path?.skill.name} — {item.name}</option>;
                      })}
                    </optgroup>
                  ))}
                </select>
              </FormGroup>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-xs" style={{ color: MUTED }}>
                  +{DIFFICULTY_PRESETS[difficulty].xp} XP · +{DIFFICULTY_PRESETS[difficulty].gold} gold
                </span>
                <button
                  type="submit"
                  className="rounded-md px-4 py-1.5 text-sm font-semibold transition hover:brightness-110"
                  style={{ backgroundColor: GOLD, color: INK_BG }}
                >
                  Add to Log
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mb-4 flex gap-1.5">
        {(['all', ...QUEST_TYPES] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="rounded-full px-3 py-1 text-xs font-medium transition"
            style={{
              backgroundColor: filter === f ? GOLD : INK_BG,
              color: filter === f ? INK_BG : MUTED,
            }}
          >
            {f === 'all' ? 'All' : QUEST_TYPE_LABELS[f]}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {filteredActive.length === 0 && (
            <motion.li
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-xl border border-dashed p-6 text-center text-sm"
              style={{ borderColor: RULE, color: MUTED }}
            >
              No quests here. Log one above to start earning XP.
            </motion.li>
          )}
          {filteredActive.map((quest) => (
            <QuestRow key={quest.id} quest={quest} onComplete={handleComplete} onDelete={deleteQuest} />
          ))}
        </AnimatePresence>
      </ul>

      {completedQuests.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
            Completed Today
          </p>
          <ul className="space-y-1.5">
            <AnimatePresence initial={false}>
              {completedQuests.map((quest) => (
                <motion.li
                  key={quest.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm"
                  style={{ color: MUTED }}
                >
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="line-through decoration-current/50">{quest.title}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}
    </section>
  );
}

function QuestRow({
  quest,
  onComplete,
  onDelete,
}: {
  quest: Quest;
  onComplete: (quest: Quest, target: HTMLButtonElement) => void;
  onDelete: (id: string) => void;
}) {
  const Icon = resolveIcon(quest.icon);
  const diffConfig = DIFFICULTY_CONFIGS[quest.difficulty];
  const displayXp = applyDifficultyToXp(quest.xpReward, quest.difficulty);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.25 } }}
      className="group flex items-center gap-3 rounded-xl border p-3 transition"
      style={{ borderColor: RULE, backgroundColor: INK_BG }}
    >
      <button
        onClick={(e) => onComplete(quest, e.currentTarget)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition hover:scale-105 active:scale-95"
        style={{ borderColor: RULE, color: MUTED }}
        aria-label={`Complete ${quest.title}`}
      >
        <Icon className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium" style={{ color: TEXT }}>
            {quest.title}
          </p>
          {quest.streak > 0 && (
            <span className="flex items-center gap-0.5 text-xs font-semibold text-orange-400">
              <Flame className="h-3 w-3" /> {quest.streak}
            </span>
          )}
        </div>
        {quest.description && (
          <p className="truncate text-xs" style={{ color: MUTED }}>
            {quest.description}
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
            style={{ color: diffConfig.color, backgroundColor: `${diffConfig.color}1a` }}
          >
            {diffConfig.label}
          </span>
          {quest.skillRewards.map((reward) => {
            const path = getSkillPath(reward.subskillId);
            if (!path) return null;
            return (
              <span
                key={reward.subskillId}
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ color: path.domain.color, backgroundColor: `${path.domain.color}1a` }}
              >
                +{reward.xp} {path.subskill.name}
              </span>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-mono text-xs" style={{ color: GOLD }}>
          +{displayXp} XP
        </span>
        <button
          onClick={() => onDelete(quest.id)}
          className="opacity-0 transition hover:text-red-400 group-hover:opacity-100"
          style={{ color: MUTED }}
          aria-label={`Delete ${quest.title}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.li>
  );
}

function FormGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
        {label}
      </p>
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex overflow-hidden rounded-md border" style={{ borderColor: RULE }}>
      {options.map((opt) => (
        <button
          type="button"
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className="px-2.5 py-1 text-xs font-medium transition"
          style={{
            backgroundColor: value === opt.value ? GOLD : PANEL_BG,
            color: value === opt.value ? INK_BG : MUTED,
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function QuestLogSkeleton() {
  return (
    <section className="w-full animate-pulse rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 h-6 w-32 rounded" style={{ backgroundColor: SURFACE }} />
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-14 rounded-xl" style={{ backgroundColor: SURFACE }} />
        ))}
      </div>
    </section>
  );
}
