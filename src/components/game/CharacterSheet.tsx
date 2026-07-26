'use client';

/**
 * ============================================================================
 * LIFE RPG — CharacterSheet
 * ============================================================================
 * The character's home base: name/class, gold + streak, an animated level
 * bar, and a five-point radar of STR/INT/DEX/CHA/WIL. Listens for LEVEL_UP
 * and STAT_LEVEL_UP events on the shared event log (fired by whatever quest
 * or boss action caused them) and reacts with confetti, sound, and a
 * "Level Up" seal — this component doesn't need to know what triggered the
 * gain, only that it happened.
 * ============================================================================
 */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { Check, Coins, Flame, Pencil } from 'lucide-react';

import { STAT_KEYS } from '@/types/game';
import { STAT_DEFINITIONS, getCharacterArchetype, getLevelProgress } from '@/lib/game-config';
import { useCharacter, useGameEvents, useGameStore, useLevelProgress, useStoreHydration } from '@/store/useGameStore';
import { useSound } from '@/hooks/useSound';
import { resolveIcon } from '@/lib/icons';

const INK_BG = '#0B0F19';
const PANEL_BG = '#131A2A';
const SURFACE = '#1B2438';
const RULE = '#26314A';
const TEXT = '#E8ECF4';
const MUTED = '#8B96AE';
const GOLD = '#D4A343';

