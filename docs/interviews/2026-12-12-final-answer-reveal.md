# 2026-12-12 — Final Answer reveal

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- On the final turn, the starter presses **Answer** to reveal their assigned-card Answer and complete the round; there is no **Finish** action.
- Until the starter acts, the monitor says “Waiting on <starter> for the answer.” Afterward, it shows the Answer.
- Keep the final Answer off the post-round screen for other players. A player who opens **Review round** sees the full completed sequence.
- After completion, show **Review round**, **New Round**, and **End Game**.
- Apply this change to online mode only; leave standard pen-and-paper rules unchanged.

## Approved plan

Update the final-turn state transition, player UI, and monitor display; update the canonical online requirements; add focused Vitest coverage; run relevant tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
