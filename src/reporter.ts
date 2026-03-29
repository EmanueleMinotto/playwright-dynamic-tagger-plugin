import fs from 'node:fs';
import path from 'node:path';
import type {
  FullConfig,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import { isCi } from './ci.js';
import { updateTestTags } from './source-modifier.js';
import { TEMP_DIR } from './tagger.js';
import type { DynamicTaggerOptions, TestTagRecord } from './types.js';

const DEFAULT_PREFIX = '@auto';

export class DynamicTaggerReporter implements Reporter {
  private readonly prefix: string;
  private readonly taggers: NonNullable<DynamicTaggerOptions['taggers']>;
  private readonly dryRun: boolean;
  private readonly tagMap = new Map<string, TestTagRecord>();
  private rootDir = process.cwd();

  constructor(options: DynamicTaggerOptions = {}) {
    this.prefix = options.prefix ?? DEFAULT_PREFIX;
    this.taggers = options.taggers ?? [];
    this.dryRun = options.dryRun ?? isCi();
  }

  onBegin(config: FullConfig): void {
    this.rootDir = config.rootDir;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const isFinal = result.status === 'passed' || result.retry === test.retries;
    if (!isFinal) return;
    const key = this.buildKey(test);
    const record = this.getOrCreateRecord(key, test);
    this.collectTaggerTags(record, result, test);
    this.collectTempFileTags(record, test, result);
  }

  async onEnd(): Promise<void> {
    for (const record of this.tagMap.values()) {
      await this.resolveAsyncTaggers(record);
    }
    try {
      fs.rmSync(TEMP_DIR, { recursive: true, force: true });
    } catch { /* ignore */ }
    if (this.tagMap.size === 0) return;
    if (this.dryRun) {
      this.emitDryRunWarnings();
      return;
    }
    this.writeTagsToFiles();
  }

  printsToStdio(): boolean {
    return true;
  }

  private collectTaggerTags(record: TestTagRecord, result: TestResult, test: TestCase): void {
    for (const tagger of this.taggers) {
      const returned = tagger(result, test);
      if (returned instanceof Promise) {
        record.pendingTagPromises.push(returned);
      } else {
        for (const t of returned) record.tags.add(t);
      }
    }
  }

  private collectTempFileTags(record: TestTagRecord, test: TestCase, result: TestResult): void {
    const tmpFile = path.join(TEMP_DIR, `${test.id}-${result.retry}.json`);
    if (!fs.existsSync(tmpFile)) return;
    try {
      const names = JSON.parse(fs.readFileSync(tmpFile, 'utf-8')) as string[];
      for (const n of names) record.tags.add(n);
    } catch { /* ignore malformed file */ }
    try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
  }

  private async resolveAsyncTaggers(record: TestTagRecord): Promise<void> {
    if (record.pendingTagPromises.length === 0) return;
    const settled = await Promise.allSettled(record.pendingTagPromises);
    for (const r of settled) {
      if (r.status === 'fulfilled') {
        for (const t of r.value) record.tags.add(t);
      }
    }
  }

  private writeTagsToFiles(): void {
    let updatedCount = 0;
    for (const record of this.tagMap.values()) {
      const fullTags = [...record.tags].map(t => `${this.prefix}:${t}`);
      try {
        updateTestTags(record.file, record.line, record.column, fullTags, this.prefix);
        updatedCount++;
      } catch (err) {
        const rel = path.relative(this.rootDir, record.file);
        console.error(`[playwright-dynamic-tagger] Failed to update ${rel}:${record.line} — ${err}`);
      }
    }
    if (updatedCount > 0) {
      console.log(`\n[playwright-dynamic-tagger] Updated tags in ${updatedCount} test(s).`);
    }
  }

  private buildKey(test: TestCase): string {
    const rel = path.relative(this.rootDir, test.location.file);
    return `${rel}::${test.titlePath().join(' > ')}`;
  }

  private getOrCreateRecord(key: string, test: TestCase): TestTagRecord {
    let record = this.tagMap.get(key);
    if (!record) {
      record = {
        file: test.location.file,
        line: test.location.line,
        column: test.location.column,
        titlePath: test.titlePath(),
        tags: new Set(),
        pendingTagPromises: [],
      };
      this.tagMap.set(key, record);
    }
    return record;
  }

  private emitDryRunWarnings(): void {
    for (const [key, record] of this.tagMap) {
      const fullTags = [...record.tags].map(t => `${this.prefix}:${t}`);
      if (fullTags.length > 0) {
        const rel = path.relative(this.rootDir, record.file);
        console.warn(
          `[playwright-dynamic-tagger] DRY RUN — would set tags [${fullTags.join(', ')}] ` +
          `on "${key}" (${rel}:${record.line})`,
        );
      }
    }
  }
}

export default DynamicTaggerReporter;
