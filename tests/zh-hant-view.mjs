// The zh-Hant view of play/index.html: the page's Chinese text with Japanese blanked out
// (same length, newlines kept, so indexes and line numbers map 1:1 onto the source).
// Japanese is out of zh-Hant scope — 体 残 黄 温 静 are correct shinjitai there:
//   1. the whole expression after a ja key (ja: / "ja":) or a ja branch (==="ja") [return]) — a
//      string, a {…} dictionary, or a "…"+expr+"…" concatenation — up to its top-level , ; ) ] }
//   2. any string/text segment (between quotes, backticks, < > or newline) that carries kana or
//      hangul (ko text; the lib also skips a whole line that holds kana/hangul, which would hide
//      the Chinese strings sharing that line);
//   3. any source line whose CJK text is Japanese (kana >= 15% of kana+hanzi) AND that carries no
//      zh key (zh: / zht: / "zh":) — catches HTML fragments like '<b>静格（A2）</b>' inside a Japanese
//      help panel, while a mixed line { zh:"…", ja:"…" } keeps its Chinese strings in view.
// Shared by tests/zh-leak.test.mjs (the gate) and tools/zh-hant-fix.mjs (the fixer): one view.
const KANA = /[ぁ-ゟァ-ヺー-ヿ]/; // kana, not the shared ・ (U+30FB)
const KANA_G = /[ぁ-ゟァ-ヺー-ヿ]/g;
const HANZI_G = /[㐀-鿿]/g;
const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;
const DELIM = /["'`<>\n]/;
const JA_LINE = 0.15;
const ZH_KEY = /(?:\bzh\w*|"zh\w*")\s*:/;

const JA_START = /(?:\bja|"ja"|'ja')\s*:\s*|===?\s*["']ja["']\s*\)\s*(?:return\b\s*)?/g;

/** End index of the JS expression starting at i: skips string literals, stops at a top-level , ; ) ] } */
function exprEnd(src, i) {
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
    } else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { if (depth === 0) return i; depth--; }
    else if ((c === ',' || c === ';') && depth === 0) return i;
  }
  return i;
}

export function chineseOnly(src) {
  const out = src.split('');
  const blank = (a, b) => { for (let i = a; i < b; i++) if (out[i] !== '\n') out[i] = ' '; };
  for (const m of src.matchAll(JA_START)) blank(m.index, exprEnd(src, m.index + m[0].length));
  let a = 0;
  for (let i = 0; i <= src.length; i++) {
    if (i === src.length || DELIM.test(src[i])) { if (KANA.test(src.slice(a, i)) || HANGUL.test(src.slice(a, i))) blank(a, i); a = i + 1; }
  }
  let ls = 0;
  for (const line of src.split('\n')) {
    const k = (line.match(KANA_G) || []).length;
    if (k && !ZH_KEY.test(line) && k / (k + (line.match(HANZI_G) || []).length) >= JA_LINE) blank(ls, ls + line.length);
    ls += line.length + 1;
  }
  return out.join('');
}
