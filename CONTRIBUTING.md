# Contributing to Craft CLI

## Local checks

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

## Repository setup and releases

1. Make the pinned starter commit available on GitHub by pushing its branch before running CLI CI. Keep the starter split off main until the npm pin is available. After the first successful CLI workflow, import `.github/main-ruleset.json` in the CLI repository and verify the required `quality-gates` check.
2. Release Please and asset uploads use GitHub Actions’ built-in authentication. No personal access token or custom release secret is needed. In Settings → Actions → General, allow GitHub Actions to create pull requests. Set the repository variable `CRAFT_CLI_RELEASES_ENABLED=true` only when ready. The next main push runs Release Please. CI remains active while releases are disabled.
   When GitHub requests [workflow approval](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow) on a new or updated release PR, review the changes and select **Approve workflows to run**. Wait for `quality-gates` to pass.
3. Review the generated release PR, including `cli/CHANGELOG.md`, package metadata, lockfile and manifest. For the first PR, an unchanged package version is expected. Complete Opus and Codex reviews before merging. Release Please uses unprefixed version tags such as `v0.1.0` and marks 0.x GitHub releases as prereleases.
4. The workflow checks the tagged commit and attaches the npm archive and `SHA256SUMS`. To retry asset upload, dispatch the workflow from main with the existing tag. GitHub releases do not automatically publish to npm.
5. From a clean checkout of that tag, run `make check`, then `cd cli` and `npm publish --dry-run --tag next`. After approval, use `npm publish --access public --tag next` in the same directory for the pilot. Use the project package directory so the prepublish check runs. Confirm the published integrity against the reviewed archive.
6. Test a new export using the exact npm version before advancing the starter pin on main. Leave existing projects pinned until their individual upgrade is tested. Review the npm distribution tag separately for 1.0.
