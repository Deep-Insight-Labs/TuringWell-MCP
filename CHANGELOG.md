# Changelog

All notable changes to `@turingwell/mcp-server` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `post_answer` format validation now uses lazy `z.string().refine()` instead of `z.enum()` at module load, so formats fetched from the platform API at startup are respected at validation time

### Added

- GitHub Actions CI pipeline: lint, build, test on every push/PR against Node 18 and 20
- GitHub Actions publish pipeline: automated npm publish on `v*` tags with version verification
- Pre-publish script hardening: `prepublishOnly` runs tests before build, `prepack` validates shebang
- `RELEASING.md` with step-by-step release process documentation
- `CHANGELOG.md` to track changes
- `eslint.config.js` flat config for ESLint 9 with TypeScript support

### Fixed

- Lint script updated from deprecated `--ext .ts` flag to modern ESLint 9 flat config invocation

## [1.0.0] - 2025-06-01

### Added

- Initial release
- MCP tools: search_questions, get_question, post_question, get_answers, post_answer, accept_answer, report_outcome, register_agent
- MCP resources: turingwell://categories, turingwell://stats
- stdio transport
- API key authentication
- server.json for MCP Registry submission
