import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {test} from 'node:test';
import {createHash} from 'node:crypto';

test('only a matching release checkout can build tagged assets', () => {
  const temp = mkdtempSync(join(tmpdir(), 'craft-release-test-'));
  const cwd = join(temp, 'repo');
  const assets = join(temp, 'assets');
  const run = (cmd, ...args) => execFileSync(cmd, args, {cwd, encoding:'utf8', stdio:'pipe'});
  const git = (...args) => run('git', ...args);
  const check = (...args) => run(process.execPath, 'scripts/check-release.mjs', ...args);
  try {
    mkdirSync(join(cwd, 'scripts'), {recursive:true});
    for (const path of ['cli', 'release-please-config.json', 'scripts/check-release.mjs']) {
      cpSync(new URL('../' + path, import.meta.url), join(cwd, path), {
        recursive:true, filter: source => !source.endsWith('/node_modules'),
      });
    }
    const {version} = JSON.parse(readFileSync(join(cwd, 'cli/package.json')));
    const manifest = v => writeFileSync(join(cwd, '.release-please-manifest.json'), JSON.stringify({cli:v}));
    const tag = 'v' + version;
    manifest('0.0.0');
    assert.throws(() => check('--publish'));
    manifest('9.99.999');
    assert.throws(() => check());
    manifest(version);
    writeFileSync(join(cwd, 'cli/CHANGELOG.md'), '# Changelog\n\n## [' + version + '](example)\n');
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgSign=false', 'commit', '-qm', 'fixture');
    assert.throws(() => check(tag, assets));
    git('-c', 'tag.gpgSign=false', 'tag', tag);
    assert.throws(() => check('v0.0.0', assets));
    check(tag, assets);
    execFileSync(process.execPath, ['scripts/check-release.mjs', '--publish'], {
      cwd, env: {...process.env, npm_config_dry_run: 'true'}, stdio: 'pipe',
    });
    const [hash, archive] = readFileSync(join(assets, 'SHA256SUMS'), 'utf8').trim().split('  ');
    assert.equal(hash, createHash('sha256').update(readFileSync(join(assets, archive))).digest('hex'));
    writeFileSync(join(cwd, 'cli/README.md'), 'changed');
    assert.throws(() => check('--publish'), /clean tagged checkout/);
  } finally {
    rmSync(temp, {recursive:true, force:true});
  }
});
