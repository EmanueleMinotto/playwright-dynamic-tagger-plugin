import fs from 'node:fs';
import { lineColToOffset, findCallOpenParen, parseArguments } from './source-modifier/parser.js';
import { updateTagsInOptionsObject, formatTagArray } from './source-modifier/updater.js';

export { lineColToOffset, findCallOpenParen, parseArguments } from './source-modifier/parser.js';

/**
 * Apply tag updates to a source string for the test at `line`/`col`.
 *
 * `newTags` should be the full prefixed tag strings (e.g. `['@auto:slow']`).
 * `prefix` is used to identify which existing tags are managed (e.g. `'@auto'`).
 *
 * Returns the updated source, or the original source if nothing changed.
 */
export function applyTagUpdate(
  source: string,
  line: number,
  col: number,
  newTags: string[],
  prefix: string,
): string {
  const startOffset = lineColToOffset(source, line, col);
  const openParen = findCallOpenParen(source, startOffset);
  const args = parseArguments(source, openParen);

  if (args.length < 2) return source;

  const arg1Text = source.slice(args[1].start, args[1].end).trim();
  const isFunctionArg = /^(async\s*[({]|async\s+function|\([^)]*\)\s*=>|function\s*[({(])/.test(arg1Text);

  if (isFunctionArg) {
    if (newTags.length === 0) return source;
    const tagStr = formatTagArray(newTags);
    const leading = source.slice(args[1].start, args[1].end).length -
      source.slice(args[1].start, args[1].end).trimStart().length;
    const insertPos = args[1].start + leading;
    return source.slice(0, insertPos) + `{ tag: ${tagStr} }, ` + source.slice(insertPos);
  }

  return applyOptionsUpdate(source, line, col, args, newTags, prefix);
}

function applyOptionsUpdate(
  source: string,
  line: number,
  col: number,
  args: ReturnType<typeof parseArguments>,
  newTags: string[],
  prefix: string,
): string {
  const result = updateTagsInOptionsObject(source, args[1], newTags, prefix);

  if (!result.objectEmpty) return result.source;

  const updated = result.source;
  const newOpenParen = findCallOpenParen(updated, lineColToOffset(updated, line, col));
  const newArgs = parseArguments(updated, newOpenParen);
  if (newArgs.length < 2) return updated;

  const before = updated.slice(0, newArgs[1].start);
  const after = updated.slice(newArgs[1].end);
  const trailingComma = before.match(/,\s*$/);
  const leadingComma = after.match(/^\s*,\s*/);
  if (trailingComma) return before.slice(0, before.length - trailingComma[0].length) + after;
  if (leadingComma) return before + after.slice(leadingComma[0].length);
  return updated;
}

/**
 * Read `filePath`, apply tag updates for the test at `line`/`col`, and write
 * back atomically using a temp file + rename.
 *
 * `fullTags` must be the complete prefixed tag strings (e.g. `['@auto:slow']`).
 */
export function updateTestTags(
  filePath: string,
  line: number,
  col: number,
  fullTags: string[],
  prefix: string,
): void {
  const source = fs.readFileSync(filePath, 'utf-8');
  const updated = applyTagUpdate(source, line, col, fullTags, prefix);
  if (updated === source) return;

  const tmp = `${filePath}.pw-tagger-tmp`;
  fs.writeFileSync(tmp, updated, 'utf-8');
  fs.renameSync(tmp, filePath);
}
