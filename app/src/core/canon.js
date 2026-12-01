// Canonical serializer shared by the Node side and the prototype page (it is injected there via
// toString, so it must stay self-contained, plain ES2019, no imports, no closures over module scope).
// Functions serialize as their verbatim source; non-JSON numbers and undefined get explicit tokens,
// so "零改數值" comparisons see every difference JSON.stringify would hide.
export function canonSerialize (value) {
  const stack = []
  function walk (v) {
    if (v === undefined) return '"∅undef"'
    if (v === null) return 'null'
    const t = typeof v
    if (t === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? '"∅-0"' : String(v)) : '"∅' + String(v) + '"'
    if (t === 'string') return JSON.stringify(v)
    if (t === 'boolean') return String(v)
    if (t === 'bigint') return '"∅big' + String(v) + '"'
    if (t === 'symbol') return '"∅sym"'
    if (t === 'function') return '{"ƒ":' + JSON.stringify(Function.prototype.toString.call(v)) + '}'
    if (stack.indexOf(v) >= 0) return '"∅cycle"'
    stack.push(v)
    let out
    if (Array.isArray(v)) out = '[' + v.map(walk).join(',') + ']'
    else if (v instanceof Map) out = '{"∅map":' + walk(Array.from(v.entries())) + '}'
    else if (v instanceof Set) out = '{"∅set":' + walk(Array.from(v.values())) + '}'
    else if (v instanceof RegExp) out = '{"∅re":' + JSON.stringify(String(v)) + '}'
    else if (typeof v.nodeType === 'number' || (typeof v.getContext === 'function')) out = '"∅host"'
    else {
      const proto = Object.getPrototypeOf(v)
      if (proto !== Object.prototype && proto !== null) out = '"∅inst:' + ((proto.constructor && proto.constructor.name) || '?') + '"'
      else out = '{' + Object.keys(v).map(k => JSON.stringify(k) + ':' + walk(v[k])).join(',') + '}'
    }
    stack.pop()
    return out
  }
  return walk(value)
}

// FNV-1a 32-bit over UTF-16 code units, hex — identical in page and Node, no crypto needed.
export function fnv (s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return ('0000000' + h.toString(16)).slice(-8) + ':' + s.length
}
