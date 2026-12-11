// A31 brief-stage gate: check a content brief's ```role-claims block against the shipped engine's claims,
// BEFORE any build. Exit 1 blocks the brief and names the ID, the claimed role and the role it already holds.
//   node tools/role-claim-brief.mjs <brief.md> [--url https://…/play/ | --html file | --root … --path …]
// Template: docs/content-brief-template.md (the role-claims block is mandatory; a brief without it is blocked).
import fs from 'node:fs'
import path from 'node:path'
import { collectClaims } from './role-claim-seam.mjs'
import { briefClaimCheck, parseBriefClaims } from '../src/core/role-claim.js'
import { nightHuntKindOf } from '../src/core/role-claim.nighthunt.js'

const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const brief = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && !(i > 0 && all[i - 1].startsWith('--')))
if (!brief) { console.error('usage: role-claim-brief.mjs <brief.md> [--url …]'); process.exit(2) }
const proposals = parseBriefClaims(fs.readFileSync(path.resolve(brief), 'utf8'))
if (!proposals || !proposals.length) { console.error('brief BLOCKED — no ```role-claims block (see docs/content-brief-template.md)'); process.exit(1) }
const data = await collectClaims({ url: arg('--url'), html: arg('--html'), root: arg('--root'), pagePath: arg('--path') })
const r = briefClaimCheck({ ids: data.ids, claims: data.claims, kindOf: nightHuntKindOf, proposals })
console.log(`brief ${brief} vs ${data.source}${data.md5 ? ' (md5 ' + data.md5 + ')' : ''}: ${proposals.length} claims, ${r.fresh.length} new IDs`)
if (!r.ok) { console.error('brief BLOCKED — one core ID, one role\n- ' + r.block.join('\n- ')); process.exit(1) }
console.log('brief role claims: clear')
