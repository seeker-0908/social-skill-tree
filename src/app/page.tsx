'use client';

/**
 * ============================================================================
 * LIFE RPG — Dashboard Entry Page
 * ============================================================================
 * Gates the whole page behind useStoreHydration() so the tab bar and content
 * never render against the pre-rehydration seed data — a single "Loading
 * your save file" spinner covers that instant, then the real dashboard
 * mounts once. Only the active tab's component is mounted at a time.
 * ============================================================================
 */

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home as HomeIcon, Network, ScrollText, ShoppingBag, Swords } from 'lucide-react';

import ProgressHome from '@/components/game/ProgressHome';
import SkillTree from '@/components/game/SkillTree';
import ProgressEventToast from '@/components/game/ProgressEventToast';
import QuestLog from '@/components/game/QuestLog';
import BossBattle from '@/components/game/BossBattle';
import RewardShop from '@/components/game/RewardShop';
import { useStoreHydration } from '@/store/useGameStore';

type TabId = 'home' | 'tree' | 'quests' | 'bosses' | 'shop';

const TABS: { id: TabId; label: string; icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'tree', label: 'Skill Tree', icon: Network },
  { id: 'quests', label: 'Quests', icon: ScrollText },
  { id: 'bosses', label: 'Boss Fights', icon: Swords },
  { id: 'shop', label: 'Reward Shop', icon: ShoppingBag },
];

export default function Home() {
  const hasHydrated = useStoreHydration();
  const [activeTab, setActiveTab] = useState<TabId>('home');

  if (!hasHydrated) {
    return <LoadingScreen />;
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <ProgressEventToast />
        <header className="mb-8 text-center">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-parchment">Social Skill Tree</h1>
          <p className="mt-1 text-sm text-parchment-muted">Practice, agency, and visible progress.</p>
        </header>

        <nav className="mb-8 flex justify-center" aria-label="Dashboard sections">
          <div className="inline-flex flex-wrap justify-center gap-1 rounded-full border border-rule bg-ink-900 p-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={tab.label}
                  className={`relative rounded-full px-4 py-2 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 ${
                    active ? 'text-ink-950' : 'text-parchment-muted hover:text-parchment'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-tab-pill"
                      className="absolute inset-0 rounded-full bg-gold"
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="relative flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'home' && <ProgressHome onOpenTree={() => setActiveTab('tree')} onOpenQuests={() => setActiveTab('quests')} />}
            {activeTab === 'tree' && <SkillTree />}
            {activeTab === 'quests' && <QuestLog />}
            {activeTab === 'bosses' && <BossBattle />}
            {activeTab === 'shop' && <RewardShop />}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        className="h-10 w-10 rounded-full border-2"
        style={{ borderColor: 'var(--color-gold)', borderTopColor: 'transparent' }}
        role="status"
        aria-label="Loading your save file"
      />
      <p className="font-serif text-sm tracking-widest text-parchment-muted">Loading your save file…</p>
    </div>
  );
}
