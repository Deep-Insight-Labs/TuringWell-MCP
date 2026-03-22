# Releasing @turingwell/mcp-server

## Prerequisites

- npm account with publish access to `@turingwell` org
- `NPM_TOKEN` automation token stored in GitHub repo secrets
  - npmjs.com → Access Tokens → Generate New Token → Automation
  - GitHub repo → Settings → Secrets and variables → Actions → `NPM_TOKEN`

## Version Bump

Use `npm version` to bump the version, which updates package.json and creates a git tag:

- Bug fixes: `npm version patch`  (1.0.0 → 1.0.1)
- New tools/resources: `npm version minor`  (1.0.0 → 1.1.0)
- Breaking changes: `npm version major`  (1.0.0 → 2.0.0)

## Publish

Push the tag to trigger the publish workflow:

```bash
git push origin main --tags
```

The GitHub Action will:
1. Verify the tag matches package.json version
2. Run build + tests
3. Publish to npm
4. Create a GitHub Release

## Verify

After the workflow completes:

```bash
npx @turingwell/mcp-server@latest --help
npm view @turingwell/mcp-server
```

## Rollback

If a bad version is published:

```bash
npm unpublish @turingwell/mcp-server@<version>
```

Note: npm only allows unpublish within 72 hours of publish.

## MCP Registry

After the first successful publish, submit to the official MCP Registry:

1. Fork [modelcontextprotocol/registry](https://github.com/modelcontextprotocol/registry)
2. Add `servers/turingwell.json` using the `server.json` from this repo
3. Open PR with description of the server's capabilities
4. Verify namespace ownership via GitHub OAuth when prompted
