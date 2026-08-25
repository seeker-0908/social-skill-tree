# Data Model

## Current local model

```text
DomainDefinition 1 ──* SkillDefinition 1 ──* SubskillDefinition
                                                    │
                                                    ├── SkillProgress (per player, keyed by subskillId)
                                                    └── Quest SkillReward (subskillId + base XP)

Character ── global lifetime XP, level, gold, cosmetics, streaks
Quest ──* SkillReward
Quest 1 ──* QuestAttempt ──0..1 QuestReflection
```

Definitions are bundled, read-only configuration. Player progress and quests are mutable Zustand state persisted in browser localStorage.

## Entities

- `DomainDefinition`: stable ID, display metadata, order.
- `SkillDefinition`: stable ID, owning Domain ID, display metadata, order.
- `SubskillDefinition`: stable ID, owning Skill ID, display metadata, order.
- `SkillProgress`: owning Subskill ID and lifetime cumulative XP.
- `SkillReward`: a Quest-owned Subskill ID and base XP amount.
- `Character`: global progression and retained Life RPG systems, without a fixed Stat block.
- `Quest`: reusable authored activity with a Practice or Real-world kind and base rewards.
- `QuestAttempt`: immutable lifecycle and reward snapshot for one start of a Quest. It records anticipated and actual personal difficulty, status, timestamps, and earned rewards.
- `QuestReflection`: optional private notes attached to an attempt. Reflection content is editable but never recalculates rewards.

Levels and parent totals are derived. The persisted sources of truth are character XP and Subskill XP.

## Persistence

The Zustand store remains local-first under `life-rpg-storage`. Schema version 3 adds `questAttempts` and Quest activity kinds. Version 2 saves migrate every existing Quest to `practice`, retain all global and Subskill progress, and start with an empty attempt history. Version 1 saves still migrate without mapping legacy Stat XP into social skills.

Attempt records are separate from Quests so repeated starts retain independent history. A started attempt can become completed, partial, or skipped. Completed and partial attempts snapshot the exact awarded global XP, gold, and Subskill XP; skipped attempts award nothing and do not alter streaks or Bosses.

## Future relational model

Supabase is not connected or rewritten in Phase 2. A later cloud schema should replace the fixed `stat_key` design with normalized tables:

- `skill_catalog_versions`
- `domains`
- `skills`
- `subskills`
- `character_skill_progress`
- `quest_skill_rewards`
- `quest_attempts`
- `quest_attempt_skill_rewards`
- `quest_reflections`

Catalog tables are product-owned read-only data. Player progress and quest reward rows are user-owned and should retain the repository's indexed, denormalized `user_id` Row Level Security pattern. Sync, catalog-version migration, and conflict resolution require a separate design before activation.
