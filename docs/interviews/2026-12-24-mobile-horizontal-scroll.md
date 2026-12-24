# 2026-12-24 — Mobile horizontal scrolling

**Outcome:** The user approved the plan and the fix was implemented.

**Confirmed decisions**

- Prevent horizontal page scrolling at phone widths while a form field is focused and when an error is displayed.
- Preserve desktop styling and existing interactions.
- Keep the fix presentational; game rules and behavior are out of scope.

**Plan and result:** Set mobile text fields to at least 16px to prevent iOS focus zoom, constrain and wrap error messages, add responsive regression coverage, then run the relevant project checks. The responsive test, lint, and production build passed.

**Requirements:** This is a presentation change; the [canonical game rules](../requirements/what-if-game-rules.md) and [online game requirements](../requirements/online-game-requirements.md) remain unchanged.
