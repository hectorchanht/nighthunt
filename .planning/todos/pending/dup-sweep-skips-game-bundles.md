---
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 14)
---

# agent-board dup-sweep: large files are skipped in silence

jscpd skips files over 1 MB, so nh-a/b/c.js are never scanned and the count looks complete. The fix is in agent-board `tools/dup-sweep/sweep.js`, not here.

## Done when
- The sweep sets `--max-size` and `--max-lines` high enough, or reports skipped files.
- The baseline for this repo is set again after the change (with limits lifted, `play/` adds 10 clones today).
