# 2026-12-24 — Host Shuffle and Reveal Controls

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Only the creator or current acting host after the existing disconnect handoff may Shuffle. Preserve the existing availability timing and allow the host to shuffle without submitting.
- Apply the new explicit reveal sequence only when configured play order is enabled; keep claim-anytime turn selection unchanged.
- In configured-order mode, only the first participating player gets the opening Reveal Question action. Other players see whose turn it is.
- Only the scheduled player gets Reveal Answer; after revealing it, that same player gets Reveal Question. Other players see the current player's name.
- Preserve answer privacy, final-starter-answer behavior, and existing disconnect/removal behavior.

## Approved plan

Enforce host-only Shuffle in the worker and UI, clarify reveal action labels and turn-status messaging, add focused worker/UI tests, update the canonical requirements, and validate with project checks.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
