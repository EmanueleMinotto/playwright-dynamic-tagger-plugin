import { lineColToOffset, findCallOpenParen, parseArguments } from '../../src/source-modifier.js';

describe('lineColToOffset', () => {
  it('returns 0 for line 1 col 1', () => {
    expect(lineColToOffset('hello', 1, 1)).toBe(0);
  });

  it('returns correct offset on a single line', () => {
    expect(lineColToOffset('hello world', 1, 7)).toBe(6);
  });

  it('returns correct offset on line 2', () => {
    const src = 'line1\nline2\nline3';
    expect(lineColToOffset(src, 2, 1)).toBe(6);
    expect(lineColToOffset(src, 2, 5)).toBe(10);
  });

  it('handles CRLF line endings', () => {
    expect(lineColToOffset('line1\r\nline2', 2, 1)).toBe(7);
  });
});

describe('findCallOpenParen', () => {
  it('finds simple open paren', () => {
    expect(findCallOpenParen("test('name', async () => {})", 0)).toBe(4);
  });

  it('finds paren after chained method', () => {
    expect(findCallOpenParen("test.only('name', async () => {})", 0)).toBe(9);
  });

  it('throws when no paren found', () => {
    expect(() => findCallOpenParen('test ', 0)).toThrow();
  });
});

describe('parseArguments', () => {
  function getArgs(src: string): string[] {
    const paren = findCallOpenParen(src, 0);
    return parseArguments(src, paren).map(r => src.slice(r.start, r.end).trim());
  }

  it('parses two args: name + async function', () => {
    const args = getArgs("test('name', async ({ page }) => {})");
    expect(args).toHaveLength(2);
    expect(args[0]).toBe("'name'");
    expect(args[1]).toMatch(/^async/);
  });

  it('parses three args: name + options + async function', () => {
    const args = getArgs("test('name', { timeout: 5000 }, async () => {})");
    expect(args).toHaveLength(3);
    expect(args[1]).toBe('{ timeout: 5000 }');
  });

  it('handles nested braces inside options', () => {
    const args = getArgs("test('name', { tag: ['@a', '@b'] }, async () => {})");
    expect(args).toHaveLength(3);
    expect(args[1]).toBe("{ tag: ['@a', '@b'] }");
  });

  it('handles template literal test names', () => {
    const args = getArgs('test(`name ${x}`, async () => {})');
    expect(args).toHaveLength(2);
    expect(args[0]).toBe('`name ${x}`');
  });

  it('handles double-quoted names', () => {
    expect(getArgs('test("name", async () => {})')[0]).toBe('"name"');
  });
});
