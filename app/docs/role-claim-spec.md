# Identity uniqueness gate (Fleet Expansion A31) — reusable spec

**Rule:** one core ID = one role kind (一怪一角). Every place in the data that says what an ID *is* is a
*claim*; all claims on one ID must resolve to the same kind, or the gate fails naming the ID and both claims.

Origin: 2026-12-09 canon collision — Wave 179 `belyegate179` briefed as both NPC gatekeeper and elite.

## Shape (copy this for any game with a monster / character core)

| Piece | File here | Game-specific? |
|---|---|---|
| Spec: `roleClaimAudit`, `compareToBaseline`, `briefClaimCheck`, `parseBriefClaims`, `formatConflict` | `src/core/role-claim.js` | no — copy verbatim |
| Adapter: claim sources + `kindOf` | `src/core/role-claim.nighthunt.js` | yes — write one per game |
| Shipped-bytes seam (boots the real build, collects claims from its globals) | `tools/role-claim-seam.mjs` | thin — swap the adapter import |
| Brief-stage gate | `tools/role-claim-brief.mjs` + `docs/content-brief-template.md` (```role-claims block) | thin |
| Known-conflict ratchet | `fixtures/role-claim-known.json` | data |
| Drill | `fixtures/role-claim-drill.json` (must exit 1) | data |

An adapter answers two questions only:
1. **Where are claims?** Every table that assigns a role: the core entry's own `role`, any secondary role
   list, and every slot table that implies a role (lair boss → boss, gatekeeper → npc, elite pool → elite …).
   A new slot table added later must be added here — otherwise the gate is blind to it.
2. **Which roles are one kind?** Refinements share a kind (`npc_god` is an `npc`). Unknown roles are their own
   kind, so a typo never merges silently.

## Gate behaviour
- New conflict / changed conflict / healed conflict (baseline not shrunk) / new dangling claim → exit 1.
- Known conflicts are ticketed findings, printed every run — the baseline is a ratchet, never an allowance.
- Brief stage: a brief's `role-claims` block is checked against the shipped claims before any build; a
  collision blocks the brief, not the build. A brief without the block is blocked.

## Night Hunt commands (`app/`)
    npm run gate:roles            # repo play/ (deploy bytes on this branch)
    npm run gate:roles:live       # https://nighthunt.dawnstudio.app/play/
    npm run drill:roles           # dual-role fixture — MUST exit 1
    npm run brief:roles -- <brief.md> [--url …]
    npm test                      # spec + adapter unit tests (test/role-claim.test.mjs)
`gate:client` also runs the seam on the built client.
