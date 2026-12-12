# 2026-12-12 — Monitor chip state colors

**Outcome:** The user approved the plan, and the monitor chip states were updated.

## Confirmed decisions

- During card submission, use red for players still waiting to submit and dark grey for players who have submitted.
- During play, use green for the current player and light grey for everyone else, including players who have finished their turn.
- Use light grey for non-active states in the lobby, while waiting for the first turn, during pause or completion, and for players sitting out.
- Remove visible Active/Inactive labels while preserving accessible state labels. Color indicates submission/turn state, not connection status.

## Approved plan

Update monitor chip styling and accessible labels without changing gameplay or turn assignment, add focused display tests, update both canonical game-requirements documents, and run the relevant checks.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md), [What If? game rules](../requirements/what-if-game-rules.md)
