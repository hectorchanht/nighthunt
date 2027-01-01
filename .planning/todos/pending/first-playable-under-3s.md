---
created: 2026-12-31
severity: high
source: .planning/audits/perf-2026-12-31.md
---

# First playable under 3 s

Now 13.7 s live on a busy Mac, 6.4 s in the lab (Fast 4G, 4x CPU). The scripts alone are 4.37 MB on the wire as Cloudflare compresses them, about 4.3 s at that speed.

- Minifying whitespace, comments and syntax takes the wire size from 3.16 MB to 2.55 MB (brotli 5; not yet measured at Cloudflare's weaker level). It needs a build step, because `play/*.js` is both the source and the shipped file.
- Much of the rest is content of later waves. Load it after the title.

## Done when
- `node tools/perf/profile.mjs load` gives a median of 3 s or less, and the `frame` state hashes do not change.
