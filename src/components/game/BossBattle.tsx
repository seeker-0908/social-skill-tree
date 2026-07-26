'use client';

/**
 * ============================================================================
 * LIFE RPG — BossBattle
 * ============================================================================
 * Renders every active raid as an HP-bar card. This component never calls
 * completeQuest itself — damage comes from QuestLog completing a linked
 * quest — it only listens for BOSS_DAMAGED / BOSS_DEFEATED / BOSS_FAILED on
 * the shared event log and turns them into a shake, a floating "-N", a
 * sound, and (on defeat) a gold victory seal + confetti.
 * ============================================================================
 */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Plus, Skull, Swords, Trophy, X } from 'lucide-react';

import { DIFFICULTY_LEVELS } from '@/types/game';
import type { Boss, Difficulty, StatKey } from '@/types/game';
import { DIFFICULTY_CONFIGS, STAT_DEFINITIONS } from '@/lib/game-config';
import { useGameEvents, useGameStore, useStoreHydration } from '@/store/useGameStore';
import { useSound } from '@/hooks/useSound';

const RULE = '#26314A';
const INK_BG = '#0B0F19';
const PANEL_BG = '#131A2A';
const SURFACE = '#1B2438';
const TEXT = '#E8ECF4';
const MUTED = '#8B96AE';
const GOLD = '#D4A343';

interface DamagePopup {
  id: string;
  bossId: string;
  amount: number;
}

