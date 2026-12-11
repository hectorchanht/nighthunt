# Night Hunt content brief — template

Copy this file for every content wave that adds or re-casts a monster, NPC, boss or keeper.
The **Role claims** block is mandatory (A31 identity uniqueness gate). Run the brief check before any build:

    cd app && npm run brief:roles -- path/to/your-brief.md          # vs shipped bytes (repo play/)
    cd app && npm run brief:roles -- path/to/your-brief.md --url https://nighthunt.dawnstudio.app/play/

It exits 1 when a claimed ID already holds a different role kind, or the brief claims one ID twice.
A blocked brief is fixed in the brief (pick another ID or another role), never in the build.

---

## Wave
- Wave id / name:
- Tradition / source layer:
- One-line goal:

## Content
| ID | 名 | element | what it does in play |
|----|----|---------|----------------------|
|    |    |         |                      |

## Role claims
One line per ID this wave introduces **or gives a new slot to** (lair boss, lair keeper, elite pool, NPC, …).
`id: role`. Roles: `roster` · `elite` · `boss_lair` · `boss_world` · `npc` · `npc_god` · `sacred`.
Kinds that must never share an ID: npc (npc, npc_god) · roster (roster, monster) · elite · boss (boss_lair, boss_world) · sacred.
A keeper / gatekeeper is `npc` — it never also fights. If one figure needs both a talking form and a fighting
form, that is **two IDs** (e.g. `foo_gate` npc + `foo` elite), each with its own claim.

```role-claims
example_keeper: npc        # replace — lair gatekeeper, never in a combat pool
example_beast: roster      # replace — regular wave monster
```

## Numbers / drops
## Honest flags (living tradition, sources)
## Harness rows this wave adds
