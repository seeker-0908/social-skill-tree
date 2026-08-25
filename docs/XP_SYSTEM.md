# Phase 3 XP System

## Sources

XP rewards practice and agency, not external social outcomes. The calculation uses:

1. authored base global/Subskill XP;
2. the existing Quest difficulty multiplier;
3. a bounded personal-difficulty bonus based on the anticipated rating recorded before starting;
4. an attempt factor.

Reflection content does not affect XP. Phase 3 adds no initiative or consistency bonus because those concepts are not yet modeled independently enough to score without ambiguity.

## Formula

```text
scaledBase = round(baseXP × authoredDifficultyMultiplier)
earnedXP   = round(scaledBase × (1 + personalBonus) × attemptFactor)
```

The same formula applies independently to global XP and every Subskill reward.

Attempt factors:

| Result | Factor |
| --- | ---: |
| Completed | 1.0 |
| Partial | 0.5 |
| Skipped | 0.0 |

Personal-difficulty bonuses:

| Anticipated difficulty | Bonus |
| --- | ---: |
| 1–3 | 0% |
| 4–5 | 10% |
| 6–7 | 20% |
| 8–9 | 30% |
| 10 | 20% |

Rating 10 is intentionally less rewarding than 8–9 so progression does not encourage overwhelming challenges. The maximum bonus is 30%, so personal ratings influence but never dominate authored rewards.

Gold uses the existing authored difficulty multiplier and attempt factor but receives no personal-difficulty bonus. Boss damage applies only to completed attempts; partial and skipped attempts do not damage a Boss.

## Invariants

- Difficulty inputs outside 1–10 are rejected.
- All calculations are deterministic integer rounding.
- Invalid Subskill IDs reject the reward transaction before state changes.
- Skipping never changes XP, levels, gold, streaks, or Boss HP.
- Earned XP is never revoked when a reflection is edited.
- Social outcomes are absent from the formula and data model.
