# Roadmap

## Phase 1 — Development foundation and upstream baseline

**Foundation established.** The upstream repository has been forked and cloned, its exact commit recorded and tagged, its dependency graph installed from the committed lockfile, its architecture inspected, and project guidance documented.

The original upstream verification defects and their later stabilization status are recorded in `CURRENT_ARCHITECTURE.md`. Security hardening removed the known audit findings and login-capable demo credentials; runtime stabilization restored typecheck, production builds, and the character sheet. The obsolete lint command and a non-blocking Tailwind parser warning remain isolated tooling follow-ups.

## Phase 2 — Social progression domain model

**Complete.** The application now uses stable, configurable Domain → Skill → Subskill definitions, lifetime Subskill XP, derived parent progression, generic quest rewards, versioned local persistence, automated tests, and a functional grouped progress UI. The model is documented in `SKILL_MODEL.md`, with persistence and architecture decisions in `DATA_MODEL.md` and `DECISIONS.md`.

## Phase 3 — Social quest and reflection system

**Complete.** Practice and Real-world Quests now create separate attempt history, capture anticipated and actual personal difficulty, support completed/partial/skipped outcomes, award bounded deterministic rewards for genuine effort, and store optional editable reflections without penalizing outcomes outside the user's control.

## Phase 4 — Skill Tree experience and Milestones

**Complete.** The configured hierarchy is now visually explorable through connected Domain, Skill, and Subskill nodes with progress states and detailed activity context. Stable deterministic Milestones evaluate controllable actions and derived levels, award modest idempotent rewards, persist through schema version 4, and surface on Home and Skill Tree screens.

## Phase 5 — Adaptive AI coaching

Build an optional Adaptive AI Coach on top of deterministic progression and history. AI may explain or suggest, but must not control XP, Milestone completion, or access private data without explicit boundaries and consent.

## Phase 6 — Speaking Coach

Add speaking practice as a bounded module, including any later transcription or analysis capabilities, with explicit privacy controls.

## Phase 7 — Cloud persistence and authentication

Design and implement opt-in cloud persistence and authentication after the local-first model is stable.

## Phase 8 — External integrations

Evaluate and add narrowly scoped integrations only when their value and privacy boundaries are clear.
