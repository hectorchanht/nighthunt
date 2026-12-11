// Night Hunt adapter for the A31 identity uniqueness gate (spec: ./role-claim.js).
// Everything game-specific lives here: where claims come from, and which roles are one kind.

// Roles in MONSTER_CORE (WAVE-234: roster 1596, elite 466, npc_god 287, boss_lair 225, npc 185, sacred 5,
// monster 2, boss_world 1). Refinements of one identity share a kind: npc_god is an npc; boss_world and
// boss_lair are both bosses; `monster` is the older spelling of a roster monster.
export const NIGHTHUNT_ROLE_KINDS = {
  npc: 'npc', npc_god: 'npc',
  roster: 'roster', monster: 'roster',
  elite: 'elite',
  boss_lair: 'boss', boss_world: 'boss',
  sacred: 'sacred',
}
// An unknown role is its own kind (so a typo never silently merges with a real role).
export const nightHuntKindOf = role => NIGHTHUNT_ROLE_KINDS[role] || role

// Claim sources. Runs INSIDE the engine page (injected via toString), so it must stay self-contained:
// it reads the engine's own globals after boot and returns plain data.
//   MONSTER_CORE[id].role        the ID's own role
//   MONSTER_CORE[id].roles[]     secondary role list (each entry is a claim)
//   LAIRS[].boss                 a lair boss → boss_lair
//   LAIRS[].keeper               a lair gatekeeper → npc (the Belye case: a keeper must never also fight)
export function collectNightHuntClaims () {
  /* global MONSTER_CORE, LAIRS */
  const core = MONSTER_CORE
  const ids = Object.keys(core)
  const claims = []
  for (const id of ids) {
    const m = core[id]
    if (typeof m.role === 'string' && m.role) claims.push({ id, role: m.role, where: 'MONSTER_CORE.' + id + '.role' })
    if (Array.isArray(m.roles)) m.roles.forEach((r, i) => claims.push({ id, role: String(r), where: 'MONSTER_CORE.' + id + '.roles[' + i + ']' }))
  }
  const lairs = typeof LAIRS !== 'undefined' && Array.isArray(LAIRS) ? LAIRS : []
  for (const l of lairs) {
    if (l.boss) claims.push({ id: String(l.boss), role: 'boss_lair', where: 'LAIRS.' + l.id + '.boss' })
    if (l.keeper) claims.push({ id: String(l.keeper), role: 'npc', where: 'LAIRS.' + l.id + '.keeper' })
  }
  return { ids, claims, lairs: lairs.length }
}

// Drill / fixture injection (runs in the page before collection): adds core entries and lair rows.
export function applyRoleClaimFixture (fx) {
  /* global MONSTER_CORE, LAIRS */
  for (const [id, entry] of Object.entries(fx.core || {})) MONSTER_CORE[id] = Object.assign({}, MONSTER_CORE[id] || {}, entry)
  for (const l of fx.lairs || []) LAIRS.push(l)
  return true
}
