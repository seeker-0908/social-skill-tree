# Social Progression Domain Model

## Status

**Superseded design proposal.** The implemented Phase 2 decisions are recorded in `SKILL_MODEL.md` and `DECISIONS.md`; those documents govern where this earlier additive proposal differs.

This document defines the first domain boundary for Social Skill Tree. It does not authorize replacing the current five-stat system or changing quest-completion behavior. Implementation should begin only after the hierarchy, progress rules, and migration decisions below are approved.

## Design goals

- Measure capabilities a person chooses to practice, not personality, popularity, or social outcomes controlled by other people.
- Keep progress local-first, deterministic, explainable, and usable without AI or cloud services.
- Represent a navigable Domain → Skill → Subskill hierarchy with stable identities and versioned catalog definitions.
- Award progress at the smallest meaningful unit, then derive higher-level summaries without duplicating totals.
- Preserve historical evidence and earned milestones when catalog labels or structure change.
- Introduce the model additively beside the current quest, XP, and persistence engines.

## Non-goals for Phase 1

- Quest attempts, reflections, skips, and modifications; those belong to Phase 2.
- Skill-tree screens and navigation; those belong to Phase 3.
- AI recommendations, speaking analysis, authentication, cloud sync, or Supabase migrations.
- Diagnosing anxiety, judging personality, or comparing one person with another.
- Defining a complete production curriculum. Phase 1 establishes the contract and can use a small reviewed seed catalog later.

## Vocabulary and ownership

| Concept | Purpose | Static or mutable | Identity owner |
| --- | --- | --- | --- |
| Domain | Broad capability area, such as Conversation or Self-Advocacy | Versioned catalog definition | Product catalog |
| Skill | Coherent capability within one domain | Versioned catalog definition | Product catalog |
| Subskill | Smallest directly practiced and rewarded capability | Versioned catalog definition | Product catalog |
| Metric | Named evidence dimension used to describe progress | Versioned catalog definition | Product catalog |
| Progress entry | Immutable record that XP/evidence was earned for a subskill | User state | Local profile |
| Milestone | Rule describing a meaningful achievement | Versioned catalog definition | Product catalog |
| Milestone award | Immutable record that a user earned a milestone | User state | Local profile |

Definitions and user progress are deliberately separate. Catalog edits must never rewrite a person's history.

## Identity and versioning

All entities use UUID strings and ISO-8601 timestamps, matching the existing domain conventions.

Catalog entities also have a stable, human-readable `key`, for example `conversation.active-listening`. The UUID is the relational identity; the key supports fixtures, migrations, and diagnostics. Neither changes when a label changes.

Each catalog release has a monotonically increasing integer `catalogVersion`. Definitions carry the version in which they were introduced and may be retired without deletion. Moving a skill or subskill is a new catalog decision; persisted progress continues to reference the stable entity ID.

## Proposed framework-independent types

The following shapes describe the contract. They are illustrative until this proposal is approved and should later live in a dedicated domain module rather than enlarging `src/types/game.ts`.

```ts
type CatalogStatus = 'active' | 'retired';

interface SocialDomainDefinition {
  id: UUID;
  key: string;
  name: string;
  description: string;
  sortOrder: number;
  status: CatalogStatus;
  introducedInVersion: number;
}

interface SocialSkillDefinition {
  id: UUID;
  domainId: UUID;
  key: string;
  name: string;
  description: string;
  sortOrder: number;
  status: CatalogStatus;
  introducedInVersion: number;
}

interface SocialSubskillDefinition {
  id: UUID;
  skillId: UUID;
  key: string;
  name: string;
  description: string;
  sortOrder: number;
  status: CatalogStatus;
  introducedInVersion: number;
}

type MetricKind = 'count' | 'duration_seconds' | 'rating' | 'boolean';

interface MetricDefinition {
  id: UUID;
  subskillId: UUID;
  key: string;
  name: string;
  description: string;
  kind: MetricKind;
  unit: string | null;
  minimum: number | null;
  maximum: number | null;
  status: CatalogStatus;
  introducedInVersion: number;
}

type ProgressSourceType = 'quest_completion' | 'migration' | 'manual_adjustment';

interface SubskillProgressEntry {
  id: UUID;
  subskillId: UUID;
  sourceType: ProgressSourceType;
  sourceId: UUID;
  xpDelta: number;
  evidence: MetricObservation[];
  earnedAt: ISODateString;
  catalogVersion: number;
}

interface MetricObservation {
  metricId: UUID;
  value: number | boolean;
}

type MilestoneScope = 'subskill' | 'skill' | 'domain';

interface MilestoneDefinition {
  id: UUID;
  key: string;
  scope: MilestoneScope;
  scopeId: UUID;
  name: string;
  description: string;
  rule: MilestoneRule;
  status: CatalogStatus;
  introducedInVersion: number;
}

type MilestoneRule =
  | { kind: 'xp_threshold'; minimumXp: number }
  | { kind: 'practice_count'; minimumCount: number }
  | {
      kind: 'metric_threshold';
      metricId: UUID;
      aggregation: 'sum' | 'maximum' | 'observation_count';
      operator: 'gte';
      value: number;
    };

interface MilestoneAward {
  id: UUID;
  milestoneId: UUID;
  progressEntryId: UUID;
  awardedAt: ISODateString;
  catalogVersion: number;
}

interface QuestSubskillReward {
  subskillId: UUID;
  baseXp: number;
}
```

