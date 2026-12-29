---
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 4)
---

# Verify gate: make the prologue and resume checks real

`verify.mjs:34` passes with three empty titles. `verify.mjs:58` never checks that the game resumed, and the 2026-12-29 run recorded `mode: "pause"` after the return step. `.click()` on the shade is not a press; the light-dismiss handler needs the press to start and end there.

## Done when
- The prologue check needs three different, non-empty titles.
- The pause check ends with `G.mode === "play"`, using the resume button or a real pointer press.
- Each check is shown failing on a broken copy (`--root`).
