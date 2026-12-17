# Contributing to Craft CLI

## Local checks

The npm package lives in `cli/`. Use Node 22.13+ on the 22 line or Node 24+, npm 10+ and GNU Make. To try local changes, run `make export DEST=../demo CLI_SOURCE=../craft-cli/cli` from the matching starter checkout. Run `make registry` in the CLI checkout to maintain shared defaults.

Use `make setup` from the repository root. This runs the hook installer and a clean install inside `cli/`. The installer preserves existing Git hooks and skips CI. Set `CRAFT_CLI_SKIP_HOOKS=1` to opt out. With a custom hook manager, run `.githooks/pre-commit` and pass the message filename to `.githooks/commit-msg`.

Run `make check` before pushing. This includes the hook and release fixtures, CLI tests and a package check. For integration tests use a sibling starter checkout or set `CRAFT_STARTER_ROOT`. The quality workflow pins a tested starter commit. Change that pin deliberately when the required scaffold changes.

## Commits

Use a specific lowercase imperative in a Conventional Commit subject, up to 100 characters without a trailing period. Choose a scope from `.githooks/commit-scopes` or omit it.

- `feat(registry): add per-project plugin overrides`
- `fix(sync): wait for the project lockfile before installing`
- `test(export): cover archive installation`
- `chore(hooks): guard staged release metadata`

Use `test` for test-only commits and `chore` for contributor tooling alone. The hook checks staged files, including the package version. Use the same convention for squash titles. The public changelog includes features, fixes, security changes, performance work and reverts.

## Pilot compatibility

The initial package version is 0.1.0. The manifest records 0.0.0 until Release Please prepares the first release. During 0.x, use a patch for compatible fixes and a minor for features or compatibility changes. Document migration steps for a changed contract. The hooks reject breaking markers during 0.x. Automatic upgrades stay within the installed 0.x minor. An explicit move across that boundary requires an exact target and `ALLOW_MAJOR=1`.

Reserve 1.0 for a deliberate review after public package installation, a real project migration, a subsequent CLI upgrade and rollback have all passed. Verify custom registry entries, templates, Make targets and lockfiles. Decide which commands, configuration keys and setup state formats we can support long term.

## Releases

Release Please runs on pushes to main with GitHub’s built-in authentication. For the first release, add `Release-As: 0.1.0` as a separate paragraph in the commit that lands on main. Omit that footer on subsequent commits so conventional commits determine the next version.

Review the generated PR, including `cli/CHANGELOG.md`, the manifest, package and lockfile. Complete Opus and Codex reviews before merging a release PR. Merging it creates the GitHub tag and release. GitHub marks 0.x releases as prereleases.

npm publication is manual. From the clean release tag run `make check`, then `cd cli` and `npm publish --dry-run --tag next`. After approval, run `npm publish --access public --tag next`. Test a fresh export with the exact published version before merging the starter pin.
