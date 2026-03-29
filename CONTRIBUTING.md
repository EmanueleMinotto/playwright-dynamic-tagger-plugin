# Contributing

## Development Setup

```bash
git clone https://github.com/EmanueleMinotto/playwright-dynamic-tagger-plugin.git
cd playwright-dynamic-tagger-plugin
npm install
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run build` | Compile with tsup → generates `dist/` |
| `npm run dev` | Watch mode build |
| `npm run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run unit tests with Jest |
| `npm run test:watch` | Watch mode tests |

## Commit Messages

This project follows [Conventional Commits](https://www.conventionalcommits.org/).

```
<type>(<scope>): <description>

[optional body]
```

**Types:**

| Type | When to use |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation changes |
| `test` | Adding or updating tests |
| `refactor` | Code changes that neither fix bugs nor add features |
| `chore` | Build process, dependency updates, tooling |
| `perf` | Performance improvements |

**Examples:**

```
feat: add support for async tagger functions
fix: correctly handle CRLF line endings in source modifier
docs: add Page Object usage example to README
test: add edge case for empty tag array removal
```

## Code Quality

Before submitting a pull request, ensure all of the following pass:

```bash
npm run typecheck
npm test
npm run build
```

## Pull Request Process

1. Fork the repository and create a feature branch from `main`
2. Make your changes, adding tests for any new behaviour
3. Ensure `typecheck`, `test`, and `build` all succeed
4. Open a pull request against `main`

All contributions must be licensed under the MIT License.
