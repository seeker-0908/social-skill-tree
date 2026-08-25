<div align="center">

# ⚔️ Life RPG

**Turn your actual life into a character sheet.**
Real workouts, real study sessions, real deadlines — tracked as Stats, Quests, and Boss Fights.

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

Life RPG is a gamification dashboard: a personal habit tracker with the mechanical depth of an actual RPG instead of a bare checklist. Log a workout, a coding session, or a guitar practice as a **Quest** and watch a **Strength / Intelligence / Dexterity / Charisma / Willpower** stat sheet level up in real time. Turn a certification exam or a big project into a multi-day **Boss Battle** with an HP bar that only drops when you put in the work. Spend earned gold on real-world rewards — or on cosmetic flair for the character sheet itself.

It runs entirely offline on `localStorage` out of the box (open it and it just works), with a complete Postgres/Supabase schema included for when you want it to sync across devices.

## Core Systems

| System | What it does |
|---|---|
| **Character Attributes** | Five stats — `STR` `INT` `DEX` `CHA` `WIL` — each with its own XP curve, visualized on a radar chart. |
| **XP & Progression** | Non-linear leveling: `XP to clear level N = 100 × N^1.5`. Character level and each stat's level use the identical curve. |
| **Quest Engine** | Dailies, Main Quests, and Side Quests. Each awards XP, gold, and stat-specific XP, scaled by a five-tier difficulty multiplier. |
| **Boss Battles** | Long-term goals as multi-day encounters with an HP bar, narrative phase thresholds, and a deadline. Linked quests chip away at HP on completion. |
| **Reward Shop** | Spend gold on real-world rewards (a guilt-free gaming night, a cheat meal) or unlockable cosmetics (avatar frames, titles, banners, badges). |
| **Streaks** | Per-quest streaks and an overall daily-engagement streak, both streak-safe against timezones and both correctly reset on a missed cycle. |
| **Themes** | Classic, Retro 8-Bit, Cyberpunk Neon, and Dark Fantasy — unlockable by level and gold. |

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- **Styling:** Tailwind CSS 4
- **Animation:** Framer Motion + `canvas-confetti`
- **Charts:** Recharts (radar chart)
- **State:** Zustand, with `persist` middleware for `localStorage`
- **Audio:** Web Audio API — every sound effect is synthesized in-browser, zero audio files
- **Backend (optional):** Supabase (Postgres + Auth + Row Level Security)
- **Icons:** lucide-react

## Architecture

The app is fully playable with zero backend: the Zustand store is the source of truth, persisted to `localStorage`. Supabase is an opt-in sync layer — `supabase/schema.sql` mirrors the client's data model field-for-field so wiring up cloud sync later is a thin mapping exercise, not a redesign.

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

Every store action that changes XP, gold, or HP pushes a `GameEvent` onto a shared, transient event log rather than calling into other components directly. `QuestLog` completes a quest and reacts to its own click immediately (sound + confetti from the exact button pressed); `CharacterSheet` and `BossBattle` independently watch that same event log for `LEVEL_UP`, `STAT_LEVEL_UP`, `BOSS_DAMAGED`, and `BOSS_DEFEATED` and react on their own — so a quest completed in the log can shake a boss's HP bar in a completely different component without either one importing the other.

```mermaid
sequenceDiagram
    actor Player
    participant QL as QuestLog.tsx
    participant Store as useGameStore
    participant Cfg as game-config.ts
    participant Reactors as CharacterSheet / BossBattle

    Player->>QL: Click "Complete"
    QL->>Store: completeQuest(id)
    Store->>Cfg: applyDifficultyToXp / ToGold / ToStatRewards
    Store->>Cfg: getLevelProgress(newXp)
    Cfg-->>Store: level, progress
    Store->>Store: update character, quest, linked boss
    Store->>Store: push GameEvents (QUEST_COMPLETED, LEVEL_UP?, BOSS_DAMAGED?)
    Store-->>QL: true
    QL->>QL: play("questComplete") + confetti()
    Store--)Reactors: new events land in the shared log
    Reactors->>Reactors: play sound + confetti + dismissEvent()
```

## Database Schema

`supabase/schema.sql` is a complete, RLS-secured Postgres schema — every table, index, trigger, and policy applies cleanly with `supabase db reset` and has been validated end-to-end against a real Postgres instance, including the seed data block. A trigger on `auth.users` auto-provisions a fresh character (and that character's five stats, and the `classic` theme) the instant someone signs up, so the client never runs a manual "create my save file" step. Another trigger recomputes `level` from `xp` on every write using the exact same `100 × N^1.5` curve as the TypeScript layer, so the formula can't drift between client and server.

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

Open `http://localhost:3000` — the store seeds itself with a starter character, five stats, a demo boss, and a stocked shop, so there's a fully populated, tab-navigable dashboard on the very first load. No Supabase connection required.

## Connecting Supabase (Optional)

The app works completely offline; connect Supabase only when you want the save file to sync across devices.

1. Create a project at [supabase.com](https://supabase.com) and copy `.env.local.example` to `.env.local`, filling in your project URL and anon key.
2. Apply the schema — either paste `supabase/schema.sql` into the SQL Editor in the dashboard, or, with the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```bash
   supabase link --project-ref your-project-ref
   supabase db push
   ```
3. For local development, `supabase start` followed by `supabase db reset` applies the schema **and** runs the seed block, giving you fully populated demo data owned by the placeholder user `demo@life-rpg.dev`. The placeholder intentionally has no password and cannot sign in; create a real local test user through Supabase Auth when authentication testing begins.
4. Wire up `@supabase/supabase-js` and swap the Zustand store's `persist` storage (or add a sync middleware) to read/write through Supabase instead of — or alongside — `localStorage`. The camelCase client types in `src/types/game.ts` map directly onto the snake_case columns in `schema.sql`.

## The XP Curve

Both character-level XP and each stat's XP use the same non-linear curve:

```
xpRequiredForLevel(N) = 100 × N^1.5
```

This is the XP needed to advance *from* level `N` *to* level `N + 1` — level 1→2 costs 100 XP, level 2→3 costs ≈283, level 3→4 costs ≈520, and so on, so every level is a meaningfully bigger commitment than the last. `calculateLevel()` in `src/lib/game-config.ts` walks this curve to turn a lifetime XP total into a level; the identical formula is reimplemented in PL/pgSQL in `schema.sql` so a level computed by the database always agrees with one computed by the client. Quest and boss rewards are authored as base numbers and scaled by a five-tier difficulty multiplier (`trivial` 0.5× up to `epic` 3.5×) at the moment they're awarded.

## Roadmap

- [ ] `ThemeProvider` to actually swap the Retro 8-Bit / Cyberpunk Neon / Dark Fantasy visual treatments at runtime
- [ ] Supabase sync middleware for the Zustand store (schema is ready; see above)
- [ ] Boss co-op: share a raid's HP bar across multiple characters
- [ ] Push notifications for streak-at-risk reminders
- [ ] Achievements / badges beyond the shop's cosmetic set

## License

MIT — see [LICENSE](./LICENSE).
