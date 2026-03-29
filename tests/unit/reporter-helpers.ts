import type { FullConfig, TestCase, TestResult } from '@playwright/test/reporter';

export function makeConfig(rootDir = '/root'): FullConfig {
  return { rootDir } as unknown as FullConfig;
}

const TEST_DEFAULTS = {
  id: 'test-case-id-1',
  file: '/root/tests/my.test.ts',
  line: 10,
  column: 1,
  titlePath: ['my test'] as string[],
  retries: 0,
};

export function makeTest(opts: {
  id?: string;
  file?: string;
  line?: number;
  column?: number;
  titlePath?: string[];
  retries?: number;
} = {}): TestCase {
  const { id, file, line, column, titlePath, retries } = { ...TEST_DEFAULTS, ...opts };
  return {
    id,
    location: { file, line, column },
    titlePath: () => titlePath,
    retries,
  } as unknown as TestCase;
}

const RESULT_DEFAULTS = {
  status: 'passed' as TestResult['status'],
  retry: 0,
  duration: 100,
};

export function makeResult(opts: {
  status?: TestResult['status'];
  retry?: number;
  duration?: number;
} = {}): TestResult {
  return { ...RESULT_DEFAULTS, ...opts } as unknown as TestResult;
}
