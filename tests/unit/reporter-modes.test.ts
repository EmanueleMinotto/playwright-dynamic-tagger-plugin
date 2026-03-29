import fs from 'node:fs';
import path from 'node:path';

jest.mock('../../src/source-modifier.js', () => ({ updateTestTags: jest.fn() }));
jest.mock('../../src/ci.js', () => ({ isCi: jest.fn(() => false) }));

import { updateTestTags } from '../../src/source-modifier.js';
import { isCi } from '../../src/ci.js';
import { DynamicTaggerReporter } from '../../src/reporter.js';
import { TEMP_DIR } from '../../src/tagger.js';
import { makeConfig, makeTest, makeResult } from './reporter-helpers.js';

const mockUpdateTestTags = updateTestTags as jest.Mock;
const mockIsCi = isCi as jest.Mock;

afterEach(() => {
  mockUpdateTestTags.mockReset();
  mockIsCi.mockReset();
  mockIsCi.mockReturnValue(false);
  try { fs.rmSync(TEMP_DIR, { recursive: true, force: true }); } catch {}
});

describe('DynamicTaggerReporter — async taggers', () => {
  it('resolves async tagger promises in onEnd', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [async () => ['async-tag']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult());
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledWith(
      expect.any(String), expect.any(Number), expect.any(Number), ['@auto:async-tag'], '@auto',
    );
  });
});

describe('DynamicTaggerReporter — dry-run', () => {
  it('emits warnings instead of updating when dryRun: true', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const reporter = new DynamicTaggerReporter({ dryRun: true, taggers: [() => ['slow']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult());
    await reporter.onEnd();
    expect(mockUpdateTestTags).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('DRY RUN'));
    warnSpy.mockRestore();
  });

  it('auto-detects CI and enters dry-run', async () => {
    mockIsCi.mockReturnValue(true);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['slow']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult());
    await reporter.onEnd();
    expect(mockUpdateTestTags).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

describe('DynamicTaggerReporter — temp file integration', () => {
  it('reads tags from temp files and merges with tagger results', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['auto-tag']] });
    reporter.onBegin(makeConfig());
    const testCase = makeTest({ id: 'case-xyz' });
    fs.mkdirSync(TEMP_DIR, { recursive: true });
    fs.writeFileSync(path.join(TEMP_DIR, 'case-xyz-0.json'), JSON.stringify(['manual-tag']), 'utf-8');
    reporter.onTestEnd(testCase, makeResult({ retry: 0 }));
    await reporter.onEnd();
    const [, , , tags] = mockUpdateTestTags.mock.calls[0] as [string, number, number, string[]];
    expect(tags).toContain('@auto:auto-tag');
    expect(tags).toContain('@auto:manual-tag');
  });

  it('deletes the temp file after reading it', async () => {
    const reporter = new DynamicTaggerReporter({});
    reporter.onBegin(makeConfig());
    const testCase = makeTest({ id: 'case-del' });
    fs.mkdirSync(TEMP_DIR, { recursive: true });
    const tmpFile = path.join(TEMP_DIR, 'case-del-0.json');
    fs.writeFileSync(tmpFile, JSON.stringify(['tag']), 'utf-8');
    reporter.onTestEnd(testCase, makeResult({ retry: 0 }));
    await reporter.onEnd();
    expect(fs.existsSync(tmpFile)).toBe(false);
  });
});

describe('DynamicTaggerReporter — no taggers', () => {
  it('still writes back when tag() calls created a temp file', async () => {
    const reporter = new DynamicTaggerReporter({});
    reporter.onBegin(makeConfig());
    const testCase = makeTest({ id: 'case-no-tagger' });
    fs.mkdirSync(TEMP_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(TEMP_DIR, 'case-no-tagger-0.json'), JSON.stringify(['explicit']), 'utf-8',
    );
    reporter.onTestEnd(testCase, makeResult({ retry: 0 }));
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledWith(
      expect.any(String), expect.any(Number), expect.any(Number), ['@auto:explicit'], '@auto',
    );
  });
});
