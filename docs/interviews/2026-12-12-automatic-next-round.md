# 2026-12-12 — Automatic next-round start

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Selecting **New Round** starts card submission immediately for everyone; do not return to a “Ready to begin?” screen with a separate **Start round** action.
- New players may join after a round completes and before anyone selects **New Round**. They are included in the next round.
- New players may also join during card submission until an active player selects **Shuffle cards**.
- Preserve the manual Shuffle action and the existing reveal flow.

## Approved plan

Update the room lifecycle so **New Round** archives the completed round and starts card submission directly. Keep joining open during the completed-round period and through submission, and lock joining after shuffle. Update the gameplay UI and canonical requirements, add focused Vitest coverage, and run tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
