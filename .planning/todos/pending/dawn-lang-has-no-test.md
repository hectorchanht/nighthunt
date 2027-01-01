---
created: 2027-01-01
severity: medium
source: .planning/audits/drift-2027-01-01.md (finding N4)
---

# Test the language hand-over

Since edf328f, `DawnLang.pick()` decides the language before the player's saved setting (`play/nh-c.js:4944`). No test covers it.

## Done when
- A page test shows: `?lang=ja` opens in Japanese; a choice made in the game survives a reload; an unknown code opens in the saved language or Traditional Chinese; the game opens in the saved language when the script fails to load.
