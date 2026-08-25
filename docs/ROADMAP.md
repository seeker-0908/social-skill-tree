# Roadmap

## Phase 0 — Development foundation and upstream baseline

**Foundation established.** The upstream repository has been forked and cloned, its exact commit recorded and tagged, its dependency graph installed from the committed lockfile, its architecture inspected, and project guidance documented.

The original upstream verification defects and their later stabilization status are recorded in `CURRENT_ARCHITECTURE.md`. Security hardening removed the known audit findings and login-capable demo credentials; runtime stabilization restored typecheck, production builds, and the character sheet. The obsolete lint command and a non-blocking Tailwind parser warning remain isolated tooling follow-ups.

## Phase 1 — Social progression domain model

**Design proposed; awaiting review.** The Domain → Skill → Subskill → Metrics → Milestones contract, compatibility boundary, and additive save-migration strategy are documented in `SOCIAL_PROGRESSION_DOMAIN_MODEL.md`. Do not implement the hierarchy until its open decisions are reviewed.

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
