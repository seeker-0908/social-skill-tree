# Current Architecture

## Baseline

- Upstream: `gxxnja/life-rpg`
- Baseline commit: `3e80fd5a4544e397cc843d80cce5ff018b0633a9`
- Permanent tag: `life-rpg-baseline`
- Stack: Next.js 16 App Router, React 19, TypeScript, Zustand, Tailwind CSS, Framer Motion, Recharts, Lucide, and canvas-confetti
- Current runtime: local-first; Supabase is represented by a schema but is not connected to the client

## Important files

- `src/types/game.ts` is the framework-independent domain source of truth. It defines characters, five stats, quests, bosses, rewards, inventory, themes, and game events.
- `src/lib/game-config.ts` contains pure game rules and configuration: the XP curve, difficulty multipliers, stat metadata, archetype selection, themes, and streak milestones.
- `src/store/useGameStore.ts` owns all mutable game state and actions in one Zustand store. It also seeds demo state, emits transient events, refreshes recurring state, and persists the save locally.
- `src/components/game/CharacterSheet.tsx` renders overall level, five-stat progress, radar data, cosmetics, streak, and character events.
- `src/components/game/QuestLog.tsx` creates, filters, completes, and deletes quests.
- `src/components/game/BossBattle.tsx` creates bosses and renders quest-driven boss damage and defeat feedback.
- `src/components/game/RewardShop.tsx` handles purchases, inventory, redemption, and cosmetics.
- `src/app/page.tsx` is a client-side tab shell that gates rendering on store hydration and mounts one game area at a time.
- `supabase/schema.sql` mirrors much of the client domain in PostgreSQL, including enums, tables, XP triggers, RLS policies, auth provisioning, and demo data. It is not currently called by the application.
- `package.json` defines `dev`, `build`, `lint`, and `typecheck`; the committed `package-lock.json` is the reproducible dependency source.

## Domain model

The app centers on one `Character` with cumulative character XP, cached level, gold, a record containing exactly five `StatProgress` entries, cosmetics, and activity streaks. The fixed `StatKey` union is `STR | INT | DEX | CHA | WIL`. Quests can be daily, main, or side; have a difficulty, recurrence, status, base XP/gold, a partial five-stat reward map, and optional boss damage. Bosses, shop items, inventory entries, purchases, themes, and transient game events share the same store.

IDs are client-generated UUIDs and timestamps are ISO strings, which makes the state serializable and suitable for later server synchronization. Domain types themselves have no React, Zustand, or Supabase dependency.

## State-management flow

`useGameStore` combines all state and actions. Components select data/actions directly from the store. The Zustand `persist` middleware writes character, quests, bosses, shop items, inventory, purchase history, and unlocked themes to browser `localStorage` under `life-rpg-storage`. Events and hydration state are intentionally not persisted.

Hydration is manual (`skipHydration: true`) to avoid server access to `localStorage`. `useStoreHydration()` triggers rehydration on mount; the rehydration callback marks the store ready and calls `refreshOnLoad()` to reset recurring quests, detect lost character streaks, and fail overdue bosses.

## Quest completion data flow

1. `QuestLog` calls `completeQuest(questId)`.
2. The store rejects missing or non-active quests.
3. Base quest XP, gold, and stat rewards are multiplied by the selected difficulty.
4. Character XP and cached level are updated; level-up events are emitted.
5. Each rewarded stat receives cumulative XP and a recomputed cached level; stat-level events are emitted.
6. The daily character streak is continued or restarted and milestone events may be emitted.
7. A linked active boss receives damage and may be marked defeated.
8. The quest is marked completed. Recurring quests increment their own streak; one-shot and recurring records are later treated differently by refresh logic.
9. A quest-completed event is appended and the entire transaction is committed to Zustand, after which persistence writes it to `localStorage`.

There is no reflection, attempt record, personal difficulty assessment, skip action, or separation between attempted and outcome-based completion yet.

## XP and difficulty systems

Character and stat XP are lifetime cumulative totals. Level cost follows `round(100 * level^1.5)`; `calculateLevel` walks that curve and returns the current level and progress. Difficulty multipliers are:

| Difficulty | XP/stat multiplier | Gold multiplier |
| --- | ---: | ---: |
| Trivial | 0.5 | 0.5 |
| Easy | 1.0 | 1.0 |
| Medium | 1.5 | 1.5 |
| Hard | 2.25 | 2.0 |
| Epic | 3.5 | 3.0 |

The same XP curve is duplicated in SQL functions so client and future database levels remain aligned. Any change must keep those implementations consistent or replace the duplication with an explicit shared/versioned contract.

## Five-stat assumptions and migration implications

