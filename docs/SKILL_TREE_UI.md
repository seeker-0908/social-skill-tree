# Skill Tree Experience

## Purpose

Phase 4 turns the existing Domain → Skill → Subskill model into an explorable progression map. It should feel like developing a character while continuing to reward practice, effort, and agency rather than personality or social approval.

The tree is a view over configuration and persisted progress. It does not introduce prerequisites, locked capabilities, or a new source of XP truth.

## Information hierarchy

```text
Life / Player
└── Domain
    └── Skill
        └── Subskill
            └── related Milestones and activity history
```

The Home screen summarizes Life progress, current growth, deterministic next steps, and recent changes. The Skill Tree screen is the primary exploration surface. Selecting a Skill or Subskill opens a detail view with description, level, lifetime XP, progress to the next level, relevant Quests, recent attempts, and Milestones.

## Navigation model

- The primary navigation contains Home, Skill Tree, Quests, Bosses, and Shop.
- Domains are rendered from the catalog in configured order; no component assumes a fixed count.
- A Domain branch contains its configured Skills and Subskills.
- Skill and Subskill nodes are buttons, reachable and operable with a keyboard.
- Selecting a node updates an adjacent detail panel on wide screens and a following detail section on narrow screens.
- Breadcrumb text in the detail view preserves context without introducing a separate routing system.

## Node states

States describe evidence already in the system and are identified with text or symbols as well as color:

- **Inactive:** no XP and no relevant attempt.
- **Active:** an active Quest targets the node or one of its descendants.
- **In progress:** the node has lifetime XP.
- **Milestone nearby:** an incomplete related Milestone is at least 75% complete.
- **Milestone completed:** at least one related Milestone is complete.
- **Recently leveled:** a recent `SKILL_LEVEL_UP` event targets the Subskill.

States may overlap. There is intentionally no locked state because Phase 4 adds no prerequisite system.

## Progress visualization

- Every node shows a derived level and progress bar.
- Skill and Domain XP remain sums of descendant Subskill XP.
- Bars include readable XP and level text; color is supplementary.
- Branch connectors are lightweight CSS lines and layout, not a graph editor or graph dependency.
- Detail history shows recent XP-bearing attempts. Simple proportional activity bars may communicate frequency or before/after difficulty without creating a universal score.

## Milestones

`MilestoneDefinition` is bundled configuration with a stable ID, scope, deterministic condition, modest rewards, and optional badge label. `MilestoneProgress` is player-owned persisted completion state.

Initial deterministic conditions cover:

- attempt counts, optionally filtered by activity kind, status, and Subskill;
- derived Skill or Subskill level;
- character activity streak.

Attempt counts include completed and partial attempts when the definition measures trying. Skips do not count unless a future definition explicitly says otherwise. Conditions measure controllable actions or capability evidence, never popularity, approval, or other people's responses.

Current values are derived from Quest history, skill XP, and character state. Completion records are written once. Rewards are applied in the same transaction and never applied again after reload or reevaluation.

## Responsive behavior

### Desktop

- The tree and sticky detail panel use a two-column layout.
- Each Domain is a distinct branch with horizontally scannable Skill cards and nested Subskill nodes.
- The page width expands beyond the former narrow character sheet while retaining readable line lengths.

### Mobile and narrow screens

- Branches become a single vertical flow.
- Connectors remain decorative and never carry meaning alone.
- The detail panel follows the tree and does not rely on hover.
- Controls retain at least a comfortable touch target and avoid horizontal page overflow.

## Accessibility

- Native buttons provide keyboard activation and focus semantics.
- `aria-pressed` identifies the selected node.
- Progress bars expose labels and numeric values.
- State labels and icons accompany colors.
- Headings preserve the Domain → Skill → Subskill hierarchy.
- Focus indicators use the existing visible gold outline.
- Reduced-motion preferences disable nonessential transitions and progress animation.

## Animation principles

Animation is reserved for progress changes, level-up emphasis, milestone completion, and initial node activation. Motion is short, does not block input, and is disabled or reduced under `prefers-reduced-motion`. Hover movement and continuous ambient animation are avoided.

## Boundaries

Phase 4 does not add AI coaching, speech features, transcription, authentication, Supabase, external integrations, clinical interpretation, or a universal Social Score. Recharts remains unnecessary for this tree; CSS and small derived lists are sufficient for the available history.
