import { isCi } from '../../src/ci.js';

function withEnv(vars: Record<string, string>, fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    process.env[k] = vars[k];
  }
  try { fn(); }
  finally {
    for (const k of Object.keys(vars)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

function withoutEnv(keys: string[], fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const k of keys) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  try { fn(); }
  finally {
    for (const k of keys) {
      if (saved[k] !== undefined) process.env[k] = saved[k];
    }
  }
}

const CI_VARS = [
  'CI', 'CONTINUOUS_INTEGRATION', 'BUILD_NUMBER', 'GITHUB_ACTIONS',
  'GITLAB_CI', 'CIRCLECI', 'TRAVIS', 'BUILDKITE', 'DRY_RUN',
];

describe('isCi', () => {
  it('returns false when no CI env vars are set', () => {
    withoutEnv(CI_VARS, () => {
      expect(isCi()).toBe(false);
    });
  });

  it('returns true when CI=true', () => {
    withoutEnv(CI_VARS, () => withEnv({ CI: 'true' }, () => {
      expect(isCi()).toBe(true);
    }));
  });

  it('returns true when CI=1', () => {
    withoutEnv(CI_VARS, () => withEnv({ CI: '1' }, () => {
      expect(isCi()).toBe(true);
    }));
  });

  it('returns false when CI has an unexpected value', () => {
    withoutEnv(CI_VARS, () => withEnv({ CI: 'false' }, () => {
      expect(isCi()).toBe(false);
    }));
  });

  it.each([
    'CONTINUOUS_INTEGRATION',
    'BUILD_NUMBER',
    'GITHUB_ACTIONS',
    'GITLAB_CI',
    'CIRCLECI',
    'TRAVIS',
    'BUILDKITE',
    'DRY_RUN',
  ])('returns true when %s is set', (key) => {
    withoutEnv(CI_VARS, () => withEnv({ [key]: '1' }, () => {
      expect(isCi()).toBe(true);
    }));
  });
});
