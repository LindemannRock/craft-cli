# Craft CLI

The npm package lives in `cli/`. Use Node 22.13+ on the 22 line or Node 24+, npm 10+ and Make.

Clone [Craft Starter](https://github.com/LindemannRock/craft-starter) alongside this checkout as `../starter`, or set `CRAFT_STARTER_ROOT` to its absolute path. Integration tests read tracked starter files from that checkout. Use the matching starter branch when developing across both repositories.

Run `make setup` to install dependencies and contributor hooks, then `make check` to run all checks. Run `make registry` here to maintain shared plugin defaults. Review matching Composer baseline changes in the starter repository separately.

From the starter checkout, run `make export DEST=../demo CLI_SOURCE=../craft-cli/cli` to test a local archive. See the [project guide](cli/README.md) for usage, registry overrides and migration.

## Release status

The first planned pilot is **0.1.0**. While the release manifest reads `0.0.0`, use a local archive. The CLI and starter have independent version histories.

[Contributing and releases](CONTRIBUTING.md) covers commit scopes, checks, release pull requests and the criteria for 1.0.
