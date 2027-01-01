---
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (finding 3)
---

# One documented ship route

README says scope gate; `.claude/skills/verify/SKILL.md:14` says `deploy-gate.sh` only, which has no base check and does not run `tests/`.

## Done when
- One route is named in README.md, README.en.md and the verify skill.
- That route runs base check, `tests/` and verify (for example: verify becomes a probe of the scope gate).
- `deploy-gate.sh` calls that route or is marked VM-only with its limits.

## 2027-01-01
`deploy-gate.sh` and both READMEs now name the scope gate. Left: `.claude/skills/verify/SKILL.md` lines 14 and 30 (`<dist> "<msg>"`, `gh-push-dist.py`); the scope-gate cap does not cover `.claude/**`.
