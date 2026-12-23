# 2026-12-23 — Configurable play order

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Make the creator-configured order the default online mode and persist the mode for the room. When disabled, preserve the current claim-anytime behavior.
- The creator arranges players from the lobby through card submission. Late joiners are added to the end and may be reordered before Shuffle; freeze the current round's order at Shuffle.
- In configured-order mode, the first participating player starts with the Question, following players take Answer-and-Question turns in order, and the starter reveals the final Answer. Omit players who do not participate or are removed, preserving the remaining order.
- If a scheduled player disconnects, wait at their position until they reconnect or are removed; do not defer them in configured-order mode.
- After the existing 30-second grace period, transfer creator controls temporarily to the first connected, non-removed player in the configured order. Restore control to the creator on reconnect; if the creator explicitly leaves, transfer control permanently to the first remaining player in order.
- Keep standard offline rules unchanged. Assume initial order is creator first followed by join order.

## Approved plan

Implement authoritative room order and mode state, creator/acting-host authorization, configured turn enforcement and player controls; update both canonical online requirements; add focused Vitest coverage; run the full tests, lint, and build. The interview plan was approved before implementation.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
