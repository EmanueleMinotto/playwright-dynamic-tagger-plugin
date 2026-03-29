/**
 * Returns `true` when running in a known CI environment or when `DRY_RUN` is set.
 * In these cases the reporter will emit warnings instead of modifying source files.
 */

const BOOL_CI_VARS = [
  'CONTINUOUS_INTEGRATION', 'BUILD_NUMBER', 'GITHUB_ACTIONS',
  'GITLAB_CI', 'CIRCLECI', 'TRAVIS', 'BUILDKITE', 'DRY_RUN',
];

function isTrueCiValue(val: string | undefined): boolean {
  return val === 'true' || val === '1';
}

export function isCi(): boolean {
  if (isTrueCiValue(process.env['CI'])) return true;
  return BOOL_CI_VARS.some(v => Boolean(process.env[v]));
}