The five flat stats are structural, not cosmetic. They are encoded in:

- The `StatKey` union, `STAT_KEYS`, `StatBlock`, `StatRewardMap`, archetypes, and character type
- Rule/config records that require exactly one definition per key
- Store initialization, reward iteration, seed quests, selectors, and completion logic
- Character sheet cards, radar-chart axes, quest/boss forms, badges, colors, and icon lookup
- Supabase's `stat_key` enum, `character_stats` composite key, JSONB reward objects, seeding trigger, and demo rows
- Persisted local saves under storage version 1

Renaming STR/INT/DEX/CHA/WIL to social labels would preserve the wrong flat model and silently retain assumptions in UI, persistence, rewards, SQL, and existing saves. The intended Domain → Skill → Subskill → Metrics → Milestones hierarchy should be modeled deliberately and introduced additively. A later design should define stable IDs, hierarchy ownership, versioned definitions, progress aggregation, quest-to-subskill attribution, milestone evaluation, local-save migration, and an eventual relational schema. The existing five-stat data can remain as a legacy adapter during transition rather than being destructively renamed.

## Reusable parts

- Framework-independent UUID/ISO-string domain conventions
- Pure XP and difficulty functions, if detached from fixed stat keys
- Quest lifecycle, recurrence concepts, and transactional completion pattern
- Event emission as a boundary for UI feedback
- Local-first Zustand persistence and explicit hydration
- Boss/long-term-goal linkage where it fits the product
- Inventory/reward mechanics if retained as optional motivation rather than human evaluation
- Clear client/database parity comments and RLS ownership pattern for a much later cloud phase

## Areas that will need redesign

- Fixed five-stat types, reward records, iteration, visualization, and SQL enums
- Quest success semantics, which currently have one binary `completeQuest` action and no attempt/reflection model
- Difficulty, which is authored as a universal quest tier rather than a personal, contextual rating
- Progress aggregation from subskills through skills and domains
- Streak rules so skips/modifications never remove earned XP or become punitive
- Persistence versioning and migrations; the current store declares version 1 but no migration function
- Separation of seeded demo/catalog data from mutable user state
- Event retention/consumption behavior across multiple components
- Future cloud synchronization boundaries and conflict resolution

## Technical risks

- A hierarchical model touches nearly every current layer; a direct replacement would create a high-risk, non-reviewable migration.
- Client and SQL currently duplicate core invariants and could drift.
- Store actions combine domain rules, date logic, persistence concerns, event generation, and UI-oriented messages, making isolated testing difficult.
- There are no automated tests for XP, recurrence, streak, or quest completion behavior.
- Local-date recurrence logic is sensitive to time zones, daylight-saving changes, and malformed persisted timestamps.
- The entire save is a single localStorage document with no migration or recovery path.
- The Supabase schema is extensive but unused, which creates the appearance of integration without a tested sync contract.
- The remaining lint-command migration and non-blocking Tailwind `@theme` build warning should be handled as isolated tooling maintenance rather than mixed into feature work.

## Baseline verification findings

Using Node.js 24.19.0 and npm 11.17.0 with the committed lockfile:

- `npm ci`: succeeds; npm reports existing ESLint peer warnings, five high-severity audit findings, and three unapproved dependency install scripts.
- `npm run typecheck`: fails. Resolved Lucide icons are React elements but several components treat them as constructible component types; two `QuestLog` select callbacks also accept a broader `string` than their state setters.
- `npm run build`: JavaScript compilation succeeds, then the build fails on the same TypeScript icon error.
- `npm run lint`: fails because `next lint` is no longer a supported Next.js 16 command and is interpreted as a project-directory argument.
- `npm run dev`: starts successfully and `/` returns HTTP 200 with the expected title, but the character sheet crashes at runtime because an icon element is rendered as a component. Zustand also warns that the `useLevelProgress` selector returns a fresh object snapshot and can loop.

These are recorded upstream defects. No application source was changed during foundation work.

## Post-baseline stabilization

The security-hardening and runtime-stability branches subsequently resolved the blocking baseline findings without changing the product domain model:

- `npm ci` succeeds with an explicit dependency install-script policy, and `npm audit` reports zero known vulnerabilities.
- `npm run typecheck` succeeds after stabilizing the level-progress selector, returning icon component types from the shared resolver, and preserving the Quest Log control value types.
- `npm run build` succeeds with Next.js 16.3.3. Turbopack still reports a non-blocking parser warning for Tailwind's `@theme` rule.
- `npm run dev` serves `/` successfully; the character-sheet render loop and invalid icon-component crash are resolved.
- `npm run lint` remains a tooling follow-up because the script still invokes the removed `next lint` command.
