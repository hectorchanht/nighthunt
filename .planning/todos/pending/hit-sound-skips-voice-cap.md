---
created: 2026-12-31
severity: medium
source: .planning/audits/perf-2026-12-31.md
---

# The hit sound skips the voice cap

`beep()` treats 220 Hz as a priority "break sting", but `sfx.hit()` also uses 220 Hz. So hits are never limited to 4 voices per 90 ms: the dense test scene starts 9.8 oscillators per frame. Fixing it changes how fights sound, so it was left out of the performance round.

## Done when
- Priority is a flag the caller passes, not a frequency, and a dense fight keeps to the cap.
