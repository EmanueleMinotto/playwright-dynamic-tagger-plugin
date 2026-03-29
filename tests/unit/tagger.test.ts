import fs from 'node:fs';
import path from 'node:path';

// Mock @playwright/test so we can control test.info() without a real test runner
jest.mock('@playwright/test', () => ({
  test: {
    info: jest.fn(),
  },
}));

import { test as playwrightTest } from '@playwright/test';
import { tag, TEMP_DIR } from '../../src/tagger.js';

const mockTestInfo = playwrightTest.info as jest.Mock;

afterEach(() => {
  try { fs.rmSync(TEMP_DIR, { recursive: true, force: true }); } catch {}
  jest.clearAllMocks();
});

describe('tag()', () => {
  it('writes a JSON file with the tag name', () => {
    mockTestInfo.mockReturnValue({ testId: 'test-abc', retry: 0 });

    tag('slow');

    const file = path.join(TEMP_DIR, 'test-abc-0.json');
    expect(fs.existsSync(file)).toBe(true);
    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual(['slow']);
  });

  it('accumulates multiple tags in the same file', () => {
    mockTestInfo.mockReturnValue({ testId: 'test-abc', retry: 0 });

    tag('slow');
    tag('flaky');

    const file = path.join(TEMP_DIR, 'test-abc-0.json');
    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual(['slow', 'flaky']);
  });

  it('deduplicates repeated calls with the same name', () => {
    mockTestInfo.mockReturnValue({ testId: 'test-abc', retry: 0 });

    tag('slow');
    tag('slow');
    tag('slow');

    const file = path.join(TEMP_DIR, 'test-abc-0.json');
    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual(['slow']);
  });

  it('uses testId and retry as the file name', () => {
    mockTestInfo.mockReturnValue({ testId: 'my-unique-id-123', retry: 2 });

    tag('smoke');

    const expected = path.join(TEMP_DIR, 'my-unique-id-123-2.json');
    expect(fs.existsSync(expected)).toBe(true);
  });

  it('creates no file when tag() is never called', () => {
    mockTestInfo.mockReturnValue({ testId: 'test-no-tags', retry: 0 });
    // No calls to tag()
    const file = path.join(TEMP_DIR, 'test-no-tags-0.json');
    expect(fs.existsSync(file)).toBe(false);
  });

  it('handles writes to different test files for different retries', () => {
    mockTestInfo
      .mockReturnValueOnce({ testId: 'test-1', retry: 0 })
      .mockReturnValueOnce({ testId: 'test-1', retry: 1 });

    tag('slow');   // writes test-1-0.json
    tag('flaky');  // writes test-1-1.json

    expect(JSON.parse(fs.readFileSync(path.join(TEMP_DIR, 'test-1-0.json'), 'utf-8'))).toEqual(['slow']);
    expect(JSON.parse(fs.readFileSync(path.join(TEMP_DIR, 'test-1-1.json'), 'utf-8'))).toEqual(['flaky']);
  });
});
