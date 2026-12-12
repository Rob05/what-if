# 2026-12-12 — Monitor chip action colors

**Outcome:** The user approved the revised implementation plan.

## Confirmed decisions

- After Shuffle and before the first Question is revealed, keep every player's chip dark grey to indicate no card fields have been revealed.
- During the reveal sequence, show the player named on the currently displayed Question in pink and the player named on the currently displayed Answer in green.
- Keep the latest Question player's chip pink while that Question remains displayed, including when a later player's Answer is also shown. When a new Question replaces it, the previous Question player's chip becomes light grey.
- Show chips light grey for completed players who are no longer named by a currently displayed field, and when the round is complete.
- Preserve existing submission colors, sitting-out indication, accessible state labels, and gameplay behavior.

## Approved plan

Update the monitor roster state and styling for reveal progress, add focused monitor-display tests, update both canonical game-requirements documents, and run the relevant Vitest, lint, and build checks. Do not change turn assignment or gameplay behavior.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
