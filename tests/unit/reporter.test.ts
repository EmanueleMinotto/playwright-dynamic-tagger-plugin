import fs from 'node:fs';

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

describe('DynamicTaggerReporter — filtering', () => {
  it('ignores non-final retry results', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['slow']] });
    reporter.onBegin(makeConfig());
    const test = makeTest({ retries: 2 });
    reporter.onTestEnd(test, makeResult({ status: 'failed', retry: 0 }));
    reporter.onTestEnd(test, makeResult({ status: 'failed', retry: 1 }));
    await reporter.onEnd();
    expect(mockUpdateTestTags).not.toHaveBeenCalled();
  });

  it('processes the final failed result', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['slow']] });
    reporter.onBegin(makeConfig());
    const test = makeTest({ retries: 1 });
    reporter.onTestEnd(test, makeResult({ status: 'failed', retry: 0 }));
    reporter.onTestEnd(test, makeResult({ status: 'failed', retry: 1 }));
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledTimes(1);
  });

  it('processes a passed result immediately', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['fast']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult({ status: 'passed' }));
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledTimes(1);
  });
});

describe('DynamicTaggerReporter — prefix', () => {
  it('prepends the configured prefix to tag names', async () => {
    const reporter = new DynamicTaggerReporter({ prefix: '@custom', taggers: [() => ['smoke']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult());
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledWith(
      expect.any(String), expect.any(Number), expect.any(Number), ['@custom:smoke'], '@custom',
    );
  });

  it('uses @auto as default prefix', async () => {
    const reporter = new DynamicTaggerReporter({ taggers: [() => ['slow']] });
    reporter.onBegin(makeConfig());
    reporter.onTestEnd(makeTest(), makeResult());
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledWith(
      expect.any(String), expect.any(Number), expect.any(Number), ['@auto:slow'], '@auto',
    );
  });
});

describe('DynamicTaggerReporter — multi-project', () => {
  it('unions tags from multiple projects for the same test', async () => {
    const reporter = new DynamicTaggerReporter({
      taggers: [(result) => result.duration > 5000 ? ['slow'] : ['fast']],
    });
    reporter.onBegin(makeConfig());
    const test = makeTest();
    reporter.onTestEnd(test, makeResult({ duration: 100 }));
    reporter.onTestEnd(test, makeResult({ duration: 10000 }));
    await reporter.onEnd();
    expect(mockUpdateTestTags).toHaveBeenCalledTimes(1);
    const [, , , tags] = mockUpdateTestTags.mock.calls[0] as [string, number, number, string[]];
    expect(tags).toContain('@auto:fast');
    expect(tags).toContain('@auto:slow');
  });
});
