# 2026-12-09 — Turn-based online gameplay

**Outcome:** The corrected plan was approved and implemented.

## Confirmed decisions

- Keep the existing **Shuffle cards** action after all active players submit; any active player may shuffle.
- Once cards are shuffled, any player may press **Go**. The first player to do so becomes the starter and reveals the opening Question to the room.
- Any active player other than the starter who has not answered may press **Answer**. The first claimant sees their assigned-card Answer privately; other players wait.
- Only the current answer reader may press **Question**. This reveals that reader's assigned-card Question publicly and unlocks Answer for the remaining players.
- After all non-starters have answered, show the starter their assigned-card Answer privately. The starter presses **Finish** to complete the round and reveal all answers to everyone.
- After completion, any active player may choose **New Round**. Preserve card authorship, no-self-assignment, reconnect/departure behavior, and round history.
- Apply this gameplay change to online mode; keep the pen-and-paper standard rules unchanged.

## Approved plan

Implement authoritative claim/turn state and per-player answer visibility in the room worker, update the reveal UI, update both canonical online gameplay documents, add focused Vitest coverage, run tests/build/lint, and archive this interview.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
