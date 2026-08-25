# Roadmap

## Phase 0 — Development foundation and upstream baseline

**Foundation established.** The upstream repository has been forked and cloned, its exact commit recorded and tagged, its dependency graph installed from the committed lockfile, its architecture inspected, and project guidance documented.

Upstream verification defects remain recorded in `CURRENT_ARCHITECTURE.md`: the original source does not currently pass typecheck/build/lint and the character sheet crashes at runtime. Phase 0 does not hide or refactor those defects.

## Phase 1 — Social progression domain model

Design the Domain → Skill → Subskill → Metrics → Milestones model and its compatibility boundary with the current quest, XP, and persistence engines. Do not implement this hierarchy until the design and migration strategy are reviewed.

## Phase 2 — Social quest and reflection system

Model effort-based quest completion, personal difficulty, attempts, reflections, skips, and modifications without penalizing outcomes outside the user's control.

## Phase 3 — Hierarchical skill tree

Implement navigable skill-tree progression using the approved domain model.

## Phase 4 — Adaptive AI coaching

Add optional, separable recommendation and coaching capabilities. AI must not control progression or become a dependency of the core engine.

## Phase 5 — Speaking Coach

Add speaking practice as a bounded module, including any later transcription or analysis capabilities, with explicit privacy controls.

## Phase 6 — Cloud persistence and authentication

Design and implement opt-in cloud persistence and authentication after the local-first model is stable.

## Phase 7 — External integrations

Evaluate and add narrowly scoped integrations only when their value and privacy boundaries are clear.
