# Social Quest and Reflection System

## Activity model

Phase 3 distinguishes two reusable Quest kinds:

- **Practice:** a controlled exercise that prepares a capability.
- **Real-world:** an action taken in an actual social or agency context.

Reflection is not a separate Quest kind. It belongs to an individual attempt so recurring Quests can accumulate distinct experiences over time.

## Definitions and attempts

A `Quest` remains a reusable definition: title, activity kind, recurrence, authored RPG difficulty, rewards, tags, and optional Boss linkage.

Starting a Quest creates a separate `QuestAttempt` snapshot with the Quest title, kind, reward targets, anticipated personal difficulty, optional start note, and timestamp. Attempts use this lifecycle:

```text
started → completed | partial | skipped
```

- **Completed:** the intended action was genuinely attempted. External response does not matter.
- **Partial:** the user took a meaningful step but did not attempt the whole intended action.
- **Skipped:** the user chose not to attempt it now. No reward or penalty is applied.

One Quest can therefore produce many immutable history records. Only its optional reflection can be edited later; earned rewards and difficulty history are snapshots.

## Completion philosophy

Attempt success is not social-outcome success. Inviting someone counts when the invitation is made, even if declined. Asking for help counts when the request is made, even if help is unavailable. The model stores no approval, popularity, likeability, or outcome-quality score.

## Personal difficulty

Personal difficulty is a required integer from 1 through 10 at start. Actual difficulty is required for completed and partial attempts. It is a private self-report, not a clinical anxiety measurement.

The UI uses neutral language: “How difficult does this feel?” and “How difficult did it feel?” An optional start note can record context. Authored RPG difficulty remains separate and continues to scale base rewards.

## Reflection

An optional `QuestReflection` supports a short summary plus structured prompts for what happened, what went well, what was hard, what was learned, and what to try next time. A short summary is sufficient. Reflection is evidence of activity, not proof of success, and its text or sentiment never changes XP.

Reflection content remains in localStorage. Phase 3 adds no analytics, telemetry, remote API, AI inference, or cloud synchronization.

## Context and history

Existing Quest tags remain lightweight, user-authored context. The application does not infer sensitive categories.

History displays the Quest snapshot, time, kind, status, affected Subskills, anticipated/actual difficulty, earned global and skill XP, and whether reflection exists. Deterministic summaries include attempt count, Practice count, Real-world count, and average anticipated/actual difficulty. No combined confidence score is created.

## Persistence

Store schema version 3 adds `activityKind` to Quests and persists `questAttempts`. Version 2 saves retain all character and skill progression; existing Quests migrate to `practice`, and attempt history starts empty.
