import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

test('contributor hooks preserve existing configuration and check staged commits', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'craft-cli-hooks-'));
  try {
    const env = {...process.env, GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:'/dev/null'};
    for (const key of Object.keys(env)) {
      if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|CONFIG_COUNT)$/.test(key)) delete env[key];
    }
    delete env.CI;
    delete env.CRAFT_CLI_SKIP_HOOKS;
    const run = (cmd, ...args) => execFileSync(cmd, args, {cwd, env, encoding:'utf8', stdio:'pipe'}).trim();
    const git = (...args) => run('git', ...args);
    const install = () => run(process.execPath, 'scripts/install-hooks.mjs');
    git('init', '-q');
    git('config', 'user.name', 'Fixture');
    git('config', 'user.email', 'fixture@example.invalid');
    cpSync(new URL('../.githooks', import.meta.url), join(cwd, '.githooks'), {recursive:true});
    mkdirSync(join(cwd, 'scripts'));
    for (const name of ['install-hooks.mjs', 'check-commit.mjs']) {
      cpSync(new URL(name, import.meta.url), join(cwd, 'scripts', name));
    }
    mkdirSync(join(cwd, 'cli'));
    writeFileSync(join(cwd, 'cli/package.json'), '{"version":"0.1.0"}');
    git('config', 'core.hooksPath', 'custom');
    install();
    assert.equal(git('config', 'core.hooksPath'), 'custom');
    git('config', '--unset', 'core.hooksPath');
    install();
    assert.equal(git('config', 'core.hooksPath'), '.githooks');
    const commit = subject => git('commit', '-qm', subject);
    git('add', 'scripts');
    assert.throws(() => commit('feat(cli): add contributor hooks'), /tooling/);
    assert.throws(() => commit('test: install hooks'), /tooling/);
    commit('chore(hooks): check staged messages');
    mkdirSync(join(cwd, '.github/workflows'), {recursive:true});
    writeFileSync(join(cwd, '.github/workflows/check.yml'), 'name: check\n');
    git('add', '.github');
    assert.throws(() => commit('feat: add CI'), /tooling/);
    commit('chore(ci): add CI');
    git('add', 'cli/package.json');
    writeFileSync(join(cwd, 'cli/package.json'), '{"version":"1.0.0"}');
    for (const message of ['feat!: drop interface', 'feat: drop interface\n\nBREAKING CHANGE: retire API', 'feat: drop interface\n\nBREAKING-CHANGE: retire API']) {
      assert.throws(() => commit(message), /disabled for 0.x/);
    }
    for (const description of ['123', '_bad', 'Add checks']) {
      assert.throws(() => commit('fix: ' + description), /verb/);
    }
    assert.throws(() => commit('chore(main): add task'), /scope/);
    assert.throws(() => commit('fix(unknown): guard record'), /scope/);
    assert.throws(() => commit('fix(cli): update checks'), /verb/);
    assert.throws(() => commit('fix: close audit finding 3'), /internal/);
    assert.throws(() => commit('fix: guard lock\n\nSplit into separate commits:'), /wrapper/);
    commit('chore(release): request first CLI release\n\nRelease-As: 0.1.0');
    assert.equal(JSON.parse(git('show', 'HEAD:cli/package.json')).version, '0.1.0');
    git('add', 'cli/package.json');
    writeFileSync(join(cwd, 'cli/package.json'), '{"version":"0.1.0"}');
    commit('feat!: drop interface');
    assert.equal(JSON.parse(git('show', 'HEAD:cli/package.json')).version, '1.0.0');
    for (const message of ['amend! fix: add check', 'fixup! fix: add check', 'squash! fix: add check', 'chore(main): release 0.1.0']) {
      git('commit', '--allow-empty', '-qm', message);
    }
    writeFileSync(join(cwd, 'scripts/hooks.test.mjs'), 'test\n');
    git('add', 'scripts');
    commit('test(hooks): cover hooks');
    const file = join(cwd, 'example.test.mjs');
    writeFileSync(file, 'test  \n');
    git('add', 'example.test.mjs');
    assert.throws(() => commit('test: cover CLI'), /trailing whitespace/);
    writeFileSync(file, 'test\n');
    git('add', 'example.test.mjs');
    assert.throws(() => commit('feat(cli): add coverage'), /tests alone/);
    commit('test(cli): cover installation');
  } finally {
    rmSync(cwd, {recursive:true, force:true});
  }
});
