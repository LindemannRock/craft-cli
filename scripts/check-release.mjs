import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'cli');
const json = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
const pkg = json('cli/package.json');
const lock = json('cli/package-lock.json');
const released = json('.release-please-manifest.json').cli;
const config = json('release-please-config.json').packages.cli;
const {name, version} = pkg;
const [request, output] = process.argv.slice(2);
assert.equal(name, '@lindemannrock/craft-cli');
assert.equal(config['package-name'], name);
if (version.startsWith('0.')) {
  assert.equal(config.prerelease, true);
  assert.equal(pkg.publishConfig.tag, 'next');
}
assert.match(version, /^\d+\.\d+\.\d+$/);
for (const entry of [lock, lock.packages['']]) {
  assert.equal(entry.version, version);
  assert.equal(entry.name, name);
}
if (released === '0.0.0') {
  assert.equal(version, config['initial-version']);
  assert.ok(!request, 'Unreleased development builds cannot produce release assets or publish');
} else {
  assert.equal(released, version);
  const heading = readFileSync(join(cli, 'CHANGELOG.md'), 'utf8').match(/^## \[?(\d+\.\d+\.\d+)\b/m);
  assert.equal(heading?.[1], version, 'Missing release heading');
}
if (request) {
  const git = (...args) => execFileSync('git', args, {cwd: root, encoding:'utf8'}).trim();
  const tag = 'v' + version;
  if (request !== '--publish') assert.equal(request, tag);
  assert.equal(git('rev-parse', 'refs/tags/' + tag + '^{commit}'), git('rev-parse', 'HEAD'));
  assert.equal(git('status', '--porcelain'), '', 'Use a clean tagged checkout');
}
const temp = mkdtempSync(join(tmpdir(), 'craft-cli-check-'));
try {
  // npm publish --dry-run propagates to child commands. Only this local pack needs a file.
  const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run=false', '--json', '--ignore-scripts', '--pack-destination', temp], {cwd:cli, encoding:'utf8'}));
  assert.equal(pack.name, name);
  assert.equal(pack.version, version);
  const files = new Set(pack.files.map(file => file.path));
  for (const file of ['bin.mjs', 'export.mjs', 'commands.mk', 'project.mk', 'templates/env.example', 'scripts/doctor.php', 'README.md', 'LICENSE.md']) {
    assert.ok(files.has(file), 'Missing ' + file);
  }
  for (const file of files) {
    assert.doesNotMatch(file, /(^|\/)(\.internal|\.github|\.githooks|\.claude|\.env|node_modules|tests|CLAUDE\.md|AGENTS\.md)(\/|$)/i);
  }
  const archive = join(temp, pack.filename);
  execFileSync('tar', ['-xzf', archive, '-C', temp]);
  const actual = execFileSync(process.execPath, ['package/bin.mjs', '--version'], {cwd: temp, encoding:'utf8'}).trim();
  assert.equal(actual, version);
  const sha = createHash('sha256').update(readFileSync(archive)).digest('hex');
  if (output) {
    mkdirSync(output, {recursive:true});
    copyFileSync(archive, join(output, pack.filename));
    writeFileSync(join(output, 'SHA256SUMS'), sha + '  ' + pack.filename + '\n');
  }
  console.log(pack.filename, files.size, 'files, SHA256', sha);
} finally {
  rmSync(temp, {recursive:true, force:true});
}
