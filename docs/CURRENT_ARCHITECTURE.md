# Current Architecture

## Baseline and stack

- Upstream: `gxxnja/life-rpg`
- Baseline commit/tag: `3e80fd5a4544e397cc843d80cce5ff018b0633a9` / `life-rpg-baseline`
- Stack: Next.js 16 App Router, React 19, TypeScript, Zustand, Tailwind CSS, Framer Motion, Lucide, and canvas-confetti
- Runtime: local-first browser application; Supabase remains an inactive legacy schema reference

## Domain sources of truth

- `src/types/game.ts`: quests, bosses, character/global progression, rewards, inventory, themes, and game events.
- `src/types/skills.ts`: framework-independent Domain, Skill, Subskill, reward, and progress types.
- `src/lib/skill-config.ts`: the centralized built-in taxonomy, stable-ID lookup, hierarchy selectors, reward validation/scaling, and derived aggregation.
- `src/lib/game-config.ts`: shared XP curve, difficulty multipliers, themes, rarity, streak milestones, and character factory.
- `src/lib/persistence-migration.ts`: defensive version 1 → 2 local-save migration.
- `src/store/useGameStore.ts`: transactional Zustand actions and persisted player state.

## Social progression model

The hierarchy has three configured definition levels:

```text
Domain → Skill → Subskill
```

Only Subskills receive XP directly. `SkillProgressMap` stores lifetime cumulative XP keyed by stable namespaced Subskill ID. Subskill levels, Skill totals, and Domain totals are derived with the existing `100 × level^1.5` curve. Definitions are not persisted with player state.

The bundled catalog currently contains Communication, Social Navigation, and Agency. It is configuration rather than schema; another Domain can be added without adding fields to the character or quest types.

## Quest completion flow

1. `QuestLog` calls `completeQuest(questId)`.
2. The store rejects a missing/non-active quest.
3. Global XP, gold, and each `SkillReward` are scaled with the existing difficulty configuration.
4. Every reward Subskill ID and XP value is validated before state changes; an invalid reward rejects the transaction.
5. Global character XP/level and Subskill lifetime XP are updated.
6. Subskill level-up and character level-up events are emitted.
7. Existing streak, recurrence, boss damage, completion timestamp, and persistence behavior runs in the same transaction.

One quest may reward multiple Subskills with independent base XP. Global character XP remains separate from skill XP and does not depend on another person's response.

## State and persistence

Zustand persists under `life-rpg-storage` with schema version 2. Persisted slices are character, skill progress, quests, bosses, shop items, inventory, purchase history, and unlocked themes. Transient events and hydration state are excluded.

The explicit version 1 → 2 migration:

- preserves identity, global XP/level, gold, streaks, cosmetics, quests, bosses, shop/inventory/history, and themes;
- removes `character.stats` and legacy `statRewards` fields;
- initializes social skill progress at zero;
- normalizes existing quest and Boss `skillRewards` to registered IDs only;
- never translates legacy Stat XP into social capability XP.

Manual hydration remains enabled to avoid server-side localStorage access. Page reloads preserve global and Subskill progress.

## UI

- `CharacterSheet` displays global Life level and a functional grouped Domain/Skill/Subskill summary.
- The fixed five-axis radar and highest-Stat archetype are retired.
- `QuestLog` creates quests against any registered Subskill and displays resolved reward names.
- Bosses, reward shop, inventory, themes, gold, recurrence, and streaks remain with minimum compatibility changes.
- The polished navigable skill tree is deferred to Phase 4.

## Tests and verification

The dependency-free test setup uses TypeScript plus Node's built-in test runner. `tests/progression.test.ts` covers:

- unseen and multiple Subskill rewards;
- difficulty scaling and level derivation;
- invalid-ID atomic rejection;
- hierarchy parent/child resolution and aggregation;
- quest completion awarding global and Subskill XP;
- safe version 1 migration without semantic Stat mapping.

Current verification:

- `npm run typecheck`: passes.
- `npm test`: 9 tests pass.
- `npm run build`: passes; Turbopack retains the known non-blocking Tailwind `@theme` parser warning.
- Manual local browser verification: dashboard and hierarchy render; quest completion updates global/Subskill/parent progress; reload preserves progress; no console errors observed.
- `npm run lint`: still invokes the removed `next lint` command and remains a tooling follow-up.

## Supabase boundary

`supabase/schema.sql` still represents the inactive upstream fixed-Stat cloud design. It was not activated or rewritten in Phase 2. `docs/DATA_MODEL.md` records the normalized tables required before a future cloud phase. No client code calls Supabase.

## Deferred work and risks

- Attempts, anticipated/actual difficulty, reflections, skips, and quest modification belong to Phase 3.
- Metrics and milestones need a design tied to attempt history rather than mutable XP snapshots.
- Catalog version upgrades and cloud conflict resolution remain undefined.
- The store still combines domain rules, date logic, persistence, and UI event creation.
- Recurrence date logic lacks boundary tests for time zones and daylight-saving transitions.
- Boss, gold, shop, and theme systems are retained but may not remain central to the product.
- The checked-in Supabase schema must not be treated as current application parity.
