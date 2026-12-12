# 2026-12-12 — Active room directory

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Show all active rooms regardless of game phase; continue excluding closed and empty rooms.
- Display the directory as a table with each room's name, player count, and adjacent **Join room** and **View** buttons with clear spacing.
- **View** opens that room's existing read-only monitor and preserves the private-room access-code requirement.
- Use the room's existing roster/occupancy semantics for the player count.

## Approved plan

Reuse the current room and monitor flows to update the active-room directory, document the behavior in the canonical online game requirements, add focused Vitest coverage, and run relevant tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md)
