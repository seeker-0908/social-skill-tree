# Architecture Decisions

## ADR-001 — Generic hierarchy replaces fixed RPG Stats

**Decision:** Active progression uses configurable Domains, Skills, and Subskills instead of `STR`, `INT`, `DEX`, `CHA`, and `WIL`.

**Reason:** Renaming fixed attributes would preserve the wrong shape and prevent future non-social Domains.

## ADR-002 — Stable IDs are independent from labels

**Decision:** Definitions and rewards reference stable namespaced IDs. Labels are display metadata only.

**Reason:** Copy and taxonomy presentation can evolve without breaking persisted progress.

## ADR-003 — Definitions and progress are separate

**Decision:** Static hierarchy definitions live in centralized configuration; mutable player progress is a persisted map keyed by Subskill ID.

**Reason:** Catalog changes should not require rewriting every progress record.

## ADR-004 — Parent progression is derived

**Decision:** Quests award only Subskills. Skill and Domain XP are unweighted sums of descendants, and levels use the existing XP curve.

**Reason:** One reward source prevents double counting and keeps calculation deterministic.

## ADR-005 — Persistence migrates without semantic invention

**Decision:** Version 1 saves preserve unrelated character and game state but initialize social progress at zero. Legacy Stat XP is not mapped.

**Reason:** Fixed RPG attributes do not provide evidence of a specific practiced social capability.

## ADR-006 — Radar and archetypes are retired

**Decision:** The five-axis radar and highest-Stat archetype are replaced with neutral grouped progression information.

**Reason:** Arbitrary hierarchical capabilities do not fit a five-axis chart, and archetypes are not central to agency-based progression.

## ADR-007 — Progress uses snapshots in Phase 2

**Decision:** Persist cumulative Subskill XP records rather than an event-sourced ledger. Levels are derived.

**Reason:** This is the smallest model needed for deterministic progression. Attempt and reflection history belongs to the next phase.

## ADR-008 — Every Quest start creates a separate attempt

**Decision:** A reusable Quest owns multiple `QuestAttempt` history records. An attempt follows `started → completed | partial | skipped` and snapshots its ratings and rewards.

**Reason:** Repeated practice must retain an honest history without overloading or mutating the authored Quest.

## ADR-009 — Effort, not external response, determines completion

**Decision:** Completed means the intended action was genuinely attempted. The system does not ask whether another person responded favorably.

**Reason:** Social outcomes are only partly controllable; tying rewards to them would undermine agency and reinforce avoidance.

## ADR-010 — Personal difficulty is bounded and deterministic

**Decision:** A required 1–10 personal rating provides a bounded bonus to global and Subskill XP: 0% for 1–3, 10% for 4–5, 20% for 6–7, 30% for 8–9, and 20% for 10. Authored difficulty is applied first. Completed attempts earn 100%, partial attempts 50%, and skips zero.

**Reason:** Personal challenge should matter without making extreme ratings optimal or allowing self-ratings to dominate authored progression.

## ADR-011 — Reflection is private and progression-neutral

**Decision:** Reflections are optional, local-first, and editable. Their content never changes XP or completion status.

**Reason:** Reflection should support learning without coercing disclosure or incentivizing performative answers.

## ADR-012 — Skipping has no penalty

**Decision:** A skipped attempt remains in history but changes no XP, gold, streak, recurrence, or Boss state.

**Reason:** Recording a changed decision is useful; punishing it would encourage false completion records.

## ADR-013 — Milestone definitions and completion are separate

**Decision:** Stable `MilestoneDefinition` configuration is separate from player-owned `MilestoneProgress`. Incomplete values are derived; only one-time completion is persisted.

**Reason:** Definitions can evolve without duplicating progress counters, while a persisted completion record provides a clear idempotency boundary for rewards.

## ADR-014 — Milestones use controllable, deterministic evidence

**Decision:** Phase 4 conditions are limited to understandable attempt counts, derived hierarchy levels, and streaks. Attempt filters may reference activity kind or configured hierarchy nodes.

**Reason:** These inputs are local, testable, and based on action or capability evidence. Social approval and human-worth proxies remain outside the model.

## ADR-015 — The tree does not lock capabilities

**Decision:** Node states describe progress, relevant Quests, nearby/completed Milestones, and recent level-ups. There is no locked state without a real prerequisite model.

**Reason:** Arbitrary gates would prevent practice and conflict with the product's agency principle.

## ADR-016 — The hierarchy uses lightweight native layout

**Decision:** The Skill Tree uses catalog-driven React, CSS grid, and CSS connectors with the existing animation library. No graph visualization dependency is added.

**Reason:** The hierarchy has a known three-level shape and needs responsive exploration, not graph editing or force-directed layout machinery.
