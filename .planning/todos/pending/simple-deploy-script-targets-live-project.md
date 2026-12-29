---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 8)
---

# origin/simple: deploy.sh must not target the live project

`deploy.sh` on `origin/simple` calls `pages-deploy-dir.py nighthunt` with its own page as `/` and `/play/`. The classic game is sealed and this repo is git-connected.

## Done when
- The script deploys only to `nighthunt-simple`.
- `README-simple.md` no longer lists nighthunt.dawnstudio.app as its deploy target, or records the ruling that allows it.
