---
created: 2026-12-29
severity: high
source: .planning/audits/coverage-2026-12-29.md (gap 1)
---

# zh-gate (the whole tests/ suite) is red on main

GitHub run 52443890795 on d73fa24 failed at `npm test`; that commit changed only `.planning/`. The run on 081c0f0 (2026-12-28) failed at the same step, and b23a3b5 was cancelled at its 10 minute limit. The same tests pass on the Mac. The failing test is unknown: the job log needs admin rights and the stored `hectorchanht` token is refused (403).

One cause of random failures is fixed in `tests/lib/cdp.mjs`: each test picked a random debug port, so two Chromes could share one and drive each other's page. Whether that was the cause in CI is not proven.

**Found on 2026-12-29:** `tests/form-glyph.test.mjs`, "first draft: the lesson is on screen without a press". It waited a fixed 900 ms for the lesson to slide in; GitHub machines have no GPU and sometimes need more. Three full runs on a throwaway branch: one failed, on this test only. With a wait for the lesson itself, five of five passed. Whether every older red run had this cause is not known.

## Done when
- The next five runs on main are green.
- A red run reaches someone: today nothing reads the result.

**Added 2027-01-01 (drift sweep):** not done yet. Last five runs on main: 46eea0a, 54b4595, edf328f and d581367 green, 349a83d stopped at the 10 minute limit. 46eea0a failed on branch `worktree-glyph-registry-w2` (check run 164452288771) and passed on main four minutes later, so a random failure remains. f4af69d probably fixed the hang (a test file that never closed its server); no run has hit the limit since. 14 page test files set no time limit of their own, so a hang still costs 10 minutes and hides the name of the test.
