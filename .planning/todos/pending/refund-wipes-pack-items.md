---
created: 2026-12-29
severity: high
source: .planning/audits/coverage-2026-12-29.md (bugs B5 and B6)
---

# The camp refund deletes gift-pack items and pays for free ones

`metaRefundBtn` in `play/nh-c.js` replaces the whole of `SAVE.unlocks`.

- It deletes things the camp never sold: blood marrow ×3 from the starter pack, and the Deep Night mark (a permanent unlock).
- It pays camp price for things a pack or a patrol reward gave: 430 jade after all four packs.

Payment is not open yet, so no real money is lost today. It must be fixed before packs are sold.

## Done when
- A refund touches only what was bought with jade, which needs a record of what was bought.
- Both `todo` tests in `tests/money-paths.test.mjs` become normal passing tests.
