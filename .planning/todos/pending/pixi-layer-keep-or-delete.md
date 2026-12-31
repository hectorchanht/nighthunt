---
created: 2026-12-31
severity: low
source: .planning/audits/perf-2026-12-31.md
---

# Decide the Pixi layer: repair or delete

It never drew a live frame (`Graphics.generateTexture` is gone in 7.4.2) and is no longer downloaded. The code (`pixiInit`, `pixiSync`, watchdog) is still in `nh-c.js`. Repair is one line, but it gained about 1 ms at most, and code comments record a black world on real phones.

## Done when
- Either the code is gone, or it is repaired, loaded after first playable and checked on real phones.
