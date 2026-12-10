// Preview deploy (step 3): copy the built client into ../next/ so the git-connected Pages project
// serves it on the branch preview — https://svelte-mvp.nighthunt.pages.dev/next/ — while main and
// nighthunt.dawnstudio.app stay on the prototype. Refuses a dist whose engine is not the engine in
// the current play/index.html (stale build = silent divergence).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { splitPrototype } from './host-proto.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const dist = path.join(APP, 'dist'), out = path.join(REPO, 'next')
const build = JSON.parse(fs.readFileSync(path.join(dist, 'build.json'), 'utf8'))
const want = crypto.createHash('md5').update(splitPrototype(fs.readFileSync(path.join(REPO, 'play/index.html'), 'utf8')).engine.body).digest('hex')
if (build.engineMd5 !== want) { console.error('preview: dist engine ' + build.engineMd5 + ' ≠ play/index.html engine ' + want + ' — run npm run build'); process.exit(1) }
fs.rmSync(out, { recursive: true, force: true })
fs.cpSync(dist, out, { recursive: true })
console.log('preview: next/ ← dist (' + build.buildId + ')')