export default function CharacterSheet() {
  const hasHydrated = useStoreHydration();
  const character = useCharacter();
  const levelProgress = useLevelProgress();
  const shopItems = useGameStore((s) => s.shopItems);
  const events = useGameEvents();
  const dismissEvent = useGameStore((s) => s.dismissEvent);
  const renameCharacter = useGameStore((s) => s.renameCharacter);
  const { play } = useSound();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(character.name);
  const [celebrate, setCelebrate] = useState<'level' | 'stat' | null>(null);

  useEffect(() => {
    const relevant = events.filter((e) => e.type === 'LEVEL_UP' || e.type === 'STAT_LEVEL_UP');
    if (relevant.length === 0) return;

    relevant.forEach((event) => {
      const isLevelUp = event.type === 'LEVEL_UP';
      play(isLevelUp ? 'levelUp' : 'statLevelUp');
      confetti({
        particleCount: isLevelUp ? 150 : 70,
        spread: isLevelUp ? 90 : 60,
        startVelocity: isLevelUp ? 45 : 30,
        origin: { y: 0.35 },
        colors: [GOLD, TEXT, MUTED],
        ticks: 220,
      });
      setCelebrate(isLevelUp ? 'level' : 'stat');
      dismissEvent(event.id);
    });

    const timeout = setTimeout(() => setCelebrate(null), 1200);
    return () => clearTimeout(timeout);
  }, [events, play, dismissEvent]);

  const archetype = useMemo(() => getCharacterArchetype(character.stats), [character.stats]);

  const equippedTitleItem = useMemo(() => {
    const titleId = character.equippedCosmetics.title;
    return titleId ? shopItems.find((i) => i.id === titleId) : undefined;
  }, [character.equippedCosmetics.title, shopItems]);

  const equippedFrameItem = useMemo(() => {
    const frameId = character.equippedCosmetics.avatarFrame;
    return frameId ? shopItems.find((i) => i.id === frameId) : undefined;
  }, [character.equippedCosmetics.avatarFrame, shopItems]);

  const radarData = useMemo(() => {
    const maxLevel = Math.max(1, ...STAT_KEYS.map((k) => character.stats[k].level));
    const ceiling = maxLevel + 3;
    return STAT_KEYS.map((key) => ({
      stat: STAT_DEFINITIONS[key].shortLabel,
      key,
      value: character.stats[key].level,
      ceiling,
    }));
  }, [character.stats]);

  const handleNameSubmit = () => {
    const trimmed = nameDraft.trim();
    if (trimmed) renameCharacter(trimmed);
    setEditingName(false);
  };

  if (!hasHydrated) return <CharacterSheetSkeleton />;

  return (
    <section
      className="relative w-full overflow-hidden rounded-2xl border p-6"
      style={{ borderColor: RULE, backgroundColor: PANEL_BG }}
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-10 blur-3xl" style={{ backgroundColor: GOLD }} />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 font-serif text-2xl"
            style={{ borderColor: equippedFrameItem ? GOLD : RULE, backgroundColor: SURFACE, color: GOLD }}
          >
            {character.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
                  onBlur={handleNameSubmit}
                  className="rounded-md border bg-[#0B0F19] px-2 py-1 font-serif text-lg outline-none"
                  style={{ borderColor: RULE, color: TEXT }}
                />
                <button
                  onClick={handleNameSubmit}
                  className="rounded-md p-1.5"
                  style={{ backgroundColor: GOLD, color: INK_BG }}
                  aria-label="Save name"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setNameDraft(character.name);
                  setEditingName(true);
                }}
                className="group flex items-center gap-2 font-serif text-xl font-semibold"
                style={{ color: TEXT }}
              >
                {character.name}
                <Pencil className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" style={{ color: MUTED }} />
              </button>
            )}
            <p className="text-sm" style={{ color: MUTED }}>
              {character.characterClass} · <span style={{ color: GOLD }}>{archetype}</span>
              {equippedTitleItem && <span> · {equippedTitleItem.name}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm"
            style={{ borderColor: RULE, backgroundColor: INK_BG, color: GOLD }}
          >
            <Coins className="h-4 w-4" /> {character.gold}
          </div>
          <div
            className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm text-orange-400"
            style={{ borderColor: RULE, backgroundColor: INK_BG }}
          >
            <Flame className="h-4 w-4" /> {character.currentStreak}
          </div>
        </div>
      </div>

      <div className="relative mt-6">
        <div className="mb-1.5 flex items-end justify-between">
          <span className="font-serif text-3xl font-bold" style={{ color: TEXT }}>
            Lv. {levelProgress.level}
          </span>
          <span className="font-mono text-xs" style={{ color: MUTED }}>
            {levelProgress.xpIntoLevel} / {levelProgress.xpForNextLevel} XP
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full border" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#8a6a1f] via-[#D4A343] to-[#f0cf7a]"
            initial={{ width: 0 }}
            animate={{ width: `${levelProgress.progressPercent}%` }}
            transition={{ type: 'spring', stiffness: 90, damping: 20 }}
          />
        </div>
      </div>

      <div className="relative mt-8 grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div className="relative">
          <AnimatePresence>
            {celebrate && (
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.1 }}
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
              >
                <span
                  className="rounded-full border px-4 py-1.5 font-serif text-sm font-semibold uppercase tracking-widest"
                  style={{ borderColor: GOLD, backgroundColor: `${INK_BG}e6`, color: GOLD }}
                >
                  {celebrate === 'level' ? 'Level Up' : 'Stat Up'}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          <ResponsiveContainer width="100%" height={260}>
            <RadarChart data={radarData} outerRadius="70%">
              <PolarGrid stroke={RULE} />
              <PolarAngleAxis dataKey="stat" tick={{ fill: MUTED, fontSize: 12, fontWeight: 700 }} />
              <PolarRadiusAxis angle={90} domain={[0, radarData[0]?.ceiling ?? 10]} tick={false} axisLine={false} />
              <Radar
                dataKey="value"
                stroke={GOLD}
                fill={GOLD}
                fillOpacity={0.22}
                strokeWidth={2}
                isAnimationActive
                animationDuration={800}
                dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) => {
                  const idx = index ?? 0;
                  const key = radarData[idx]?.key;
                  const color = key ? STAT_DEFINITIONS[key].color : GOLD;
                  return <circle key={`stat-dot-${idx}`} cx={cx} cy={cy} r={4.5} fill={color} stroke={INK_BG} strokeWidth={2} />;
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col justify-center gap-3">
          {STAT_KEYS.map((key) => {
            const stat = character.stats[key];
            const def = STAT_DEFINITIONS[key];
            const progress = getLevelProgress(stat.xp);
            const Icon = resolveIcon(def.icon);
            return (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium" style={{ color: TEXT }}>
                    <Icon className="h-3.5 w-3.5" style={{ color: def.color }} />
                    {def.label}
                  </span>
                  <span className="font-mono text-xs" style={{ color: MUTED }}>
                    Lv {stat.level}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: INK_BG }}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: def.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${progress.progressPercent}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CharacterSheetSkeleton() {
  return (
    <section className="w-full animate-pulse rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full" style={{ backgroundColor: SURFACE }} />
        <div className="space-y-2">
          <div className="h-5 w-32 rounded" style={{ backgroundColor: SURFACE }} />
          <div className="h-3 w-24 rounded" style={{ backgroundColor: SURFACE }} />
        </div>
      </div>
      <div className="mt-6 h-3 w-full rounded-full" style={{ backgroundColor: SURFACE }} />
      <div className="mt-8 h-64 w-full rounded-xl" style={{ backgroundColor: SURFACE }} />
    </section>
  );
}
