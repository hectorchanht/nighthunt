---
created: 2026-12-31
severity: high
source: .planning/audits/perf-2026-12-31.md
---

# First playable under 3 s

Now 6.4 s (Fast 4G, 4x CPU). The scripts alone are 3.2 MB on the wire, about 3.2 s at that speed.

- Minifying whitespace, comments and syntax takes the wire size from 3.16 MB to 2.55 MB (brotli 5). It needs a build step, because `play/*.js` is both the source and the shipped file.
- Much of the rest is content of later waves. Load it after the title.

## Done when
- `node tools/perf/profile.mjs load` gives a median of 3 s or less, and the `frame` state hashes do not change.
