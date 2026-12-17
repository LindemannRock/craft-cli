# Craft CLI

The npm package lives in `cli/`. Use Node 22.13+ on the 22 line or Node 24+, npm 10+ and Make.

Clone [Craft Starter](https://github.com/LindemannRock/craft-starter) alongside this checkout as `../starter`, or set `CRAFT_STARTER_ROOT` to its absolute path. Integration tests read tracked starter files from that checkout. Use the matching starter branch when developing across both repositories.

Run `npm ci --prefix cli` and `make test`. Run `make registry` here to maintain shared plugin defaults. Review matching Composer baseline changes in the starter repository separately.

From the starter checkout, run `make export DEST=../demo CLI_SOURCE=../craft-cli/cli` to test a local archive. See the [project guide](cli/README.md) for usage, registry overrides and migration.

Before publishing, check both repositories, run both reviews and inspect `npm publish --dry-run` inside `cli/`. Publish from that directory only. Update the starter pin after the version is available on npm.
