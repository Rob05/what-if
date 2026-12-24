# 2026-12-24 — Named monitor next-player prompt

**Outcome:** The user approved the plan and the change was implemented.

**Confirmed decisions**

- In configured-order reveals, address the next Answer player by nickname in a host-style invitation to answer the current Question.
- Keep the generic invitation when claim-anytime play has not assigned a specific player.
- Change monitor presentation only; preserve game mechanics.

**Plan and result:** Expose the expected Answer player's ID in monitor state, use it to personalize the status message, add monitor and worker regression tests, and update the online-game requirements. Monitor tests, lint, and the production build passed.

**Requirements:** [Online game requirements](../requirements/online-game-requirements.md) were updated for the status copy. The [canonical game rules](../requirements/what-if-game-rules.md) remain unchanged.
