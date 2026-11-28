// Import scanner for the boundary checker. Works on whole files, so multi-line imports,
// `export … from` and dynamic `import()` are all seen. Zero dependencies on purpose: TS 7 has no
// stable JS API, so tools built on it are fragile.

/**
 * Replaces comments with spaces (newlines kept, so offsets and line numbers stay valid).
 * String and template literals are skipped over, so `'//'` inside a string is not a comment.
 */
export function stripComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && src[i] !== '\n') {
        out += ' ';
        i++;
      }
    } else if (c === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
    } else if (c === "'" || c === '"' || c === '`') {
      const quote = c;
      out += c;
      i++;
      while (i < n && src[i] !== quote) {
        if (src[i] === '\\') {
          out += src[i] + (src[i + 1] ?? '');
          i += 2;
          continue;
        }
        if (quote !== '`' && src[i] === '\n') break; // unterminated: stop at the line end
        out += src[i];
        i++;
      }
      if (i < n) {
        out += src[i];
        i++;
      }
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const STATIC_RE =
  /(?<![\w$.])(import|export)(\s+type)?\s+([\w$*{}\s,]*?)\s*from\s*(['"])([^'"\n]+)\4/g;
const SIDE_EFFECT_RE = /(?<![\w$.])import\s*(['"])([^'"\n]+)\1/g;
const DYNAMIC_RE = /(?<![\w$.])import\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g;

const lineAt = (src, index) => {
  let line = 1;
  for (let i = 0; i < index; i++) if (src.charCodeAt(i) === 10) line++;
  return line;
};

/**
 * All module specifiers in a TS/JS source.
 * @returns {{ spec: string, line: number, kind: 'static'|'side-effect'|'dynamic', typeOnly: boolean, clause: string }[]}
 */
export function findImports(source) {
  const src = stripComments(source);
  const out = [];
  for (const m of src.matchAll(STATIC_RE)) {
    const clause = m[3].trim();
    // `import type {…}` / `export type {…}`, or a braces-only clause where every name is `type X`.
    const typeOnly =
      Boolean(m[2]) ||
      (/^\{[\s\S]*\}$/.test(clause) &&
        clause
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .every((s) => s.startsWith('type ')));
    out.push({ spec: m[5], line: lineAt(src, m.index), kind: 'static', typeOnly, clause });
  }
  for (const m of src.matchAll(SIDE_EFFECT_RE)) {
    out.push({
      spec: m[2],
      line: lineAt(src, m.index),
      kind: 'side-effect',
      typeOnly: false,
      clause: '',
    });
  }
  for (const m of src.matchAll(DYNAMIC_RE)) {
    out.push({
      spec: m[2],
      line: lineAt(src, m.index),
      kind: 'dynamic',
      typeOnly: false,
      clause: '',
    });
  }
  return out.sort((a, b) => a.line - b.line);
}

/** Line numbers where `re` matches outside comments. */
export function findCode(source, re) {
  const src = stripComments(source);
  const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  return [...src.matchAll(global)].map((m) => lineAt(src, m.index));
}
