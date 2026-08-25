# Data Model

## Current local model

```text
DomainDefinition 1 ──* SkillDefinition 1 ──* SubskillDefinition
                                                    │
                                                    ├── SkillProgress (per player, keyed by subskillId)
                                                    └── Quest SkillReward (subskillId + base XP)

Character ── global lifetime XP, level, gold, cosmetics, streaks
Quest ──* SkillReward
```

Definitions are bundled, read-only configuration. Player progress and quests are mutable Zustand state persisted in browser localStorage.

## Entities

- `DomainDefinition`: stable ID, display metadata, order.
- `SkillDefinition`: stable ID, owning Domain ID, display metadata, order.
- `SubskillDefinition`: stable ID, owning Skill ID, display metadata, order.
- `SkillProgress`: owning Subskill ID and lifetime cumulative XP.
- `SkillReward`: a Quest-owned Subskill ID and base XP amount.
- `Character`: global progression and retained Life RPG systems, without a fixed Stat block.

Levels and parent totals are derived. The persisted sources of truth are character XP and Subskill XP.

## Persistence

The Zustand store remains local-first under `life-rpg-storage`. Schema version 2 adds `skillProgress`, removes the runtime dependency on `character.stats`, and normalizes quest rewards to `skillRewards`. The migration never maps legacy Stat XP into social skills.

## Future relational model

Supabase is not connected or rewritten in Phase 2. A later cloud schema should replace the fixed `stat_key` design with normalized tables:

- `skill_catalog_versions`
- `domains`
- `skills`
- `subskills`
- `character_skill_progress`
- `quest_skill_rewards`

Catalog tables are product-owned read-only data. Player progress and quest reward rows are user-owned and should retain the repository's indexed, denormalized `user_id` Row Level Security pattern. Sync, catalog-version migration, and conflict resolution require a separate design before activation.
