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
- `src/lib/quest-progression.ts`: personal-difficulty validation and deterministic attempt reward calculations.
- `src/lib/milestone-config.ts`: stable milestone definitions and configuration validation.
- `src/lib/milestone-progression.ts`: pure deterministic condition evaluation.
- `src/lib/skill-tree.ts`: safe configuration-to-tree construction helpers.
- `src/lib/persistence-migration.ts`: defensive local-save migration through version 4.
- `src/store/useGameStore.ts`: transactional Zustand actions and persisted player state.

## Social progression model

The hierarchy has three configured definition levels:

```text
Domain → Skill → Subskill
```

Only Subskills receive XP directly. `SkillProgressMap` stores lifetime cumulative XP keyed by stable namespaced Subskill ID. Subskill levels, Skill totals, and Domain totals are derived with the existing `100 × level^1.5` curve. Definitions are not persisted with player state.

The bundled catalog currently contains Communication, Social Navigation, and Agency. It is configuration rather than schema; another Domain can be added without adding fields to the character or quest types.

## Quest-attempt lifecycle

1. `QuestLog` starts a Quest with a required 1–10 anticipated difficulty for Practice and Real-world activities and an optional note.
2. The store creates a separate `QuestAttempt` snapshot and prevents a second active attempt for the same Quest.
3. The player records the attempt as completed or partial with required actual difficulty, or skips it without penalty.
4. The reward engine validates the authored Quest and personal rating before any state change.
5. Authored difficulty scaling is applied first, followed by the bounded personal-difficulty bonus and the completion factor. Partial attempts receive 50%; completed attempts receive 100%; skipped attempts receive zero.
6. Global and Subskill XP, gold, streaks, recurrence, and linked Boss damage update atomically. Only completed attempts complete the Quest and damage its Boss.
7. The persisted attempt stores the exact earned rewards and optional reflection. Reflection edits never affect XP.

Completion means the intended action was genuinely attempted. Another person's response or any external outcome is deliberately absent from the reward calculation.

## Milestone flow

1. A completed or partial Quest attempt updates global and Subskill progression.
2. The pure evaluator reads Quest history, derived hierarchy levels, character streak, and existing completion records.
3. Newly satisfied definitions create one `MilestoneProgress` record each.
4. Modest global and Subskill rewards are validated and applied in the same transaction.
5. `MILESTONE_COMPLETED` is emitted alongside any resulting level-up events.
6. Later evaluation skips persisted completions, so rewards remain idempotent.

Attempt-count conditions default to completed and partial attempts. Definitions can additionally filter by Practice/Real-world kind and Domain/Skill/Subskill target. Current values remain derived rather than independently persisted.

## State and persistence

Zustand persists under `life-rpg-storage` with schema version 4. Persisted slices are character, skill progress, quests, quest attempts, milestone completion, bosses, shop items, inventory, purchase history, and unlocked themes. Transient events and hydration state are excluded.

The explicit version 1 → 2 migration:

- preserves identity, global XP/level, gold, streaks, cosmetics, quests, bosses, shop/inventory/history, and themes;
- removes `character.stats` and legacy `statRewards` fields;
- initializes social skill progress at zero;
- normalizes existing quest and Boss `skillRewards` to registered IDs only;
- never translates legacy Stat XP into social capability XP.

Manual hydration remains enabled to avoid server-side localStorage access. Page reloads preserve global and Subskill progress.

The version 2 → 3 migration preserves all Phase 2 progress, assigns existing Quests the `practice` activity kind, and initializes empty attempt history. Existing version 3 attempt history is retained.

The version 3 → 4 migration preserves all Phase 3 data and initializes `milestoneProgress`. Valid version 4 completion records are normalized by stable definition ID; unknown records are ignored safely.

## UI

- `ProgressHome` answers where growth is happening, what deterministic next step is available, and what changed recently.
- `SkillTree` renders the arbitrary configured hierarchy as connected Domain branches, selectable Skill/Subskill nodes, node states, progress bars, Milestones, relevant Quests, and recent activity.
- `ProgressEventToast` displays milestone and level-up events with reduced-motion-aware animation.
- The fixed five-axis radar and highest-Stat archetype are retired.
- `QuestLog` creates Practice or Real-world Quests against any registered Subskill, guides the start/finish/skip lifecycle, and displays attempt history and basic difficulty summaries.
- Reflections can be added or edited from history and remain local to the browser save.
- Bosses, reward shop, inventory, themes, gold, recurrence, and streaks remain with minimum compatibility changes.
- CSS grid, lightweight connector lines, and existing Framer Motion cover the experience without a graph dependency. Narrow layouts collapse to a vertical flow.

## Tests and verification

The dependency-free test setup uses TypeScript plus Node's built-in test runner. `tests/progression.test.ts` covers:

- unseen and multiple Subskill rewards;
- difficulty scaling and level derivation;
- invalid-ID atomic rejection;
- hierarchy parent/child resolution and aggregation;
- full, partial, and skipped attempts;
- bounded personal-difficulty rewards and deterministic multiplier composition;
- actual and anticipated rating validation, reflection storage, and outcome-independent completion;
- attempt history plus safe version 1, 2, and 3 migration behavior.
- deterministic milestone count/level evaluation, one-time completion and rewards;
- existing-history evaluation and version 4 migration;
- milestone and tree reference validation plus invalid-parent safety.

Current verification:

- `npm run typecheck`: passes.
- `npm test`: 27 tests pass.
- `npm run build`: passes; Turbopack retains the known non-blocking Tailwind `@theme` parser warning.
- Manual local browser verification: all 3 Domains, 8 Skills, and 31 Subskills rendered from configuration; selecting Initiation showed its detail view; a new Real-world attempt changed the node from 0 to 21 XP, completed `First Step`, advanced its next milestone to 1/5, appeared in recent activity, and survived reload; no console errors observed.
- `npm run lint`: still invokes the removed `next lint` command and remains a tooling follow-up.

## Supabase boundary

`supabase/schema.sql` still represents the inactive upstream fixed-Stat cloud design. It was not activated or rewritten in Phase 2. `docs/DATA_MODEL.md` records the normalized tables required before a future cloud phase. No client code calls Supabase.

## Deferred work and risks

- Adaptive recommendations must remain deterministic and inspectable before optional AI coaching is introduced.
- Milestone configuration is bundled and small; authoring tools and custom user definitions remain deferred.
- Catalog version upgrades and cloud conflict resolution remain undefined.
- The store still combines domain rules, date logic, persistence, and UI event creation.
- Recurrence date logic lacks boundary tests for time zones and daylight-saving transitions.
- Boss, gold, shop, and theme systems are retained but may not remain central to the product.
- The checked-in Supabase schema must not be treated as current application parity.
