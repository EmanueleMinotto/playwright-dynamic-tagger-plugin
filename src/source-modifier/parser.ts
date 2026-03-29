/** A contiguous region in a source string (character offsets, end exclusive). */
export interface Region {
  start: number;
  end: number;
}

/**
 * Convert a 1-based line/column pair to a 0-based character offset in `source`.
 * Handles both LF and CRLF line endings.
 */
export function lineColToOffset(source: string, line: number, col: number): number {
  let offset = 0;
  let currentLine = 1;
  for (let i = 0; i < source.length; i++) {
    if (currentLine === line) {
      return offset + (col - 1);
    }
    if (source[i] === '\n') {
      currentLine++;
      offset = i + 1;
    }
  }
  return offset + (col - 1);
}

/**
 * Scan forward from `start` to find the opening `(` of a test call.
 * Skips over the identifier and any chained `.only` / `.skip` / `.fixme` etc.
 */
export function findCallOpenParen(source: string, start: number): number {
  for (let i = start; i < source.length; i++) {
    if (source[i] === '(') return i;
  }
  throw new Error(`Could not find opening '(' from offset ${start}`);
}

/** Advance `i` past a single-quoted or double-quoted string. Returns new index. */
function skipQuotedString(source: string, startAt: number, quote: string): number {
  let i = startAt;
  while (i < source.length) {
    if (source[i] === '\\') { i += 2; continue; }
    if (source[i] === quote) return i + 1;
    i++;
  }
  return i;
}

/** Advance `i` past a `${...}` interpolation block inside a template literal. */
function skipTemplateLiteralInterpolation(source: string, startAt: number): number {
  let i = startAt;
  let depth = 1;
  while (i < source.length && depth > 0) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') depth--;
    i++;
  }
  return i;
}

function isInterpolationStart(source: string, i: number): boolean {
  return source[i] === '$' && source[i + 1] === '{';
}

/** Advance `i` past a template literal (backtick string). Returns new index. */
function skipTemplateLiteral(source: string, startAt: number): number {
  let i = startAt;
  while (i < source.length) {
    if (source[i] === '\\') { i += 2; continue; }
    if (source[i] === '`') return i + 1;
    if (isInterpolationStart(source, i)) {
      i = skipTemplateLiteralInterpolation(source, i + 2);
      continue;
    }
    i++;
  }
  return i;
}

const OPEN_BRACKETS = new Set(['(', '[', '{']);
const CLOSE_BRACKETS = new Set([')', ']', '}']);

function isQuoteChar(ch: string): boolean {
  return ch === "'" || ch === '"';
}

interface AdvanceResult {
  depth: number;
  argStart: number;
  i: number;
  done: boolean;
}

function advanceClose(i: number, depth: number, argStart: number, args: Region[]): AdvanceResult {
  const newDepth = depth - 1;
  if (newDepth === 0) {
    args.push({ start: argStart, end: i });
    return { depth: newDepth, argStart, i: i + 1, done: true };
  }
  return { depth: newDepth, argStart, i: i + 1, done: false };
}

function advanceBracketOrComma(
  ch: string, i: number, depth: number, argStart: number, args: Region[],
): AdvanceResult {
  if (OPEN_BRACKETS.has(ch)) return { depth: depth + 1, argStart, i: i + 1, done: false };
  if (CLOSE_BRACKETS.has(ch)) return advanceClose(i, depth, argStart, args);
  if (ch === ',' && depth === 1) {
    args.push({ start: argStart, end: i });
    return { depth, argStart: i + 1, i: i + 1, done: false };
  }
  return { depth, argStart, i: i + 1, done: false };
}

function advanceParser(
  source: string, i: number, depth: number, argStart: number, args: Region[],
): AdvanceResult {
  const ch = source[i];
  if (isQuoteChar(ch)) return { depth, argStart, i: skipQuotedString(source, i + 1, ch), done: false };
  if (ch === '`') return { depth, argStart, i: skipTemplateLiteral(source, i + 1), done: false };
  return advanceBracketOrComma(ch, i, depth, argStart, args);
}

/**
 * Parse the top-level argument regions of a call expression.
 * `parenPos` must point to the opening `(` of the call.
 * Returns an array of `{start, end}` regions (inclusive of surrounding whitespace).
 *
 * Handles nested `()`, `[]`, `{}`, single-quoted, double-quoted, and
 * template-literal strings (including `${...}` interpolations).
 */
export function parseArguments(source: string, parenPos: number): Region[] {
  const args: Region[] = [];
  let depth = 1;
  let argStart = parenPos + 1;
  let i = parenPos + 1;

  while (i < source.length && depth > 0) {
    const next = advanceParser(source, i, depth, argStart, args);
    depth = next.depth;
    argStart = next.argStart;
    i = next.i;
    if (next.done) break;
  }

  return args;
}
