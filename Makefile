include cli/commands.mk

.PHONY: setup hooks check release-check
setup: hooks
	@npm ci --prefix cli

hooks:
	@node scripts/install-hooks.mjs

check:
	@node --test scripts/*.test.mjs
	@npm --prefix cli test -- --maxWorkers=1
	@node scripts/check-release.mjs

release-check:
	@node scripts/check-release.mjs
