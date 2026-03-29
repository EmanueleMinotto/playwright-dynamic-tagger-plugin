import type { TestCase, TestResult } from '@playwright/test/reporter';

/**
 * A tagger function that receives the final test result and test case,
 * and returns zero or more tag names (without the prefix).
 *
 * For example, returning `['slow']` with prefix `@auto` produces the tag `@auto:slow`.
 */
export type TaggerFn = (
  result: TestResult,
  test: TestCase,
) => string[] | Promise<string[]>;

export interface DynamicTaggerOptions {
  /**
   * The prefix applied to all managed tags. Must start with `@`.
   * All tags in source files that begin with this prefix are considered
   * owned by this plugin and may be replaced on subsequent runs.
   * @default '@auto'
   */
  prefix?: string;

  /**
   * Array of tagger functions. Each receives the final `TestResult` and
   * `TestCase` after a test completes. Tags returned by all taggers are
   * merged (deduplicated) for each test.
   * @default []
   */
  taggers?: TaggerFn[];

  /**
   * When `true`, skips source file modification and only emits console
   * warnings showing what would have been changed.
   * Automatically detected from CI environment variables when not set.
   * @default auto-detected from CI/DRY_RUN env vars
   */
  dryRun?: boolean;
}

/** @internal */
export interface TestTagRecord {
  file: string;
  line: number;
  column: number;
  titlePath: string[];
  tags: Set<string>;
  pendingTagPromises: Promise<string[]>[];
}