Phase 2 may extend `ProgressSourceType` and evidence capture for attempts and reflections. It should not need to change the hierarchy identities or rewrite existing progress entries.

## Core invariants

1. A domain owns skills; a skill belongs to exactly one domain; a subskill belongs to exactly one skill.
2. XP is awarded directly only to subskills. Skill and domain XP are sums derived from descendant subskill entries.
3. Progress entries are append-only. Corrections use an explicit compensating entry rather than editing history.
4. `xpDelta` is a finite integer. Normal rewards are positive; only a controlled migration or manual-adjustment path may write a negative correction.
5. A source can award a given subskill at most once. The unique key is `(sourceType, sourceId, subskillId)`.
6. Metric observations are evidence, not reward multipliers by default. A person's rating or another person's reaction must not silently increase or reduce earned XP.
7. A metric observation must reference a metric owned by the same subskill and satisfy its kind and bounds.
8. Milestone rules are deterministic and evaluated from the progress ledger. Each milestone can be awarded once per local profile.
9. Retiring or relabeling catalog definitions never deletes progress entries or milestone awards.
10. Derived levels are presentation values computed from cumulative XP. They are not persisted as an independent source of truth in the new model.
11. Skips, modifications, missed schedules, and unsuccessful external outcomes never subtract earned XP.
12. Catalog definitions contain no private user observations. User evidence remains in the local profile boundary.

## Progress calculation

For a subskill:

```text
subskillXp = sum(progressEntry.xpDelta where subskillId matches)
```

For a skill or domain:

```text
skillXp  = sum(subskillXp for direct subskills)
domainXp = sum(skillXp for direct skills)
```

The existing XP curve can initially translate these totals into display levels, but the curve must be a versioned rule shared by all hierarchy levels. Aggregates should be calculated by pure selectors and may be cached only as disposable indexes, never as authoritative persisted totals.

Progress summaries should expose both XP and breadth. A large total from one repeatedly practiced subskill must not imply that every sibling capability has been practiced. The UI can therefore show descendant coverage separately from aggregate level.

## Metrics and evidence

Metrics describe observable practice and support reflection; they do not define a person's worth or personality. Suitable examples include:

- number of practice attempts;
- speaking or listening duration;
- whether a planned step was attempted;
- a private self-rating within an explicit bounded scale.

Avoid default metrics such as whether another person liked the interaction, whether a request was accepted, audience size, or generalized confidence scores inferred without the user's participation.

Metric definitions are attached to subskills because meaning and bounds depend on the practiced capability. Raw observations remain on immutable progress entries so later summaries are reproducible.

## Milestone evaluation

Milestones recognize accumulated practice, not competitive rank. The first implementation should support only deterministic rules that can be evaluated locally:

- cumulative XP threshold;
- practice-entry count;
- cumulative or maximum numeric metric threshold.

Evaluation happens in the same transaction that appends a progress entry. Newly satisfied definitions create `MilestoneAward` records and domain events. Re-evaluation is idempotent because milestone ID is unique in awards. Changing a rule applies prospectively through a new milestone definition or catalog version; it must not silently revoke an award.

## Compatibility with the current quest engine

The hierarchy enters through an additive field on quests:

```ts
interface Quest {
  // Existing fields remain during transition.
  statRewards: StatRewardMap;
  // Added in the first implementation slice.
  subskillRewards: QuestSubskillReward[];
}
```

