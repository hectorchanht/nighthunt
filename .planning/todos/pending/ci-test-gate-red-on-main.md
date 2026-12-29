---
created: 2026-12-29
severity: high
source: .planning/audits/coverage-2026-12-29.md (gap 1)
---

# zh-gate (the whole tests/ suite) is red on main

GitHub run 52443890795 on d73fa24 failed at `npm test`; that commit changed only `.planning/`. The run on 081c0f0 (2026-12-28) failed at the same step, and b23a3b5 was cancelled at its 10 minute limit. The same tests pass on the Mac. The failing test is unknown: the job log needs admin rights and the stored `hectorchanht` token is refused (403).

One cause of random failures is fixed in `tests/lib/cdp.mjs`: each test picked a random debug port, so two Chromes could share one and drive each other's page. Whether that was the cause in CI is not proven.

## Done when
- The next five runs on main are green, or the failing test is named from the log and fixed.
- A red run reaches someone: today nothing reads the result.
