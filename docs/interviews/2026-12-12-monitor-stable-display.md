# 2026-12-12 — Monitor stable display

**Outcome:** The user approved the revised implementation plan.

## Confirmed decisions

- Order the monitor content as room title, status bar, outlined Question/Answer card, then player roster.
- Keep both labeled card fields rendered; leave unrevealed field content blank.
- When a new Question replaces the prior one, clear the previous Answer. Keep the card stable across all phases and clear both fields for a new round.
- Show status by phase: waiting for the first player; waiting for someone to answer the displayed Question; waiting for the Answer player to reveal their Question; waiting for the starter to reveal the final Answer; and “Great game... let's play another round” after completion.
- When an ordinary Question is displayed, do not name a next Answer player until someone claims that turn. Name the starter only for the final Answer.
- Do not change gameplay or turn assignment.

## Approved plan

Reorder and stabilize the monitor display, add focused status/card tests, update both canonical game-requirements documents, and run the relevant Vitest, lint, and build checks.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
