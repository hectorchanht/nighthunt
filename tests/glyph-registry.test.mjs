// Every sign the game names, in the page or in the code, is drawn by the shared Dawn Glyph Lib; the game holds no icon of its own (conv-484/485).
// An id the lib lacks does not fail on screen: iconSvg() silently draws the jade shard instead, so the tab or warning lies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playSrc } from './lib/play-src.mjs'

const html = playSrc('index.html'), a = playSrc('nh-a.js'), code = a + playSrc('nh-b.js') + playSrc('nh-c.js')
const used = [...new Set([...html.matchAll(/data-icon="([^"]+)"/g)].map(m => m[1]))]
const SIGN_ID = new Function(a.match(/const SIGN_ID = \{.*?\};/)[0] + 'return SIGN_ID')()
const lib = { exports: {} }, src = await (await fetch('https://dawnstudio.app/lib/dawn-glyph/v1/dawn-glyph.js', { signal: AbortSignal.timeout(15000) })).text()
new Function('module', 'exports', src)(lib, lib.exports)
const undrawn = ids => [...new Set(ids)].filter(id => !lib.exports.has(SIGN_ID[id] || id))

test('the game holds no icon table of its own', () => {
  assert.doesNotMatch(code, /ICON_PATHS|iconPath2D/)
  assert.deepEqual(Object.keys(SIGN_ID).filter(id => lib.exports.has(id)), [], 'an id the lib has needs no second name')
})

test('every data-icon id is drawn by the lib', () => {
  assert.ok(used.length > 25, `only ${used.length} ids found`)
  assert.deepEqual(undrawn(used), [])
})

test('every icon id written in the code is drawn by the lib', () => {
  const ids = [...code.matchAll(/(?:iconSvg|signHtml\([^()]*,\s*\d+,\s*)\(?["']([\w-]+)["']/g)].map(m => m[1])
  ids.push(...[...code.matchAll(/\/[iu]*,"([a-z][\w-]*)"\]/g)].map(m => m[1])) // SIGN_RULES rows
  ids.push(...[...code.match(/const IMPACT_ICON = \{([^}]*)\}/)[1].matchAll(/:"([\w-]+)"/g)].map(m => m[1]))
  ids.push(...[...code.matchAll(/openTextSheet\([^\n]*?,"([a-z][\w-]*)",/g)].map(m => m[1]))
  assert.ok(ids.length > 50, `only ${ids.length} ids found`)
  assert.deepEqual(undrawn(ids), [])
})