export default function BossBattle() {
  const hasHydrated = useStoreHydration();
  const bosses = useGameStore((s) => s.bosses);
  const addBoss = useGameStore((s) => s.addBoss);
  const events = useGameEvents();
  const dismissEvent = useGameStore((s) => s.dismissEvent);
  const { play } = useSound();

  const [popups, setPopups] = useState<DamagePopup[]>([]);
  const [shakeTokens, setShakeTokens] = useState<Record<string, number>>({});
  const [victoryId, setVictoryId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [maxHp, setMaxHp] = useState(300);
  const [deadlineDays, setDeadlineDays] = useState(14);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  useEffect(() => {
    const relevant = events.filter(
      (e) => e.type === 'BOSS_DAMAGED' || e.type === 'BOSS_DEFEATED' || e.type === 'BOSS_FAILED',
    );
    if (relevant.length === 0) return;

    relevant.forEach((event) => {
      const bossId = (event.payload?.bossId as string | undefined) ?? '';

      if (event.type === 'BOSS_DAMAGED') {
        const amount = (event.payload?.damage as number | undefined) ?? 0;
        play('bossHit');
        setPopups((prev) => [...prev, { id: event.id, bossId, amount }]);
        setShakeTokens((prev) => ({ ...prev, [bossId]: (prev[bossId] ?? 0) + 1 }));
        setTimeout(() => setPopups((prev) => prev.filter((p) => p.id !== event.id)), 1100);
      }

      if (event.type === 'BOSS_DEFEATED') {
        play('bossDefeated');
        confetti({
          particleCount: 180,
          spread: 100,
          startVelocity: 50,
          origin: { y: 0.4 },
          colors: [GOLD, TEXT, '#f0cf7a'],
        });
        setVictoryId(bossId);
        setTimeout(() => setVictoryId(null), 2200);
      }

      if (event.type === 'BOSS_FAILED') {
        play('error');
      }

      dismissEvent(event.id);
    });
  }, [events, play, dismissEvent]);

  const activeBosses = useMemo(() => bosses.filter((b) => b.status === 'active'), [bosses]);
  const pastBosses = useMemo(() => bosses.filter((b) => b.status !== 'active'), [bosses]);

  const handleCreateBoss = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + deadlineDays);
    addBoss({
      name: trimmed,
      description: description.trim(),
      category: category.trim() || 'General',
      maxHp,
      difficulty,
      statRewards: {},
      xpReward: Math.round(maxHp * 0.6),
      goldReward: Math.round(maxHp * 0.4),
      itemRewardId: null,
      phases: [
        { thresholdPercent: 50, label: 'Halfway There', message: 'Momentum is building.' },
        { thresholdPercent: 20, label: 'Final Countdown', message: 'The finish line is close.' },
      ],
      spriteTheme: 'default-boss',
      deadline: deadline.toISOString(),
    });
    play('itemEquip');
    setName('');
    setDescription('');
    setCategory('');
    setMaxHp(300);
    setDeadlineDays(14);
    setShowForm(false);
  };

  if (!hasHydrated) return <BossBattleSkeleton />;

  return (
    <section className="w-full rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-px w-6" style={{ backgroundColor: `${GOLD}99` }} />
          <h2 className="font-serif text-lg font-semibold" style={{ color: TEXT }}>
            Boss Battles
          </h2>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
          style={{ borderColor: showForm ? GOLD : RULE, backgroundColor: INK_BG, color: showForm ? GOLD : TEXT }}
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Close' : 'New Raid'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleCreateBoss}
            className="mb-5 overflow-hidden"
          >
            <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Boss name (e.g. Bar Exam, Marathon Training)"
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
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category (e.g. Exam Prep)"
                className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                style={{ borderColor: RULE, backgroundColor: PANEL_BG, color: TEXT }}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
                    Boss HP: <span style={{ color: GOLD }}>{maxHp}</span>
                  </span>
                  <input
                    type="range"
                    min={100}
                    max={1000}
                    step={50}
                    value={maxHp}
                    onChange={(e) => setMaxHp(Number(e.target.value))}
                    className="w-full accent-[#D4A343]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
                    Deadline: <span style={{ color: GOLD }}>{deadlineDays} days</span>
                  </span>
                  <input
                    type="range"
                    min={3}
                    max={60}
                    step={1}
                    value={deadlineDays}
                    onChange={(e) => setDeadlineDays(Number(e.target.value))}
                    className="w-full accent-[#D4A343]"
                  />
                </label>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
                  Difficulty
                </p>
                <div className="flex overflow-hidden rounded-md border" style={{ borderColor: RULE }}>
                  {DIFFICULTY_LEVELS.map((d) => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className="px-2.5 py-1 text-xs font-medium transition"
                      style={{
                        backgroundColor: difficulty === d ? GOLD : PANEL_BG,
                        color: difficulty === d ? INK_BG : MUTED,
                      }}
                    >
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-xs" style={{ color: MUTED }}>
                  +{Math.round(maxHp * 0.6)} XP · +{Math.round(maxHp * 0.4)} gold on defeat
                </span>
                <button
                  type="submit"
                  className="rounded-md px-4 py-1.5 text-sm font-semibold transition hover:brightness-110"
                  style={{ backgroundColor: GOLD, color: INK_BG }}
                >
                  Summon Boss
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {activeBosses.length === 0 && pastBosses.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm" style={{ borderColor: RULE, color: MUTED }}>
          No active raids. Turn a long-term goal into a boss above, then link your dailies to it in the Quest Log.
        </div>
      )}

      <div className="space-y-4">
        {activeBosses.map((boss) => (
          <BossCard
            key={boss.id}
            boss={boss}
            shakeToken={shakeTokens[boss.id] ?? 0}
            popups={popups.filter((p) => p.bossId === boss.id)}
            victorious={victoryId === boss.id}
          />
        ))}
      </div>

      {pastBosses.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
            Past Encounters
          </p>
          <ul className="space-y-1.5">
            {pastBosses.map((boss) => (
              <li
                key={boss.id}
                className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: RULE }}
              >
                {boss.status === 'defeated' ? (
                  <Trophy className="h-3.5 w-3.5" style={{ color: GOLD }} />
                ) : (
                  <Skull className="h-3.5 w-3.5" style={{ color: MUTED }} />
                )}
                <span style={{ color: boss.status === 'defeated' ? TEXT : MUTED }} className={boss.status !== 'defeated' ? 'line-through' : ''}>
                  {boss.name}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function BossCard({
  boss,
  shakeToken,
  popups,
  victorious,
}: {
  boss: Boss;
  shakeToken: number;
  popups: DamagePopup[];
  victorious: boolean;
}) {
  const hpPercent = Math.max(0, Math.min(100, (boss.currentHp / boss.maxHp) * 100));
  const barColor = hpPercent > 50 ? GOLD : hpPercent > 20 ? '#f97316' : '#dc2626';
  const diffConfig = DIFFICULTY_CONFIGS[boss.difficulty];
  const daysLeft = Math.ceil((new Date(boss.deadline).getTime() - Date.now()) / 86_400_000);
  const activePhase = [...boss.phases].sort((a, b) => b.thresholdPercent - a.thresholdPercent).find((p) => hpPercent <= p.thresholdPercent);
  const statEntries = Object.entries(boss.statRewards) as [StatKey, number][];

  return (
    <div className="relative overflow-hidden rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
      <AnimatePresence>
        {victorious && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex items-center justify-center"
            style={{ backgroundColor: `${INK_BG}e6` }}
          >
            <motion.span
              initial={{ scale: 0.6, rotate: -6 }}
              animate={{ scale: 1, rotate: -6 }}
              className="rounded border-2 px-4 py-1.5 font-serif text-lg font-bold uppercase tracking-widest"
              style={{ borderColor: GOLD, color: GOLD }}
            >
              Victory
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {popups.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: 0, y: -36 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
            className="pointer-events-none absolute right-6 top-2 z-10 font-mono text-sm font-bold text-red-400"
          >
            -{p.amount}
          </motion.span>
        ))}
      </AnimatePresence>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-base font-semibold" style={{ color: TEXT }}>
            {boss.name}
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: MUTED }}>
            {boss.description}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
          style={{ color: diffConfig.color, backgroundColor: `${diffConfig.color}1a` }}
        >
          {diffConfig.label}
        </span>
      </div>

      <motion.div key={shakeToken} className="mt-3" initial={{ x: 0 }} animate={shakeToken > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
        <div className="mb-1 flex items-center justify-between font-mono text-xs" style={{ color: MUTED }}>
          <span>
            {boss.currentHp} / {boss.maxHp} HP
          </span>
          <span style={{ color: daysLeft <= 3 ? '#f87171' : MUTED }}>{daysLeft >= 0 ? `${daysLeft}d left` : 'Overdue'}</span>
        </div>
        <div className="h-4 overflow-hidden rounded-full border" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: barColor }}
            animate={{ width: `${hpPercent}%` }}
            transition={{ type: 'spring', stiffness: 80, damping: 18 }}
          />
        </div>
      </motion.div>

      {activePhase && (
        <p className="mt-2 flex items-center gap-1.5 text-xs italic" style={{ color: `${GOLD}e6` }}>
          <Swords className="h-3 w-3" /> {activePhase.label} — {activePhase.message}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {statEntries.map(([key, amount]) => (
          <span
            key={key}
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ color: STAT_DEFINITIONS[key].color, backgroundColor: `${STAT_DEFINITIONS[key].color}1a` }}
          >
            +{amount} {key}
          </span>
        ))}
        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ color: GOLD, backgroundColor: `${GOLD}1a` }}>
          +{boss.xpReward} XP on defeat
        </span>
      </div>
    </div>
  );
}

function BossBattleSkeleton() {
  return (
    <section className="w-full animate-pulse rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 h-6 w-36 rounded" style={{ backgroundColor: SURFACE }} />
      <div className="h-40 rounded-xl" style={{ backgroundColor: SURFACE }} />
    </section>
  );
}
