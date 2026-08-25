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
