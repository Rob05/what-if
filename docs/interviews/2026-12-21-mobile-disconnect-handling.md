# 2026-12-21 — Mobile disconnect handling

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Keep the existing 30-second reconnect window, but do not pause an active round when it expires.
- Automatically restore a reconnecting player to the room with the same nickname and preserve their eligibility to use their assigned card.
- Preserve the existing claim-anytime turn mechanic. Allow another active player to defer an unavailable player's Answer eligibility until the other available players have answered. If still unavailable, a second skip waives that turn, including the starter's final Answer.
- Allow disconnected players to be removed either from the current round or from the room. Preserve the nickname if they return. A return before cards are shuffled may join and submit to the current round; a return after shuffling must wait for the next round.
- When removing a player from a round, remove their own pending turn and assigned card, but keep their submitted card in play if another player received it.
- Keep standard game rules unchanged; change online disconnect handling, update its requirements, and add focused tests.

## Approved plan

Inspect existing reconnect, turn, and removal flows; implement the approved Worker and player UI behavior; update the online requirements and focused Vitest coverage; run targeted tests and applicable project checks. The interview plan was approved before implementation.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
