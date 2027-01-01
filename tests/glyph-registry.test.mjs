// Every icon the page names (data-icon) is a registered Dawn glyph that the engine really draws (design lint T23, conv-484/485).
// An id ICON_PATHS lacks does not fail on screen: iconSvg() silently draws the jade shard instead, so the tab or warning lies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playSrc } from './lib/play-src.mjs'

const html = playSrc('index.html'), a = playSrc('nh-a.js'), code = a + playSrc('nh-b.js') + playSrc('nh-c.js')
const used = [...new Set([...html.matchAll(/data-icon="([^"]+)"/g)].map(m => m[1]))]
const i = a.indexOf('const ICON_PATHS = {'), j = a.indexOf('function iconSvg(')
const paths = new Function(a.slice(i, j) + '; return ICON_PATHS')()

test('every data-icon id is drawn by the engine', () => {
  assert.ok(used.length > 25, `only ${used.length} ids found`)
  assert.deepEqual(used.filter(id => !paths[id]), [])
})

test('the settings tab is a toothed gear, not the sun (one shape, one meaning)', () => {
  assert.ok((paths.settings.match(/<path d="([^"]*)"/)[1].match(/L/g) || []).length > 20, 'the gear outline has its teeth')
  assert.ok(/M12 2\.[58]/.test(paths.sun) && !/M12 2\.8v3/.test(paths.settings), 'no loose rays round the hub')
})

test('every icon id written in the code is drawn by the engine', () => {
  const ids = [...code.matchAll(/(?:iconSvg|signHtml\([^()]*,\s*\d+,\s*)\(?["']([\w-]+)["']/g)].map(m => m[1])
  ids.push(...[...code.matchAll(/\/[iu]*,"([a-z][\w-]*)"\]/g)].map(m => m[1])) // SIGN_RULES rows
  ids.push(...[...code.match(/const IMPACT_ICON = \{([^}]*)\}/)[1].matchAll(/:"([\w-]+)"/g)].map(m => m[1]))
  ids.push(...[...code.matchAll(/openTextSheet\([^\n]*?,"([a-z][\w-]*)",/g)].map(m => m[1]))
  assert.ok(ids.length > 50, `only ${ids.length} ids found`)
  assert.deepEqual([...new Set(ids.filter(id => !paths[id]))], [])
})

test('every data-icon id is in the shared Dawn Glyph Lib', async t => {
  // registered in Dawn-Glyph-Dictionary.md only: the jade shard (Hector 2026-12-24: a shard, not the lib's ring) and the lantern
  const DICTIONARY_ONLY = ['gem', 'lantern']
  let src
  try { src = await (await fetch('https://dawnstudio.app/lib/dawn-glyph/v1/dawn-glyph.js', { signal: AbortSignal.timeout(15000) })).text() }
  catch (e) { return t.skip(`lib unreachable: ${e.message}`) }
  const module = { exports: {} }; new Function('module', 'exports', src)(module, module.exports)
  assert.deepEqual(used.filter(id => !module.exports.has(id) && !DICTIONARY_ONLY.includes(id)), [])
})
