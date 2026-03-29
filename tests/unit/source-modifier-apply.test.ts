import { applyTagUpdate } from '../../src/source-modifier.js';

const prefix = '@auto';

describe('applyTagUpdate — Pattern A (no options object)', () => {
  it('inserts options with tag array', () => {
    const src = "test('name', async ({ page }) => {})";
    expect(applyTagUpdate(src, 1, 1, ['@auto:slow'], prefix))
      .toBe("test('name', { tag: ['@auto:slow'] }, async ({ page }) => {})");
  });

  it('inserts multiple tags', () => {
    const src = "test('name', async () => {})";
    expect(applyTagUpdate(src, 1, 1, ['@auto:slow', '@auto:flaky'], prefix))
      .toBe("test('name', { tag: ['@auto:slow', '@auto:flaky'] }, async () => {})");
  });

  it('does not modify source when no tags and no existing options', () => {
    const src = "test('name', async () => {})";
    expect(applyTagUpdate(src, 1, 1, [], prefix)).toBe(src);
  });
});

describe('applyTagUpdate — Pattern B (options without tag property)', () => {
  it('injects tag into existing options', () => {
    const src = "test('name', { timeout: 5000 }, async () => {})";
    const result = applyTagUpdate(src, 1, 1, ['@auto:slow'], prefix);
    expect(result).toContain("'@auto:slow'");
    expect(result).toContain('timeout: 5000');
  });

  it('does nothing when no tags and options has no tag property', () => {
    const src = "test('name', { timeout: 5000 }, async () => {})";
    expect(applyTagUpdate(src, 1, 1, [], prefix)).toBe(src);
  });
});

describe('applyTagUpdate — Pattern C (options with managed tags only)', () => {
  it('replaces old managed tags with new ones', () => {
    const src = "test('name', { tag: ['@auto:old'] }, async () => {})";
    expect(applyTagUpdate(src, 1, 1, ['@auto:slow'], prefix))
      .toBe("test('name', { tag: ['@auto:slow'] }, async () => {})");
  });

  it('removes options argument when tags become empty', () => {
    const src = "test('name', { tag: ['@auto:old'] }, async () => {})";
    expect(applyTagUpdate(src, 1, 1, [], prefix)).toBe("test('name', async () => {})");
  });
});

describe('applyTagUpdate — Pattern D (options with mixed tags)', () => {
  it('preserves manual tags and replaces managed ones', () => {
    const src = "test('name', { tag: ['@auto:old', '@manual'] }, async () => {})";
    const result = applyTagUpdate(src, 1, 1, ['@auto:slow'], prefix);
    expect(result).toContain("'@manual'");
    expect(result).toContain("'@auto:slow'");
    expect(result).not.toContain("'@auto:old'");
  });

  it('preserves manual tags when managed tags become empty', () => {
    const src = "test('name', { tag: ['@auto:old', '@manual'] }, async () => {})";
    const result = applyTagUpdate(src, 1, 1, [], prefix);
    expect(result).toContain("'@manual'");
    expect(result).not.toContain("'@auto:old'");
  });

  it('preserves other options properties alongside tag', () => {
    const src = "test('name', { tag: ['@auto:old'], timeout: 5000 }, async () => {})";
    const result = applyTagUpdate(src, 1, 1, ['@auto:slow'], prefix);
    expect(result).toContain('timeout: 5000');
    expect(result).toContain("'@auto:slow'");
  });
});

describe('applyTagUpdate — multi-line sources', () => {
  it('finds the correct test on line 3', () => {
    const src = [
      "test('first', async () => {})",
      "test('second', async () => {})",
      "test('third', async () => {})",
    ].join('\n');
    const result = applyTagUpdate(src, 3, 1, ['@auto:slow'], prefix);
    expect(result).toContain("test('third', { tag: ['@auto:slow'] }");
    expect(result).not.toContain("test('first', { tag:");
    expect(result).not.toContain("test('second', { tag:");
  });
});
