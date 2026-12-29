---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 9)
---

# Elite lesson completes by itself at 420-560 px

The lesson fires inside `eliteDist` 560 and counts as done after 1 s beyond `eliteKiteDist` 420, so standing still finishes it.

## Done when
- Completion needs the player to have moved away since the lesson fired, or `eliteKiteDist` is at least `eliteDist`.
- The `todo` in `tests/jit-teaching.test.mjs:55` becomes a normal passing test.
- The "open gap" sentence leaves `.planning/rulings.md`.
