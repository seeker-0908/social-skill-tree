<div align="center">

# Social Skill Tree

**Build real-world capabilities through practice, agency, and visible progress.**
Social Skill Tree is a local-first adaptation of Life RPG with configurable Domains, Skills, and Subskills.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/State-Zustand-orange?style=flat-square)
![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)

</div>

---

## Table of Contents

- [What This Is](#what-this-is)
- [Core Systems](#core-systems)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Connecting Supabase (Optional)](#connecting-supabase-optional)
- [The XP Curve](#the-xp-curve)
- [Roadmap](#roadmap)
- [License](#license)

---

## What This Is

Social Skill Tree is a private progression dashboard for practicing real-world capabilities. Practice and Real-world Quests create attempt history, recognize genuine effort independently of other people's responses, and award global Life XP plus one or more configurable Subskills. Skill and Domain progress is derived from their descendants. The retained Boss, gold, reward, streak, and theme systems provide optional motivation without determining a person's worth.

It runs entirely offline on versioned `localStorage`. The checked-in Supabase schema is an inactive upstream reference and is not connected to the client.

## Core Systems

| System | What it does |
|---|---|
| **Skill Tree** | A configurable, connected Domain → Skill → Subskill progression map with keyboard-selectable nodes, detail views, and responsive layout. |
| **Milestones** | Stable action- and capability-based goals with deterministic one-time completion, modest rewards, badges, and local persistence. |
| **XP & Progression** | Non-linear leveling: `XP to clear level N = 100 × N^1.5`. Subskill XP is cumulative; parent progress is derived. |
| **Quest Engine** | Practice and Real-world activities with anticipated/actual difficulty, completed/partial/skipped attempts, deterministic bounded rewards, editable reflections, and persisted history. |
| **Boss Battles** | Long-term goals as multi-day encounters with an HP bar, narrative phase thresholds, and a deadline. Linked quests chip away at HP on completion. |
| **Reward Shop** | Spend gold on real-world rewards (a guilt-free gaming night, a cheat meal) or unlockable cosmetics (avatar frames, titles, banners, badges). |
| **Streaks** | Per-quest streaks and an overall daily-engagement streak, both streak-safe against timezones and both correctly reset on a missed cycle. |
| **Themes** | Classic, Retro 8-Bit, Cyberpunk Neon, and Dark Fantasy — unlockable by level and gold. |

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- **Styling:** Tailwind CSS 4
- **Animation:** Framer Motion + `canvas-confetti`
- **State:** Zustand, with `persist` middleware for `localStorage`
- **Audio:** Web Audio API — every sound effect is synthesized in-browser, zero audio files
- **Future backend reference:** Supabase schema (inactive; not client-connected)
- **Icons:** lucide-react

## Architecture

The app is fully playable with zero backend: the Zustand store is the source of truth, persisted to `localStorage`. Static hierarchy definitions live in `skill-config.ts`; mutable Subskill XP is stored separately. A future cloud model requires the redesign documented in `docs/DATA_MODEL.md`.

```mermaid
flowchart TD
    subgraph Browser
        UI["Game Components<br/>CharacterSheet · QuestLog · BossBattle · RewardShop"]
        Store["Zustand Store<br/>useGameStore.ts"]
        Cfg["Rules Engine<br/>game-config.ts"]
        Snd["Web Audio Engine<br/>sound.ts"]
        LS[("localStorage")]
    end
    subgraph NextApp["Next.js App Router"]
        App["Pages & Layouts"]
    end
    subgraph Cloud["Supabase — optional cloud sync"]
        Auth["Auth"]
        PG[("Postgres + RLS")]
    end

    App --> UI
    UI --> Store
    Store --> Cfg
    UI --> Snd
    Store --> LS
    LS --> Store
    Store -.-> PG
    Auth -.-> PG
```

Every store action that changes XP, gold, or HP pushes a `GameEvent` onto a shared, transient event log rather than calling into other components directly. `CharacterSheet` reacts to `LEVEL_UP` and `SKILL_LEVEL_UP`; `BossBattle` independently reacts to Boss events.

```mermaid
sequenceDiagram
    actor Player
    participant QL as QuestLog.tsx
    participant Store as useGameStore
    participant Rules as quest-progression.ts
    participant Reactors as CharacterSheet / BossBattle

    Player->>QL: Start with anticipated difficulty
    QL->>Store: startQuest(id, rating, note)
    Store-->>QL: persisted started attempt
    Player->>QL: Record completed or partial attempt
    QL->>Store: finishQuestAttempt(id, status, actual, reflection)
    Store->>Rules: calculateExperienceRewards(quest, attempt)
    Rules-->>Store: validated global / gold / Subskill rewards
    Store->>Store: atomically update progression and attempt history
    Store->>Store: push GameEvents (QUEST_ATTEMPTED, LEVEL_UP?, BOSS_DAMAGED?)
    Store-->>QL: true
    QL->>QL: play("questComplete") + confetti()
    Store--)Reactors: new events land in the shared log
    Reactors->>Reactors: play sound + confetti + dismissEvent()
```

## Database Schema

`supabase/schema.sql` documents the upstream Life RPG database and still contains its fixed-Stat model. It is not current application parity, is not connected, and should not be deployed for Social Skill Tree. The normalized future model is outlined in `docs/DATA_MODEL.md`.

```mermaid
erDiagram
    CHARACTERS ||--o{ CHARACTER_STATS : has
    CHARACTERS ||--o{ QUESTS : owns
    CHARACTERS ||--o{ BOSSES : owns
    CHARACTERS ||--o{ SHOP_ITEMS : owns
    CHARACTERS ||--o{ INVENTORY_ENTRIES : has
    CHARACTERS ||--o{ PURCHASE_RECORDS : made
    CHARACTERS ||--o{ UNLOCKED_THEMES : unlocked
    BOSSES ||--o{ QUESTS : "linked by"
    SHOP_ITEMS ||--o{ INVENTORY_ENTRIES : "stacked as"
    SHOP_ITEMS ||--o{ PURCHASE_RECORDS : "purchased as"

    CHARACTERS {
        uuid id PK
        uuid user_id FK
        text name
        int xp
        int level
        int gold
        theme_id equipped_theme
    }
    CHARACTER_STATS {
        stat_key stat_key PK
        uuid character_id FK
        int xp
        int level
    }
    QUESTS {
        uuid id PK
        uuid character_id FK
        text title
        quest_type type
        quest_status status
        difficulty_level difficulty
        uuid linked_boss_id FK
    }
    BOSSES {
        uuid id PK
        uuid character_id FK
        text name
        int max_hp
        int current_hp
        boss_status status
    }
    SHOP_ITEMS {
        uuid id PK
        text name
        item_type type
        item_rarity rarity
        int cost
    }
```

Every table denormalizes `user_id` so Row Level Security stays a single indexed check — `USING (auth.uid() = user_id)` — instead of a join back to `characters` on every query.

## Project Structure

```
life-rpg/
├── README.md
├── LICENSE
├── package.json
├── .env.local.example
├── supabase/
│   └── schema.sql            # enums, tables, triggers, RLS, seed data
└── src/
    ├── app/
    │   ├── globals.css        # Tailwind v4 import + the "illuminated ledger" theme tokens
    │   ├── layout.tsx         # RootLayout — metadata + dark-mode body
    │   └── page.tsx           # dashboard entry: tab nav + hydration gate
    ├── types/
    │   └── game.ts            # the domain model — single source of truth
    ├── lib/
    │   ├── game-config.ts     # XP curve, difficulty tables, theme/stat definitions
    │   ├── sound.ts           # Web Audio retro FX synthesis engine
    │   └── icons.ts           # icon-name string → lucide-react component
    ├── hooks/
    │   └── useSound.ts        # React wrapper around sound.ts
    ├── store/
    │   └── useGameStore.ts    # Zustand store: all game logic + localStorage persistence
    └── components/
        └── game/
            ├── CharacterSheet.tsx
            ├── QuestLog.tsx
            ├── BossBattle.tsx
            └── RewardShop.tsx
```

## Quick Start

Every file this needs is included — the game layer plus the `src/app/` scaffolding — ready to drop into a Next.js App Router project using the `src/` directory convention.

**1. Scaffold the app** (skip this if you already have one):

```bash
npx create-next-app@latest life-rpg --typescript --tailwind --eslint --app --src-dir
cd life-rpg
```

`--tailwind` configures Tailwind CSS 4 automatically (PostCSS plugin + the `@import "tailwindcss";` line in `app/globals.css`) — no `tailwind.config.js` needed. The delivered `globals.css` replaces the generated one; it uses that same v4 import syntax plus a `@theme` block that turns this project's dark palette into real Tailwind utilities (`bg-ink-950`, `text-parchment`, `bg-gold`, …).

**2. Install the game's dependencies:**

```bash
npm install zustand recharts framer-motion canvas-confetti lucide-react
npm install --save-dev @types/canvas-confetti
```

**3. Copy in the files from this delivery**, preserving their paths — `src/app/`, `src/types/`, `src/lib/`, `src/hooks/`, `src/store/`, `src/components/game/`, and `supabase/schema.sql` at the project root — overwriting the placeholder `globals.css`, `layout.tsx`, and `page.tsx` that `create-next-app` generated.

**4. Run it:**

```bash
npm run dev
```

Open `http://localhost:3000` — the store seeds a starter character, representative social quests, the configurable skill hierarchy, a demo boss, and a stocked shop. No Supabase connection is required.

## Connecting Supabase (Deferred)

The app works completely offline. Do not connect the legacy schema to this client; cloud persistence is deferred until the normalized model, privacy boundary, authentication, migration, and conflict behavior are designed. See `docs/DATA_MODEL.md`.

## The XP Curve

Character, Subskill, Skill, and Domain display levels use the same non-linear curve:

```
xpRequiredForLevel(N) = 100 × N^1.5
```

This is the XP needed to advance *from* level `N` *to* level `N + 1` — level 1→2 costs 100 XP, level 2→3 costs ≈283, and so on. `calculateLevel()` turns a lifetime XP total into a level. Quest rewards are authored as base numbers and scaled by a five-tier difficulty multiplier (`trivial` 0.5× up to `epic` 3.5×) when awarded.

## Roadmap

- [ ] `ThemeProvider` to actually swap the Retro 8-Bit / Cyberpunk Neon / Dark Fantasy visual treatments at runtime
- [ ] Design and implement an opt-in normalized cloud model after the local-first phases are stable
- [ ] Boss co-op: share a raid's HP bar across multiple characters
- [ ] Push notifications for streak-at-risk reminders
- [ ] Achievements / badges beyond the shop's cosmetic set

## License

MIT — see [LICENSE](./LICENSE).
