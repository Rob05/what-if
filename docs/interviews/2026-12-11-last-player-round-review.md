# 2026-12-11 — Last-player round review

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- The starter, who receives the final private Answer and presses Finish, is the player who should see that Answer after the round completes.
- Every active player can choose to review the round, start a new round, or end the game.
- Choosing **Review round** displays the completed question-and-answer sequence only to the player who selected it.
- Keep **New Round** and **End game** at the bottom of the review, so no separate return action is needed.
- Starting a new round or ending the game remains a room-wide action. Keep the existing end-game confirmation.
- Apply this change to online mode only; leave the standard pen-and-paper rules unchanged.

## Approved plan

Update the completed-round UI to show the starter their final Answer and provide each player with a local review view and the existing room-wide actions. Update the canonical online game requirements, add focused Vitest coverage, and run tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
