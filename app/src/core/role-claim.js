// Identity uniqueness gate (Fleet Expansion A31) — reusable spec, game-agnostic.
//
// Rule: one core ID = one role ("一怪一角"). A *claim* is any place in the data that says what an ID is
// (its own role field, a secondary roles list, a slot in another table such as a lair boss or a gate
// keeper …). Claims on the same ID must all resolve to the same role *kind*; two kinds on one ID is a
// conflict and fails the gate, naming the ID and both claims.
//
// Nothing here knows Night Hunt. A game supplies:
//   ids     every ID in its monster/character core
//   claims  [{ id, role, where }] gathered from every table that assigns a role (adapter's job)
//   kindOf  role → kind (roles that are refinements of one another share a kind, e.g. npc / npc_god)
// Pure ES2019, no imports, no closures over module scope.

/** @typedef {{ id: string, role: string, where: string }} Claim */

export function roleClaimAudit ({ ids, claims, kindOf }) {
  const kind = typeof kindOf === 'function' ? kindOf : r => r
  const idSet = new Set(ids)
  const byId = new Map()
  const dangling = []
  for (const c of claims) {
    if (!c || typeof c.id !== 'string' || typeof c.role !== 'string' || !c.role) throw new Error('malformed claim: ' + JSON.stringify(c))
    if (!idSet.has(c.id)) { dangling.push(c.id + ': ' + c.role + ' @ ' + c.where); continue }
    if (!byId.has(c.id)) byId.set(c.id, [])
    byId.get(c.id).push(c)
  }
  const conflicts = []
  for (const [id, list] of byId) {
    const kinds = {}
    for (const c of list) { const k = kind(c.role); (kinds[k] = kinds[k] || []).push(c.role + ' @ ' + c.where) }
    if (Object.keys(kinds).length > 1) conflicts.push({ id, kinds: sortKeys(kinds) })
  }
  conflicts.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const unclaimed = ids.filter(id => !byId.has(id))
  return { ids: ids.length, claims: claims.length, claimed: byId.size, unclaimed, dangling: dangling.sort(), conflicts }
}

/** One human line per conflict: the ID and every competing claim, grouped by kind. */
export function formatConflict (c) {
  return c.id + ' — ' + Object.entries(c.kinds).map(([k, w]) => k + ' [' + w.join('; ') + ']').join(' ≠ ')
}

/**
 * Ratchet against a recorded baseline of known (ticketed) conflicts.
 * Fails on: a new conflict, a known conflict whose claims changed, a known conflict that healed (shrink the
 * baseline in the same change), and new dangling claims. Known conflicts stay visible as findings.
 */
export function compareToBaseline (report, baseline) {
  const known = new Map((baseline.conflicts || []).map(c => [c.id, c]))
  const seen = new Map(report.conflicts.map(c => [c.id, c]))
  const fail = []
  for (const c of report.conflicts) {
    const k = known.get(c.id)
    if (!k) fail.push('NEW role conflict: ' + formatConflict(c))
    else if (JSON.stringify(sortKeys(k.kinds)) !== JSON.stringify(c.kinds)) fail.push('CHANGED role conflict: ' + formatConflict(c) + ' (baseline: ' + formatConflict(k) + ')')
  }
  for (const k of known.values()) if (!seen.has(k.id)) fail.push('HEALED (remove from baseline): ' + k.id)
  const knownDangling = new Set(baseline.dangling || [])
  for (const d of report.dangling) if (!knownDangling.has(d)) fail.push('NEW dangling claim (ID not in core): ' + d)
  for (const d of knownDangling) if (!report.dangling.includes(d)) fail.push('HEALED dangling (remove from baseline): ' + d)
  return { ok: fail.length === 0, fail, known: report.conflicts.filter(c => known.has(c.id)) }
}

/**
 * Brief-stage gate: a content brief proposes [{ id, role }] for new monsters / NPCs before any build.
 * Blocks when a proposed ID already holds a different kind, or the brief itself claims one ID twice
 * with different kinds. Proposing an existing ID with the same kind is fine (no new identity).
 */
export function briefClaimCheck ({ ids, claims, kindOf, proposals }) {
  const kind = typeof kindOf === 'function' ? kindOf : r => r
  const existing = new Map()
  for (const c of claims) { if (!existing.has(c.id)) existing.set(c.id, []); existing.get(c.id).push(c) }
  const block = []
  const inBrief = new Map()
  for (const p of proposals) {
    if (!p || !p.id || !p.role) { block.push('malformed role-claim line: ' + JSON.stringify(p)); continue }
    const k = kind(p.role)
    const prev = inBrief.get(p.id)
    if (prev && prev.k !== k) block.push(p.id + ' — brief claims it twice: ' + prev.role + ' (' + prev.k + ') ≠ ' + p.role + ' (' + k + ')')
    if (!prev) inBrief.set(p.id, { role: p.role, k })
    for (const c of existing.get(p.id) || []) {
      if (kind(c.role) !== k) block.push(p.id + ' — brief claims ' + p.role + ' (' + k + ') but it already is ' + c.role + ' (' + kind(c.role) + ') @ ' + c.where)
    }
  }
  const fresh = proposals.filter(p => p && p.id && !ids.includes(p.id)).map(p => p.id)
  return { ok: block.length === 0, block, fresh }
}

/** Parse the ```role-claims fenced block of a brief: one `id: role` per line, `#` comments allowed. */
export function parseBriefClaims (markdown) {
  const m = /```role-claims[^\n]*\n([\s\S]*?)```/.exec(markdown)
  if (!m) return null
  const out = []
  for (const raw of m[1].split('\n')) {
    const line = raw.replace(/#.*/, '').trim()
    if (!line) continue
    const mm = /^([A-Za-z0-9_\-]+)\s*:\s*([A-Za-z0-9_\-]+)$/.exec(line)
    out.push(mm ? { id: mm[1], role: mm[2] } : { id: null, role: null, raw: line })
  }
  return out
}

function sortKeys (o) { const r = {}; for (const k of Object.keys(o).sort()) r[k] = o[k].slice().sort(); return r }
