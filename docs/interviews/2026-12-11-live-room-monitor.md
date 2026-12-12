# 2026-12-11 — Live room monitor

**Outcome:** The user approved the implementation plan.

## Confirmed decisions

- Add a dedicated, read-only monitor link for each room. A monitor does not join as a player or consume a player slot.
- Public rooms are viewable through the monitor link. Private rooms require the existing room access code.
- Show the lobby roster, card-writing prompt and submission progress, shuffle/waiting phase, and the wait for the first player after shuffling.
- During reveals, label each field with the player taking that turn, not the original card author. Show the current Question, then its following Answer as soon as the answer reader selects Answer. Replace the pair with the next Question when that reader selects Question.
- Show the current Answer during its turn on the monitor only; preserve its privacy in other players' views until Finish.
- After Finish, leave only the final Question/Answer pair on the monitor. Show the lobby when a new round begins.
- Surface the monitor link in the existing room menu/sharing UI.

## Approved plan

Implement a scoped, live, read-only room monitor and its connection/access flow; update the canonical online game requirements; add focused Vitest coverage; and run relevant tests, lint, and build.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) · [Canonical game rules](../requirements/what-if-game-rules.md)
