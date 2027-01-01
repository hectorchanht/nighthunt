---
created: 2027-01-01
severity: low
source: .planning/audits/drift-2027-01-01.md (finding N5)
---

# Add the 2026-12-31 rules to the ledger

`.planning/rulings.md` has no line for T43 light and dark theme (conv-742), T23 glyph registry (conv-484/485) or Dawn-Lang-Flow.

## Done when
- Each has one line: the ruling, then its guard. Theme: `tests/theme.test.mjs`. Glyphs: `tests/glyph-registry.test.mjs`. Language: the test from `dawn-lang-has-no-test`.
