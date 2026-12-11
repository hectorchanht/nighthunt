// A31 identity uniqueness gate (Chrome half): one core ID = one role kind, checked on the shipped engine.
//   node tools/role-claim-seam.mjs                          repo ../play/ (the deploy bytes on this branch)
//   node tools/role-claim-seam.mjs --html <file.html>       any engine file (e.g. `git show origin/main:play/index.html`)
//   node tools/role-claim-seam.mjs --url https://…/play/    a deployed engine (live)
//   node tools/role-claim-seam.mjs --root dist --path '/?nhdebug=1'   the built client
//   … --fixture fixtures/role-claim-drill.json             inject a fixture in-page first (drill: must exit 1)
//   … --record                                             rewrite the known-conflict baseline (ticketed findings only)
// Boots the engine in headless Chrome, collects every role claim from the engine's own globals after boot
// (adapter: src/core/role-claim.nighthunt.js), runs the spec (src/core/role-claim.js) and ratchets against
// fixtures/role-claim-known.json. Exit 1 names the conflicting ID and both roles.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
import { roleClaimAudit, compareToBaseline, formatConflict } from '../src/core/role-claim.js'
import { nightHuntKindOf, collectNightHuntClaims, applyRoleClaimFixture } from '../src/core/role-claim.nighthunt.js'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE = path.join(APP, 'fixtures/role-claim-known.json')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }

export async function collectClaims ({ url, html, root, pagePath, fixture } = {}) {
  let srv = null; let base = url; let tmp = null; let md5 = null
  if (base) md5 = crypto.createHash('md5').update(Buffer.from(await (await fetch(base, { cache: 'no-store' })).arrayBuffer())).digest('hex')
  else {
    if (html) {
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-roles-'))
      fs.copyFileSync(html, path.join(tmp, 'index.html'))
      md5 = crypto.createHash('md5').update(fs.readFileSync(html)).digest('hex')
      srv = await serveDir(tmp); base = srv.url
    } else {
      const r = path.resolve(APP, root || '..')
      srv = await serveDir(r); base = srv.url + (pagePath || 'play/').replace(/^\//, '')
      if (!root) md5 = crypto.createHash('md5').update(fs.readFileSync(path.join(r, 'play/index.html'))).digest('hex')
    }
  }
  const page = await openPage(base)
  try {
    await page.waitFor('document.readyState === "complete" && typeof MONSTER_CORE === "object" && typeof LAIRS !== "undefined"', 180000)
    if (fixture) await page.evaluate('(' + applyRoleClaimFixture.toString() + ')(' + JSON.stringify(fixture) + ')')
    const data = await page.evaluate('(' + collectNightHuntClaims.toString() + ')()')
    return { ...data, source: url || html || base, md5 }
  } finally { await page.close(); srv?.close(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fxPath = arg('--fixture')
  const fixture = fxPath ? JSON.parse(fs.readFileSync(path.resolve(fxPath), 'utf8')) : null
  let data
  try { data = await collectClaims({ url: arg('--url'), html: arg('--html'), root: arg('--root'), pagePath: arg('--path'), fixture }) } catch (e) { console.error('role-claim seam: RED — could not collect: ' + (e.message || e)); process.exit(1) }
  const report = roleClaimAudit({ ids: data.ids, claims: data.claims, kindOf: nightHuntKindOf })
  const head = `source ${data.source}${data.md5 ? ' (md5 ' + data.md5 + ')' : ''}${fixture ? ' + fixture ' + fxPath : ''} — ${report.ids} IDs, ${data.lairs} lairs, ${report.claims} claims, ${report.claimed} claimed, ${report.unclaimed.length} unclaimed`
  console.log(head)
  if (process.argv.includes('--record')) {
    fs.writeFileSync(BASELINE, JSON.stringify({ _doc: 'A31 known role conflicts in shipped data — each is a ticketed finding (agent-board todo nighthunt-role-claim-conflicts-2026-12-11), NOT an allowance. The gate fails on any new/changed/healed entry; shrink this file when a conflict is fixed.', recordedFrom: data.source, md5: data.md5, conflicts: report.conflicts, dangling: report.dangling }, null, 2) + '\n')
    console.log(`recorded ${report.conflicts.length} conflicts + ${report.dangling.length} dangling → ${path.relative(APP, BASELINE)}`)
    process.exit(0)
  }
  const baseline = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : { conflicts: [], dangling: [] }
  const cmp = compareToBaseline(report, baseline)
  for (const c of cmp.known) console.log('FINDING (known, ticketed): ' + formatConflict(c))
  for (const d of report.dangling) if ((baseline.dangling || []).includes(d)) console.log('FINDING (known dangling, ticketed): ' + d)
  if (!cmp.ok) { console.error('role-claim seam: RED — one core ID, one role\n- ' + cmp.fail.join('\n- ')); process.exit(1) }
  console.log(`role-claim seam: green — no new role conflict (${cmp.known.length} known, ticketed)`)
  process.exit(0)
}
