# 2026-12-12 — Monitor player chips

**Outcome:** The user approved the plan, and the monitor roster was implemented.

## Confirmed decisions

- Show the player roster as chips at the top of the read-only monitor.
- Mark only the player whose turn is currently being taken as active; mark everyone else inactive.
- When no player has claimed a turn, or the game is paused or complete, mark all players inactive.
- Active/inactive describes turn status, not connection status.

## Approved plan

Use the monitor's existing turn state to drive chip status, add focused UI and monitor-state tests, update the online game requirements, and run the relevant tests, lint, and build. No gameplay or turn-assignment behavior changes.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md)
