import type { GameId } from '../game';
import { anyOf, type BuiltSearch, buildSearch, escapeTerm, type SearchTerm } from './search';

// Free-form search terms.

/** `and` = must match, `or` = at least one of the `or` terms, `not` = must not match. */
export type TermOp = 'and' | 'or' | 'not';

export interface CustomTerm {
  text: string;
  op: TermOp;
  /** true = `text` is a regex fragment; false = literal text (regex specials escaped). */
  regex: boolean;
}

export interface PatternIssue {
  level: 'error' | 'warning';
  message: string;
}

/**
 * Regex features the game's matcher probably does not support. Confirmed in game so far:
 * `.`, `\w`, `[]`, `()`, `{n}`, `|`. veiset's tool ships lookahead, so it is not listed.
 */
const UNSUPPORTED: readonly [RegExp, string][] = [
  [/\\[1-9]/, 'Back-references (\\1) are probably not supported.'],
  [/\(\?</, 'Named groups / lookbehind (?<…) are probably not supported.'],
  [/\\b|\\B/, 'Word boundaries (\\b) are probably not supported.'],
  [/[*+?}]\?/, 'Lazy quantifiers (*?, +?) are probably not supported.'],
];

/** Problems with one regex fragment: errors make it unusable, warnings may not work in game. */
export function checkPattern(pattern: string): PatternIssue[] {
  const issues: PatternIssue[] = [];
  if (pattern.includes('"')) {
    issues.push({ level: 'error', message: 'A double quote (") cannot be used in the search.' });
  }
  try {
    new RegExp(pattern);
  } catch {
    issues.push({ level: 'error', message: 'Not a valid regex (check brackets and escapes).' });
  }
  for (const [re, message] of UNSUPPORTED) {
    if (re.test(pattern)) issues.push({ level: 'warning', message });
  }
  return issues;
}

export interface CustomSearch extends BuiltSearch {
  /** Issues per input term (same order as `terms`); terms with errors are left out. */
  issues: PatternIssue[][];
}

/** AND terms stay separate, OR terms become one alternation, NOT terms one `"!a|b"` term. */
export function buildCustomSearch(terms: readonly CustomTerm[], game: GameId): CustomSearch {
  const and: string[] = [];
  const or: string[] = [];
  const not: string[] = [];
  const issues = terms.map((t) => {
    const text = t.text.trim();
    if (!text) return [];
    const pattern = t.regex ? text : escapeTerm(text);
    const found = checkPattern(pattern);
    if (found.some((i) => i.level === 'error')) return found;
    ({ and, or, not })[t.op].push(pattern);
    return found;
  });
  // A single OR term acts like an AND term.
  const out: SearchTerm[] = and.map((pattern) => ({ pattern }));
  const alt = anyOf(or);
  if (alt) out.push({ pattern: alt });
  const neg = anyOf(not);
  if (neg) out.push({ pattern: neg, negate: true });
  return { ...buildSearch(out, game), issues };
}
