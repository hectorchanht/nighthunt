---
created: 2027-01-01
severity: medium
source: .planning/audits/drift-2027-01-01.md (finding N3)
---

# game_version must follow the build

`DA.init` in `play/index.html:2087` sends `nighthunt-v6-20261130-eng1b` for every build since 2026-11-30.

## Done when
- The version comes from something that already changes with each build, for example the `?v=` of `nh-c.js` or the `CACHE` name in `sw.js`.
- `tests/telemetry.test.mjs` fails when the two differ.
