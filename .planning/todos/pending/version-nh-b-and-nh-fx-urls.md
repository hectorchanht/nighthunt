---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 5)
---

# Version the nh-b.js and nh-fx.js URLs

Both are served with `max-age=14400` and have no `?v=`, unlike nh-a and nh-c. The next change to either can run against newer or older siblings for up to 4 hours.

## Done when
- All four script URLs carry a version, in `play/index.html` and in the `sw.js` CORE list.
- `tests/button-source.test.mjs` covers nh-fx too and fails on an unversioned URL.
- Better if cheap: the version is the content hash, so it cannot be forgotten.
