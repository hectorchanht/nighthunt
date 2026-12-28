// Builds icon-512-maskable.png from icon-512.png: node tools/app-icon.mjs
// The art is scaled to 80% so the bronze ring stays inside the maskable safe zone (a circle of 40% radius), and the
// stone field is mirrored outwards to the icon's edge. A black frame around it shows as a square in a circle crop (T38).
// No dependencies: 8-bit RGB PNG in and out.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

export function decode (buf) {
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), idat = []
  if (buf[24] !== 8 || buf[25] !== 2 || buf[28]) throw new Error('want an 8-bit RGB PNG, not interlaced')
  for (let o = 8; o < buf.length; o += 12 + buf.readUInt32BE(o)) {
    if (buf.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + buf.readUInt32BE(o)))
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * 3, px = Buffer.alloc(row * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)]
    for (let x = 0; x < row; x++) {
      const a = x > 2 ? px[y * row + x - 3] : 0, b = y ? px[(y - 1) * row + x] : 0, c = y && x > 2 ? px[(y - 1) * row + x - 3] : 0
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      const add = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]
      px[y * row + x] = raw[y * (row + 1) + 1 + x] + add
    }
  }
  return { w, h, px }
}

function encode ({ w, h, px }) {
  const row = w * 3, raw = Buffer.alloc((row + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (row + 1)] = 2 // "up" filter
    for (let x = 0; x < row; x++) raw[y * (row + 1) + 1 + x] = px[y * row + x] - (y ? px[(y - 1) * row + x] : 0)
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

const SCALE = 0.8
const STONE = 48 // px of plain stone between the art's edge and the ring in icon-512.png
export function maskable (src) {
  const n = src.w, margin = n * (1 - SCALE) / 2, px = Buffer.alloc(n * n * 3)
  // where output pixel i reads from in the source; outside the art, step back in over the stone only
  const from = i => {
    const p = i + 0.5
    const d = Math.max(margin - p, p - (n - margin))
    if (d <= 0) return (p - margin) / SCALE
    const back = d * STONE / margin
    return p < margin ? back : n - back
  }
  const R = 0.5 / SCALE // average over the source area one output pixel covers
  const taps = i => {
    const c = from(i), out = []
    for (let k = Math.max(0, Math.floor(c - R)); k <= Math.min(n - 1, Math.floor(c + R)); k++) {
      const share = Math.min(k + 1, c + R) - Math.max(k, c - R)
      if (share > 0) out.push([k, share])
    }
    const sum = out.reduce((s, t) => s + t[1], 0)
    return out.map(([k, s]) => [k, s / sum])
  }
  const all = Array.from({ length: n }, (_, i) => taps(i))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let ch = 0; ch < 3; ch++) {
    let v = 0
    for (const [sy, wy] of all[y]) for (const [sx, wx] of all[x]) v += src.px[(sy * n + sx) * 3 + ch] * wy * wx
    px[(y * n + x) * 3 + ch] = Math.round(v)
  }
  return { w: n, h: n, px }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
  fs.writeFileSync(path.join(root, 'icon-512-maskable.png'), encode(maskable(decode(fs.readFileSync(path.join(root, 'icon-512.png'))))))
}