During the compatibility period, `completeQuest` performs its existing character/stat reward transaction and additionally appends one progress entry per `subskillRewards` item. Existing quests with an absent or empty list continue to behave exactly as they do today.

The new transaction boundary should be extracted into a pure domain operation before UI work:

```text
quest + completion context + current progress
  -> legacy reward changes
  -> subskill progress entries
  -> milestone awards
  -> domain events
```

The UI must not calculate or write hierarchy totals. It supplies the quest action and renders selectors over the resulting state.

## Legacy five-stat boundary

`STR`, `INT`, `DEX`, `CHA`, and `WIL` remain a legacy motivational system during transition. They are not renamed into social domains or treated as hierarchy ancestors.

- Existing `statRewards` continue to drive the current character sheet and saved progress.
- New `subskillRewards` drive social progression independently.
- There is no automatic conversion from a stat key to a domain or subskill; that mapping would invent meaning the original data does not contain.
- Seed quests may receive explicit reviewed subskill mappings in a later implementation change.
- Removing legacy stats is a separate decision after the skill tree is functional and migration behavior has been observed.

## Local persistence strategy

The current Zustand payload is version 1 under `life-rpg-storage` and has no migration function. The first implementation should introduce a version 2 migration before persisting new hierarchy state.

Proposed additional persisted slices:

```ts
interface SocialProgressState {
  catalogVersion: number;
  progressEntries: SubskillProgressEntry[];
  milestoneAwards: MilestoneAward[];
}
```

Version 1 → 2 migration:

1. Preserve every existing persisted field byte-for-byte in meaning.
2. Add the current bundled `catalogVersion`.
3. Initialize `progressEntries` and `milestoneAwards` as empty arrays.
4. Normalize every existing quest to `subskillRewards: []` if the field is absent.
5. Do not synthesize social XP from legacy stat XP or past completions.
6. Validate the migrated shape; on failure, retain a recoverable copy and fall back explicitly rather than silently discarding the save.

Historical backfill is intentionally excluded because past stat rewards do not prove which social subskill was practiced. Users keep all legacy XP, gold, items, and streak records.

## Future relational boundary

Phase 1 does not modify `supabase/schema.sql`. A later cloud design should use normalized tables rather than extending the existing `stat_key` enum:

- catalog versions, domains, skills, subskills, and metrics;
- user-owned progress entries and metric observations;
- milestone definitions and user-owned milestone awards;
- quest-to-subskill reward rows.

User-owned tables should continue the existing denormalized `user_id` RLS pattern. Catalog definitions are read-only product data. Sync and conflict rules must be designed before enabling the client connection.

## Recommended implementation sequence after approval

1. Add framework-independent hierarchy types, runtime validators, and a small versioned seed catalog.
2. Add pure aggregation and milestone-evaluation functions with unit tests.
3. Add Zustand version 2 migration and the new persisted progress slices.
4. Add `subskillRewards` to quests and make completion append idempotent progress entries.
5. Map only reviewed seed quests; leave user-created quest attribution for the Phase 2 interaction design.
6. Expose selectors for hierarchy summaries while retaining the existing character sheet.
7. Implement Phase 3 navigation only after the data behavior is verified.

Each step should be separately reviewable and preserve a working local save.

## Decisions required before implementation

1. **Catalog scope:** approve a small initial social-skill catalog or keep Phase 1 limited to infrastructure and fixtures.
2. **XP curve:** reuse the existing curve for subskills, skills, and domains initially, or define a new versioned curve before implementation.
3. **Quest attribution:** allow multiple rewarded subskills per quest as proposed, and decide whether XP is authored per subskill or divided from one quest total.
4. **Evidence privacy:** confirm that metric observations remain local-only until the later cloud phase and are never required for earning base practice XP.
5. **Legacy display:** keep the five-stat character sheet visible during the additive transition or hide it once the Phase 3 tree is available.

## Acceptance criteria for this design phase

- The hierarchy has stable identities, ownership, lifecycle, and catalog-version rules.
- Progress aggregation has one source of truth and does not duplicate mutable totals.
- Quest compatibility does not break existing quests or saves.
- The version 1 → 2 migration preserves all current user state and does not invent historical social progress.
- Milestones are deterministic, local, idempotent, and non-revoking.
- The model supports later attempts and reflections without depending on AI, cloud services, or UI code.
- The five decisions above are reviewed before implementation begins.
