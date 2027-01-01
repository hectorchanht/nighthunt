---
created: 2027-01-01
severity: low
source: .planning/audits/drift-2027-01-01.md (finding N7)
---

# Update the workflow actions

GitHub warns that `actions/checkout@v4` and `actions/setup-node@v4` target Node 20, which is deprecated.

## Done when
- All three workflows use versions that target Node 24, and a run shows no such warning. Check `upload-artifact` and `setup-chrome` too.
