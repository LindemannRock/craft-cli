import {existsSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

if (process.env.CI || process.env.CRAFT_CLI_SKIP_HOOKS === '1' || !existsSync('.git')) process.exit(0);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
if (git('rev-parse', '--show-prefix') !== '') process.exit(0);
if (git('config', '--list', '--name-only').split('\n').includes('core.hookspath')) {
  console.log('Preserving existing core.hooksPath.');
  process.exit(0);
}
const hooks = git('rev-parse', '--git-path', 'hooks');
if (existsSync(hooks) && readdirSync(hooks).some(name => !name.endsWith('.sample'))) {
  console.log('Preserving existing Git hooks. See CONTRIBUTING.md for manual integration.');
  process.exit(0);
}
git('config', '--local', 'core.hooksPath', '.githooks');
