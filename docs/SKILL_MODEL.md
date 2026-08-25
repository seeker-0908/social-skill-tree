# Hierarchical Skill Progression Model

## Status

Approved implementation design for Phase 2. This supersedes the additive transition proposed in `SOCIAL_PROGRESSION_DOMAIN_MODEL.md` where the two documents differ.

## Model

The progression hierarchy has a fixed conceptual depth:

```text
Domain → Skill → Subskill → Player progress
```

- A **Domain** is a broad configurable area of development.
- A **Skill** is a capability within exactly one Domain.
- A **Subskill** is the smallest practice and reward target within exactly one Skill.
- **Progress** is player-owned lifetime XP keyed by a stable Subskill ID.

Definitions are bundled configuration. Player progress is separate persisted state. Labels, descriptions, icons, and ordering can therefore change without rewriting progress.

## Stable identifiers

Built-in definitions use stable namespaced string IDs such as `communication`, `communication.speaking`, and `communication.speaking.clarity`. Application logic compares IDs, never labels. IDs are not changed when display copy changes.

This release uses explicit Domain, Skill, and Subskill types rather than a recursive graph. The product currently needs only three levels; separate types make invalid parent relationships harder to represent and avoid speculative graph machinery.

## Progress and rewards

Only Subskills receive XP directly. A quest can contain multiple rewards with different base values:

```ts
interface SkillReward {
  subskillId: SubskillId;
  xp: number;
}
```

Difficulty applies the existing XP multiplier to each reward. Global character XP remains independent and uses the same existing multiplier.

Player progress stores only lifetime cumulative XP:

```ts
type SkillProgressMap = Record<SubskillId, { subskillId: SubskillId; xp: number }>;
```

Level and XP toward the next level are derived with the existing XP curve. They are not persisted as an independent source of truth.

Skill XP is the sum of its Subskills. Domain XP is the sum of its Skills. Parents never receive direct rewards, so aggregation cannot double-count XP. Missing progress records mean zero XP and are initialized safely when first rewarded.

## Initial taxonomy

The built-in catalog is centralized in `src/lib/skill-config.ts`. It contains:

- **Communication**
  - Speaking: Clarity, Flow, Organization, Conciseness, Speaking Despite Discomfort
  - Conversation: Initiation, Follow-up Questions, Listening, Maintaining Conversation, Closing Conversation
  - Assertiveness: Expressing Preferences, Asking for Help, Saying No, Setting Boundaries
- **Social Navigation**
  - Group Participation: Joining Conversations, Contributing, Handling Pauses, Leaving Gracefully
  - Connection: Meeting New People, Following Up, Invitations, Maintaining Relationships
- **Agency**
  - Initiative: Starting Interactions, Making Plans, Asking
  - Independence: Going Somewhere Alone, Trying New Activities, Making Decisions
  - Resilience: Handling Awkwardness, Handling Rejection, Recovery

The taxonomy is seed configuration, not schema. Future catalogs can add Fitness, Career, Learning, Mindfulness, Creativity, or other Domains without adding TypeScript fields.

`Speaking Despite Discomfort` replaces the ambiguous label `Confidence`; it describes an actionable capability rather than assigning a personal confidence score.

## Quest completion transaction

Quest completion remains the primary award path:

1. Validate that the quest is active.
2. Scale global XP, gold, and each Subskill reward with the existing difficulty configuration.
3. Reject unregistered Subskill IDs safely without partially corrupting progress.
4. Add global XP and derive the character level.
5. Add each scaled reward to the keyed Subskill progress map.
6. Emit level-up events for affected Subskills.
7. Preserve recurrence, streak, boss, gold, and completion behavior.
8. Persist the transaction through Zustand.

## Legacy boundary and migration

The Phase 2 runtime no longer uses `STR`, `INT`, `DEX`, `CHA`, or `WIL`. Quest and Boss fixed-stat rewards are replaced with generic Subskill rewards or removed when they are not meaningful.

Zustand persistence advances from version 1 to version 2 with an explicit migration:

- preserve character identity, global XP/level, gold, cosmetics, streaks, quests, bosses, shop data, inventory, purchases, and themes;
- remove the legacy `character.stats` value;
- replace legacy quest reward maps with reviewed seed mappings when the quest ID is known, otherwise initialize `skillRewards` to an empty array;
- remove legacy Boss stat rewards rather than infer a social mapping;
- initialize `skillProgress` as an empty map;
- validate defensive defaults so malformed or partial old data does not crash hydration.

Old Stat XP is never translated into social progress. The migration preserves unrelated earned state while making the semantic break explicit.

## UI boundary

The character sheet keeps global character progression and replaces the five-stat cards, radar chart, and derived archetype with a simple Domain/Skill/Subskill progress summary. The Phase 2 UI is intentionally functional rather than a polished skill tree.

Quest creation selects a registered Subskill. Quest cards resolve reward labels through the catalog. No component assumes a fixed number of attributes.

## Deferred work

- Attempts, personal difficulty, reflections, skips, and modifications
- Metrics and milestone awards
- Polished tree navigation
- AI coaching and speaking analysis
- Supabase activation or cloud synchronization

These features can build on stable hierarchy IDs without changing this progression contract.
