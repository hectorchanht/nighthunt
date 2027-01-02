// The real game in a 320x640 Chrome, ready to play. NH_URL=https://… judges a deployed copy instead of this checkout.
import { root } from './play-src.mjs'
import { openPage, serveDir } from './cdp.mjs'

/** → { page, js(body): runs body in the page and returns its JSON value, close() } */
export async function openPlay () {
  const srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  const page = await openPage(srv.url.replace(/\/(play\/)?$/, '') + '/play/', { width: 320, height: 640 })
  const close = async () => { await page.close(); srv.close() }
  try { await page.waitFor('document.readyState==="complete" && window.__nhReady && !!window.DawnGlyph') } catch (err) { await close(); throw err }
  return { page, js: body => page.evaluate(`JSON.stringify((()=>{${body}})()??null)`).then(JSON.parse), close }
}
