// node tools/nh-fx/build.mjs — bundles entry.js + vendored pixelfx into play/nh-fx.js
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const p = f => fileURLToPath(new URL(f, import.meta.url))
execFileSync('npx', ['--yes', 'esbuild@0.25.12', p('./entry.js'), '--bundle', '--minify', '--format=iife', '--target=es2020', '--charset=utf8',
  '--banner:js=/* Night Hunt lair fx. Contains pixelfx (https://github.com/patch-gg/pixelfx @5294518), MIT License - see tools/nh-fx/vendor/pixelfx/LICENSE and NOTICE.md. Built by tools/nh-fx/build.mjs */',
  '--outfile=' + p('../../play/nh-fx.js')], { stdio: 'inherit' })
