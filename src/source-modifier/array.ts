import { parseArguments } from './parser.js';

/**
 * Split an array literal `[a, 'b', C.d]` into the source text of its elements, so that elements
 * which are not string literals (identifiers, member expressions, calls) survive a rewrite.
 */
function splitArrayElements(arrayStr: string): string[] {
  return parseArguments(arrayStr, 0)
    .map(r => arrayStr.slice(r.start, r.end).trim())
    .filter(e => e.length > 0);
}

/**
 * Split the elements of a tag array into the ones to keep verbatim (manual string tags,
 * identifiers, member expressions) and the managed `prefix:` string tags, unquoted.
 */
export function partitionTagElements(arrayStr: string, prefix: string): { kept: string[]; managed: string[] } {
  const isManaged = (e: string): boolean => /^['"][^'"]*['"]$/.test(e) && e.slice(1).startsWith(`${prefix}:`);
  const elements = splitArrayElements(arrayStr);
  return {
    kept: elements.filter(e => !isManaged(e)),
    managed: elements.filter(isManaged).map(e => e.slice(1, -1)),
  };
}
