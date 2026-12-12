# 2026-12-12 — Round review card attribution

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Wherever the interface currently shows **CARD BY**, distinguish the player who played/read the field from the original card author.
- Label the player who played/read the field **CARD PLAYED BY** and the original author **WRITTEN BY**.
- Apply the attribution in live Question/Answer reveals, the starter's final Answer, private round reviews, and round history.
- Preserve existing privacy boundaries and gameplay behavior.

## Approved plan

Update the shared attribution display, add focused tests for distinct player and author names, update both canonical online-game requirements documents, and run relevant Vitest tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
