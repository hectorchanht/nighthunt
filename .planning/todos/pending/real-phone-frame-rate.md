---
created: 2026-12-31
severity: high
source: .planning/audits/perf-2026-12-31.md
---

# Frame rate from real phones

The Mac that runs the tests cannot measure shown frames. The game already computes fps every 0.75 s for its quality tiers.

## Done when
- `run_end` carries a coarse fps bucket and the quality tier, so PostHog answers "60 fps on flagship?" without anyone holding a phone.
