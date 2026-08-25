'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Check, Coins, Flame, Pencil } from 'lucide-react';

import { DOMAINS, getDomainXp, getSkillsForDomain, getSkillXp, getSubskillProgress, getSubskillsForSkill } from '@/lib/skill-config';
import { getLevelProgress } from '@/lib/game-config';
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
  const skillProgress = useGameStore((state) => state.skillProgress);
  const events = useGameEvents();
  const dismissEvent = useGameStore((state) => state.dismissEvent);
  const renameCharacter = useGameStore((state) => state.renameCharacter);
  const { play } = useSound();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(character.name);

  useEffect(() => {
    const relevant = events.filter((event) => event.type === 'LEVEL_UP' || event.type === 'SKILL_LEVEL_UP');
    relevant.forEach((event) => {
      const characterLevel = event.type === 'LEVEL_UP';
      play(characterLevel ? 'levelUp' : 'statLevelUp');
      confetti({ particleCount: characterLevel ? 120 : 60, spread: 70, origin: { y: 0.35 }, colors: [GOLD, TEXT] });
      dismissEvent(event.id);
    });
  }, [events, play, dismissEvent]);

  const saveName = () => {
    if (nameDraft.trim()) renameCharacter(nameDraft);
    setEditingName(false);
  };

  if (!hasHydrated) return <CharacterSheetSkeleton />;

  return (
    <section className="w-full rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {editingName ? (
            <div className="flex items-center gap-2">
              <input autoFocus value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && saveName()} onBlur={saveName} className="rounded-md border px-2 py-1 font-serif text-lg outline-none" style={{ borderColor: RULE, backgroundColor: INK_BG, color: TEXT }} />
              <Check className="h-4 w-4" style={{ color: GOLD }} />
            </div>
          ) : (
            <button onClick={() => setEditingName(true)} className="flex items-center gap-2 font-serif text-xl font-semibold" style={{ color: TEXT }}>
              {character.name}<Pencil className="h-3.5 w-3.5" style={{ color: MUTED }} />
            </button>
          )}
          <p className="text-sm" style={{ color: MUTED }}>{character.characterClass} · Building real-world capabilities</p>
        </div>
        <div className="flex gap-2">
          <Badge><Coins className="h-4 w-4" /> {character.gold}</Badge>
          <Badge><Flame className="h-4 w-4 text-orange-400" /> {character.currentStreak}</Badge>
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-1.5 flex items-end justify-between">
          <span className="font-serif text-3xl font-bold" style={{ color: TEXT }}>Life Lv. {levelProgress.level}</span>
          <span className="font-mono text-xs" style={{ color: MUTED }}>{levelProgress.xpIntoLevel} / {levelProgress.xpForNextLevel} XP</span>
        </div>
        <ProgressBar percent={levelProgress.progressPercent} color={GOLD} />
      </div>

      <div className="mt-8 space-y-5">
        {DOMAINS.map((domain) => {
          const DomainIcon = resolveIcon(domain.icon);
          const domainProgress = getLevelProgress(getDomainXp(skillProgress, domain.id));
          return (
            <div key={domain.id} className="rounded-xl border p-4" style={{ borderColor: RULE, backgroundColor: INK_BG }}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-serif font-semibold" style={{ color: TEXT }}><DomainIcon className="h-4 w-4" style={{ color: domain.color }} /> {domain.name}</h3>
                <span className="font-mono text-xs" style={{ color: domain.color }}>Lv {domainProgress.level} · {domainProgress.totalXp} XP</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {getSkillsForDomain(domain.id).map((skill) => {
                  const skillLevel = getLevelProgress(getSkillXp(skillProgress, skill.id));
                  return (
                    <div key={skill.id}>
                      <div className="mb-2 flex justify-between text-sm"><span style={{ color: TEXT }}>{skill.name}</span><span style={{ color: MUTED }}>Lv {skillLevel.level}</span></div>
                      <div className="space-y-2">
                        {getSubskillsForSkill(skill.id).map((subskill) => {
                          const progress = getSubskillProgress(skillProgress, subskill.id)!;
                          return (
                            <div key={subskill.id}>
                              <div className="mb-1 flex justify-between text-[11px]" style={{ color: MUTED }}><span>{subskill.name}</span><span>Lv {progress.level} · {progress.totalXp} XP</span></div>
                              <ProgressBar percent={progress.progressPercent} color={domain.color} compact />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm" style={{ borderColor: RULE, backgroundColor: INK_BG, color: GOLD }}>{children}</div>;
}

function ProgressBar({ percent, color, compact = false }: { percent: number; color: string; compact?: boolean }) {
  return <div className={`${compact ? 'h-1' : 'h-2.5'} overflow-hidden rounded-full`} style={{ backgroundColor: SURFACE }}><motion.div className="h-full rounded-full" style={{ backgroundColor: color }} initial={{ width: 0 }} animate={{ width: `${percent}%` }} /></div>;
}

function CharacterSheetSkeleton() {
  return <section className="h-96 w-full animate-pulse rounded-2xl border" style={{ borderColor: RULE, backgroundColor: PANEL_BG }} />;
}
