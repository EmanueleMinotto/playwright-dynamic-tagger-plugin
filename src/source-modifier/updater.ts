import { partitionTagElements } from './array.js';
import type { Region } from './parser.js';

export interface TagUpdateResult {
  source: string;
  tagArrayEmpty: boolean;
  objectEmpty: boolean;
}

/** Parse a `['tag1', 'tag2']` string into an array of tag strings. */
export function parseTagArray(arrayStr: string): string[] {
  const tags: string[] = [];
  const tagRegex = /['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(arrayStr)) !== null) {
    tags.push(m[1]);
  }
  return tags;
}

/** Format an array of tag strings back to source form. */
export function formatTagArray(tags: string[]): string {
  if (tags.length === 0) return '[]';
  return `[${tags.map(t => `'${t}'`).join(', ')}]`;
}

/** Advance past a quoted string segment inside an array literal. */
function skipQuoteInArray(obj: string, startAt: number, q: string): number {
  let i = startAt;
  while (i < obj.length && obj[i] !== q) {
    if (obj[i] === '\\') i++;
    i++;
  }
  return i;
}

function isQuoteChar(ch: string): boolean {
  return ch === "'" || ch === '"';
}

function bracketDelta(ch: string): number {
  if (ch === '[') return 1;
  if (ch === ']') return -1;
  return 0;
}

/** Find the closing `]` offset for the tag array starting at `startPos` within `obj`. */
function findArrayEnd(obj: string, startPos: number): number {
  let bracketDepth = 0;
  for (let i = startPos; i < obj.length; i++) {
    bracketDepth += bracketDelta(obj[i]);
    if (bracketDepth === 0) return i + 1;
    if (isQuoteChar(obj[i])) i = skipQuoteInArray(obj, i + 1, obj[i]);
  }
  return obj.length;
}

/** Strip the `tag: [...]` key-value pair and trailing/leading comma from `obj`. */
function removeTagKey(obj: string, keyIndex: number, arrayEnd: number): string {
  const beforeTag = obj.slice(0, keyIndex);
  const afterArray = obj.slice(arrayEnd);
  const trailingComma = beforeTag.match(/,\s*$/);
  if (trailingComma) {
    return beforeTag.slice(0, beforeTag.length - trailingComma[0].length) + afterArray;
  }
  const leadingComma = afterArray.match(/^\s*,\s*/);
  if (leadingComma) return beforeTag + afterArray.slice(leadingComma[0].length);
  return beforeTag + afterArray;
}

/** Inject `tag: [...]` into an options object that has no existing `tag` key. */
function injectTagKey(
  source: string,
  objRegion: Region,
  obj: string,
  newPrefixedTags: string[],
): TagUpdateResult {
  const closingBrace = obj.lastIndexOf('}');
  const tagStr = formatTagArray(newPrefixedTags);
  const hasOtherProps = /\S/.test(obj.slice(1, closingBrace));
  const updatedObj = obj.slice(0, closingBrace) +
    (hasOtherProps ? `, tag: ${tagStr}` : ` tag: ${tagStr} `) +
    obj.slice(closingBrace);
  return {
    source: source.slice(0, objRegion.start) + updatedObj + source.slice(objRegion.end),
    tagArrayEmpty: false,
    objectEmpty: false,
  };
}

/** Replace (or remove) an existing `tag: [...]` entry in an options object. */
function replaceTagKey(
  source: string,
  objRegion: Region,
  obj: string,
  tagKeyMatch: RegExpExecArray,
  newPrefixedTags: string[],
  prefix: string,
): TagUpdateResult {
  const arrayStartInObj = tagKeyMatch.index + tagKeyMatch[0].length;
  const afterColon = obj.slice(arrayStartInObj).trimStart();
  const trimmed = arrayStartInObj + (obj.slice(arrayStartInObj).length - afterColon.length);

  if (!afterColon.startsWith('[')) return { source, tagArrayEmpty: false, objectEmpty: false };

  const arrayEnd = findArrayEnd(obj, trimmed);
  const { kept, managed } = partitionTagElements(obj.slice(trimmed, arrayEnd), prefix);
  if (managed.join('\n') === newPrefixedTags.join('\n')) return { source, tagArrayEmpty: false, objectEmpty: false };
  const finalTags = [...kept, ...newPrefixedTags.map(t => `'${t}'`)];

  if (finalTags.length === 0) {
    const updatedObj = removeTagKey(obj, tagKeyMatch.index, arrayEnd);
    return {
      source: source.slice(0, objRegion.start) + updatedObj + source.slice(objRegion.end),
      tagArrayEmpty: true,
      objectEmpty: !/[^\s{}]/.test(updatedObj),
    };
  }

  const updatedObj = obj.slice(0, trimmed) + `[${finalTags.join(', ')}]` + obj.slice(arrayEnd);
  return {
    source: source.slice(0, objRegion.start) + updatedObj + source.slice(objRegion.end),
    tagArrayEmpty: false,
    objectEmpty: false,
  };
}

/**
 * Given a source region for an existing options object `{...}`, update the
 * `tag` property. Non-prefixed tags are preserved; all `prefix:`-prefixed tags
 * are replaced with `newPrefixedTags`. Removes the `tag` key when the result
 * would be empty.
 */
export function updateTagsInOptionsObject(
  source: string,
  objRegion: Region,
  newPrefixedTags: string[],
  prefix: string,
): TagUpdateResult {
  const obj = source.slice(objRegion.start, objRegion.end);
  const tagKeyRegex = /\btag\s*:/g;
  const tagKeyMatch = tagKeyRegex.exec(obj);

  if (!tagKeyMatch) {
    if (newPrefixedTags.length === 0) return { source, tagArrayEmpty: false, objectEmpty: false };
    return injectTagKey(source, objRegion, obj, newPrefixedTags);
  }

  return replaceTagKey(source, objRegion, obj, tagKeyMatch, newPrefixedTags, prefix);
}
